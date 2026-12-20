// Run from repo root. The shipped WebPs are also the isolated source drawings.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import './guides.mjs';
import { panel } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { bake, boxPins } from '../../.agents/skills/texture-projection/scripts/project.mjs';
import { inventory } from '../../.agents/skills/scene-decomposition/scripts/inventory.mjs';
import { checkGutter, inspect } from '../../.agents/skills/projection-validation/scripts/check.mjs';

const parts = [],
  placements = [],
  origin = [0, 0, 0];
const place = (id, group, at = origin, scale = 1, swap = false) =>
  placements.push({ id, group, at, scale, swap });
const sizes = {
  linen: [1415, 1112],
  fittings: [1506, 1044],
  supplies: [1415, 1112],
  iron: [1639, 960],
  leaves: [1371, 1147],
  bark: [1402, 1122],
  sprigs: [1399, 1124],
  roots: [1659, 948],
  salt: [1774, 887],
  drops: [2017, 780],
  rim: [1564, 1006],
  marsh: [1774, 887],
};
const guides = Object.fromEntries(
  ['linen', 'supplies'].map((k) => [k, JSON.parse(readFileSync('out/playtest/ward/' + k + '.json'))])
);
const sheetPart = (key, id) => guides[key].parts.find((p) => p.id === id).faces;
const move = (faces, x, y, z) => faces.map((face) => face.map(([a, b, c]) => [a + x, b + y, c + z]));
const rect = ([x, y, r, b]) => [
  [x, y],
  [r, y],
  [r, b],
  [x, b],
];
const alphas = {};
function alpha(map) {
  const [w, h] = sizes[map];
  const bytes = (alphas[map] ??= execFileSync(
    'convert',
    ['assets/isometric/ward/' + map + '.webp', '-alpha', 'extract', '-depth', '8', 'gray:-'],
    { maxBuffer: 4e6 }
  ));
  if (bytes.length !== w * h) throw Error('Unexpected image dimensions for ' + map);
  return (u, v) => bytes[Math.min(w - 1, Math.floor(u * w)) + Math.min(h - 1, Math.floor(v * h)) * w] / 255;
}
function add(group, name, map, faces, tex, solid = false) {
  const geometry = bake(faces, sizes[map], null, tex);
  const check = inspect(geometry, { alpha: alpha(map), steps: 32 });
  if (check.empty === check.tested) throw Error(name + ' is completely transparent');
  if (solid && check.empty) throw Error(name + ' has ' + check.empty + ' uncovered samples');
  parts.push({ group, name, map, ...geometry });
}
function prop(group, name, map, key, at, pins, solid = true) {
  add(group, name, map, move(sheetPart(map, key), ...at), boxPins(pins), solid);
}
// Register the seven shared corners of each volume in the finished drawing.
// Rounded silhouettes can extend past the six-triangle receiver by a few pixels.
prop(
  'Bed',
  'Mattress',
  'linen',
  'mattress',
  [0, 0.44, 0],
  [
    [341, 80],
    [825, 368],
    [562, 525],
    [69, 246],
    [825, 430],
    [560, 586],
    [69, 302],
  ]
);
prop(
  'Bed',
  'Pillow',
  'linen',
  'pillow',
  [-1.054, 0.815, 0],
  [
    [1204, 159],
    [1357, 316],
    [1079, 457],
    [917, 336],
    [1356, 345],
    [1080, 493],
    [932, 387],
  ],
  false
);
prop(
  'Bed',
  'Blanket',
  'linen',
  'blanket',
  [0.545, 0.31, 0],
  [
    [700, 610],
    [1002, 796],
    [700, 959],
    [405, 782],
    [1018, 906],
    [706, 1090],
    [390, 903],
  ],
  false
);
// Map each end as a single quad. Overscan leaves room for finials.
for (const [key, label, x, h, pins] of [
  [
    'head',
    'Headboard',
    -1.554,
    1.87,
    [
      [141, 189],
      [664, 0],
      [664, 786],
      [141, 960],
    ],
  ],
  [
    'foot',
    'Footboard',
    1.554,
    1.52,
    [
      [952, 312],
      [1505, 62],
      [1505, 626],
      [952, 882],
    ],
  ],
]) {
  // Preserve the ink outside each post. Bound both sloped sides separately.
  const plate = panel(2.12, h, 'x');
  if (key === 'head') plate[0][0][1] = 1.96;
  add('Bed', label, 'iron', move(plate, x, key === 'head' ? -0.024 : -0.065, 0), [pins]);
}
for (const side of [-1, 1]) {
  const rail = side === 1 ? [52, 66, 1453, 120] : [52, 198, 1453, 253];
  add(
    'Bed',
    side === 1 ? 'Near rail' : 'Far rail',
    'fittings',
    move(panel(3.1, 0.119), 0, 0.343, side * 0.849),
    [rect(rail)]
  );
}
prop(
  'Cabinet',
  'Enamel body',
  'supplies',
  'case',
  [0, 0, 0],
  [
    [350, 47],
    [601, 197],
    [382, 316],
    [137, 174],
    [603, 579],
    [383, 705],
    [137, 553],
  ]
);
prop(
  'Cabinet',
  'Lid',
  'supplies',
  'lid',
  [0, 1.45, 0],
  [
    [1048, 99],
    [1306, 250],
    [1087, 369],
    [828, 225],
    [1306, 274],
    [1086, 396],
    [828, 252],
  ]
);
for (const [i, x] of [-0.25, 0.25].entries()) {
  prop(
    'Stairs',
    'Step ' + (i + 1),
    'supplies',
    'plank',
    [x, -0.054 - i * 0.121, 0],
    [
      [1187, 581],
      [1335, 667],
      [814, 967],
      [672, 889],
      [1335, 717],
      [814, 1022],
      [672, 941],
    ]
  );
}
prop(
  'Rock',
  'Salt rock',
  'supplies',
  'stone',
  origin,
  [
    [308, 750],
    [470, 842],
    [325, 929],
    [155, 840],
    [477, 959],
    [326, 1048],
    [155, 957],
  ],
  false
);
place('South bed', 'Bed', [-1.42, 0.044, 6.19]);
place('North bed', 'Bed', [-1.71, 0.06, -3.63]);
place('Medicine', 'Cabinet', [-0.92, 0.059, -5.37]);
place('East exit', 'Stairs', [4.29, 0.092, 0]);
place('South exit', 'Stairs', [0, 0.092, 10.06], 1, true);

// The local horizontal axis runs across the screen. Depth is positive toward the camera.
function local(u, y, d = 0) {
  return [(u + d) * Math.SQRT1_2, y, (d - u) * Math.SQRT1_2];
}
function card(group, name, map, bounds, x, y, width, height, depth = 0, tilt = 0) {
  add(
    group,
    name,
    map,
    [
      [
        local(x - width / 2, y + height, depth - tilt),
        local(x + width / 2, y + height, depth - tilt),
        local(x + width / 2, y, depth + tilt),
        local(x - width / 2, y, depth + tilt),
      ],
    ],
    [rect(bounds)]
  );
}
// Ridge follows the painted trunk. Offset in depth and compensate height along
// the guide ray, so the bend creates parallax without changing the guide silhouette.
const rows = [
  [28, 864, 1360],
  [348, 959, 1360],
  [666, 782, 1020],
  [1006, 653, 879],
];
const barkFaces = [],
  barkUV = [];
for (let i = 1; i < rows.length; i++) {
  const row = ([y, c, right]) => [
    [y < 400 ? 46 : 367, y, 0],
    [c, y, 0.264],
    [right, y, 0],
  ];
  const a = row(rows[i - 1]),
    b = row(rows[i]);
  for (let j = 0; j < 2; j++) {
    const q = [a[j], a[j + 1], b[j + 1], b[j]];
    barkFaces.push(
      q.map(([u, v, d]) => local((u - 648) * 0.0053, (1006 - v) * 0.00649 + d * Math.SQRT1_2, d))
    );
    barkUV.push(q.map(([u, v]) => [u, v]));
  }
}
add('Tree', 'Trunk and forks', 'bark', barkFaces, barkUV);
add(
  'Tree',
  'Roots',
  'roots',
  [
    [
      local(-2.56, 0.028, -1.61),
      local(2.56, 0.028, -1.61),
      local(2.56, 0.028, 1.61),
      local(-2.56, 0.028, 1.61),
    ],
  ],
  [rect([0, 0, 1659, 948])]
);
card('Tree', 'High crown', 'leaves', [4, 0, 1366, 476], 0.44, 4.89, 7.9, 2.0, -0.51, 0.72);
card('Tree', 'West crown', 'leaves', [4, 496, 672, 1115], -2.67, 4.81, 3.94, 1.52, 0.38, 0.52);
card('Tree', 'East crown', 'leaves', [674, 500, 1370, 1010], 2.3, 4.9, 4.17, 1.38, 0.43, 0.6);
card('Tree', 'IV left', 'sprigs', [55, 6, 275, 610], -1.91, 3.19, 0.62, 2.08, 0.26);
card('Tree', 'IV right', 'sprigs', [329, 23, 545, 610], -1.27, 3.16, 0.59, 2.23, 0.26);
card('Tree', 'Ribbon', 'sprigs', [600, 33, 1358, 602], 3.24, 1.98, 3.12, 2.75, 0.52);
place('White tree', 'Tree', [0.33, 0.052, -8.14]);
const clumps = ['Cotton', 'Reeds', 'Bloom'];
for (const [i, bounds] of [
  [23, 612, 484, 1080],
  [510, 659, 864, 1067],
  [884, 603, 1380, 1070],
].entries()) {
  card(clumps[i], 'Flowers', 'sprigs', bounds, 0, -0.04, 1.31, 1.59);
}
for (const [i, [x, z, k]] of [
  [-3.08, 8.63, 0.97],
  [-3.28, 4.44, 0.9],
  [-2.54, 0.6, 0.68],
  [-3.32, -1.65, 0.8],
  [-2.37, -5.36, 1.03],
  [-2.6, -8.76, 0.82],
  [3, -8.16, 0.76],
  [3.39, -4.79, 0.6],
  [3.28, -1.71, 0.85],
  [3.42, 3.75, 0.69],
  [2.8, 8.66, 0.85],
  [1.63, 9.39, 0.42],
  [-1.88, 9.13, 0.54],
].entries()) {
  place('Rushes ' + (i + 1), clumps[i % 3], [x, 0.046, z], k);
}
for (const [i, [x, z, s]] of [
  [-2.86, 3.79, 1.27],
  [-0.03, -4.65, 0.69],
  [3.3, 8.16, 1.12],
  [3.48, 7.81, 0.55],
  [-2.64, -4.74, 0.99],
  [1.6, 9.36, 0.95],
  [3.42, -5.31, 0.86],
  [-2.24, 0.12, 0.67],
  [-3, 8, 1.08],
  [-2.67, 7.89, 0.56],
].entries())
  place('Stone ' + (i + 1), 'Rock', [x, 0.035, z], s);

// The two painted planes have independent transparent contours. Top views
// use u = -Z and v = +X. Screen-space corners never define an exposed edge.
const ground = { salt: [11.12, 22.35, 0, 0.036], marsh: [10.45, 21.5, -0.33, -0.134] };
function world(map, u, v) {
  const [w, d, x, y] = ground[map];
  return [x + (v - 0.5) * w, y, (0.5 - u) * d];
}
const masks = { salt: alpha('salt'), marsh: alpha('marsh') };
function covered(map, x, z) {
  const [w, d, dx] = ground[map];
  const u = 0.5 - z / d,
    v = 0.5 + (x - dx) / w;
  return u >= 0 && u < 1 && v >= 0 && v < 1 && masks[map](u, v) >= 0.38;
}
for (const [map, name] of [
  ['marsh', 'Shallows'],
  ['salt', 'Salt bank'],
]) {
  checkGutter(sizes[map], [0, 0, ...sizes[map]], masks[map], 8);
  const plane = rect([0, 0, 1, 1]).map(([u, v]) => world(map, u, v));
  add('Terrain', name, map, [plane], [rect([0, 0, ...sizes[map]])]);
  if (map === 'salt') {
    // A separate rim pass follows this exact alpha contour down the side.
    // Extend the card so the silhouette still fits at the lowest pitch.
    const reach = 1.22;
    const outer = plane.map(([x, y, z]) => [x * reach, y, z * reach]);
    add('Terrain', 'Eroded rim', 'rim', [outer], [rect([0, 0, ...sizes.rim])]);
  }
}
// The rear posts stand on an overlapping outcrop. Keep its entire painted
// perimeter in the receiver, including the part hidden below the bank.
const ledge = [704, 182, 918, 310];
const shelfX = -2.86,
  shelfZ = -3.78,
  shelfW = 2.68,
  shelfD = 3.82;
const shelf = rect([0, 0, 1, 1]).map(([u, v]) => [
  shelfX + (v - 0.5) * shelfW,
  0.026,
  shelfZ + (0.5 - u) * shelfD,
]);
checkGutter(sizes.salt, ledge, masks.salt, 4);
add('Terrain', 'Bed outcrop', 'salt', [shelf], [rect(ledge)]);
function supported(x, z) {
  if (covered('salt', x, z)) return true;
  const u = 0.5 - (z - shelfZ) / shelfD,
    v = 0.5 + (x - shelfX) / shelfW;
  const [l, t, r, b] = ledge;
  return (
    u > 0 &&
    u < 1 &&
    v > 0 &&
    v < 1 &&
    masks.salt((l + (r - l) * u) / sizes.salt[0], (t + (b - t) * v) / sizes.salt[1]) >= 0.38
  );
}
for (const {
  id,
  group,
  swap,
  at: [x, , z],
} of placements) {
  const contacts =
    group === 'Bed'
      ? [
          [-1.554, -0.88],
          [-1.554, 0.88],
          [1.554, -0.88],
          [1.554, 0.88],
        ]
      : group === 'Stairs'
        ? [[-0.25, 0]]
        : [[0, 0]];
  for (const [a, b] of contacts) {
    if (!supported(x + (swap ? b : a), z + (swap ? a : b)))
      throw Error('Unsupported ' + id + ' at ' + [a, b]);
  }
}
// Mesh bounds by themselves cannot detect a walkable point over an alpha hole.
for (let i = 0; i <= 180; i++)
  for (let j = 0; j <= 360; j++) {
    const x = -3.15 + (6.87 * i) / 180,
      z = -9 + j / 20;
    if (!covered('salt', x, z) && !covered('marsh', x, z)) throw Error('Missing ground at ' + [x, z]);
  }

// Find the shoreline in the source image instead of hand-placing a straight
// strip over it. Each little spill is a separate complete drawing.
const spills = [
  [40, 33, 590, 710],
  [690, 57, 1255, 752],
  [1326, 67, 1976, 718],
];
for (const box of spills) checkGutter(sizes.drops, box, alpha('drops'), 16);
function spill(name, alongX, location, variant, width, height) {
  const at = (q) => (alongX ? [q, location] : [location, q]);
  let edge = alongX ? 5.55 : 11.17;
  while (edge > 0 && !covered('salt', ...at(edge))) edge -= 0.008;
  if (edge < 3) throw Error('No shore at ' + location);
  const [x, z] = at(edge + 0.055);
  const card = panel(width, height, 'diagonal');
  add('Terrain', name, 'drops', move(card, x, 0.065 - height, z), [rect(spills[variant])]);
}
spill('South spill', false, 1.3, 0, 0.77, 1.25);
spill('Near spill', true, 7.74, 2, 0.47, 0.83);
spill('West spill', true, 4.76, 1, 0.93, 1.52);
spill('East spill', true, -1.87, 0, 0.58, 1.09);
spill('North spill', true, -7.07, 2, 0.65, 1.29);
place('Island', 'Terrain');

const summary = inventory(parts, placements);
const triangles = placements.reduce(
  (n, { group }) => n + parts.filter((p) => p.group === group).reduce((a, p) => a + p.index.length / 3, 0),
  0
);
console.log({ ...summary, triangles });
const encode = (value) => JSON.stringify(value, (_, v) => (typeof v === 'number' ? Number(v.toFixed(6)) : v));
writeFileSync(
  'isometric/ward-data.mjs',
  '// Generated by node tools/ward/bake.mjs\n' +
    'export const parts = [\n' +
    parts.map((p) => '  ' + encode(p)).join(',\n') +
    '\n];\n' +
    'export const placements = [\n' +
    placements.map((p) => '  ' + encode(p)).join(',\n') +
    '\n];\n'
);
