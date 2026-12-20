// Run from repo root. The shipped WebPs are also the isolated source drawings.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import './guides.mjs';
import { panel } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { bake, boxPins } from '../../.agents/skills/texture-projection/scripts/project.mjs';
import { inventory } from '../../.agents/skills/scene-decomposition/scripts/inventory.mjs';
import { inspect } from '../../.agents/skills/projection-validation/scripts/check.mjs';

const parts = [],
  placements = [],
  origin = [0, 0, 0];
const place = (id, group, at = origin, scale = 1, swap = false) => placements.push({ id, group, at, scale, swap });
const sizes = {
  linen: [1415, 1112],
  fittings: [1506, 1044],
  supplies: [1415, 1112],
  iron: [1639, 960],
  leaves: [1371, 1147],
  bark: [1402, 1122],
  sprigs: [1399, 1124],
  roots: [1659, 948],
  shore: [1774, 887],
  rim: [1564, 1006],
  water: [1774, 887],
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
  add('Bed', side === 1 ? 'Near rail' : 'Far rail', 'fittings', move(panel(3.1, 0.119), 0, 0.343, side * 0.849), [
    rect(rail),
  ]);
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
place('South bed', 'Bed', [-1.56, 0.044, 5.83]);
place('North bed', 'Bed', [-1.71, 0.06, -3.63]);
place('Medicine', 'Cabinet', [-0.92, 0.059, -5.37]);
place('East exit', 'Stairs', [4.15, 0, 0]);
place('South exit', 'Stairs', [0, 0, 9.92], 1, true);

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
    barkFaces.push(q.map(([u, v, d]) => local((u - 648) * 0.0053, (1006 - v) * 0.00649 + d * Math.SQRT1_2, d)));
    barkUV.push(q.map(([u, v]) => [u, v]));
  }
}
add('Tree', 'Trunk and forks', 'bark', barkFaces, barkUV);
add(
  'Tree',
  'Roots',
  'roots',
  [[local(-2.56, 0.028, -1.61), local(2.56, 0.028, -1.61), local(2.56, 0.028, 1.61), local(-2.56, 0.028, 1.61)]],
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
  [-3.24, -2.33, 0.8],
  [-3.21, -5.82, 1.03],
  [-2.6, -8.76, 0.82],
  [3, -8.16, 0.76],
  [3.17, -4.79, 0.6],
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
  [-3.48, -5.02, 0.99],
  [1.6, 9.36, 0.95],
  [3.18, -5.31, 0.86],
  [-2.35, -0.45, 0.67],
  [-3, 8, 1.08],
  [-2.67, 7.89, 0.56],
].entries())
  place('Stone ' + (i + 1), 'Rock', [x, 0.035, z], s);

// Vertical orthographic ground guide. Coordinates here are in its 600 x 300 proof.
const bank = (u, v, y = 0.036) => [(v - 148) / 28, y, (300 - u) / 27.5];
add(
  'Terrain',
  'Salt bank',
  'shore',
  [[bank(0, 0), bank(600, 0), bank(600, 300), bank(0, 300)]],
  [rect([0, 0, ...sizes.shore])]
);
// Keep the playable rectangle under the irregular banks without covering the gaps.
const waterRows = [
  [34, 68, 238],
  [48, 54, 254],
  [126, 38, 255],
  [214, 49, 256],
  [283, 41, 258],
  [363, 53, 254],
  [428, 52, 255],
  [515, 48, 254],
  [556, 55, 254],
  [564, 102, 196],
];
const surface = [],
  waterUV = [];
for (let i = 1; i < waterRows.length; i++) {
  const [a, b, c] = waterRows[i - 1],
    [d, e, f] = waterRows[i];
  const q = [
    [a, b],
    [d, e],
    [d, f],
    [a, c],
  ];
  surface.push(q.map(([u, v]) => bank(u, v, -0.022)));
  waterUV.push(q.map(([u, v]) => [(u * 1774) / 600, (v * 887) / 300]));
}
add('Terrain', 'Shallows', 'water', surface, waterUV, true);
const front = [
  [52, 119],
  [30, 152],
  [46, 194],
  [24, 229],
  [39, 253],
  [83, 245],
  [152, 261],
  [187, 245],
  [279, 265],
  [350, 235],
  [426, 254],
  [562, 251],
  [551, 207],
  [507, 212],
  [471, 229],
  [382, 206],
  [335, 177],
  [367, 117],
  [437, 120],
  [498, 142],
  [510, 111],
  [556, 103],
  [576, 83],
];
function edge(name, line, top, bottom, texture) {
  const walls = [],
    uv = [];
  const lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i][0], y - line[i][1]));
  const total = lengths.reduce((n, x) => n + x, 0);
  let offset = 0;
  for (const [i, len] of lengths.entries()) {
    const [x, z] = line[i],
      [a, b] = line[i + 1];
    walls.push([bank(x, z, top), bank(a, b, top), bank(a, b, bottom), bank(x, z, bottom)]);
    const [u, v, r, t] = texture,
      at = (distance) => u + ((r - u) * distance) / total;
    uv.push(rect([at(offset), v, at(offset + len), t]));
    offset += len;
  }
  add('Terrain', name, 'rim', walls, uv);
}
for (const [i, start] of [0, 4, 7, 9, 11, 14, 17, 19].entries()) {
  const end = [4, 7, 9, 11, 14, 17, 19, 22][i];
  edge('Bank edge ' + (i + 1), front.slice(start, end + 1), 0.033, -0.39, [69, 94, 1494, 354]);
}
edge(
  'East spill',
  [
    [351, 255],
    [426, 256],
    [536, 255],
  ],
  -0.03,
  -1.16,
  [76, 521, 1489, 939]
);
edge(
  'West spill',
  [
    [48, 255],
    [83, 255],
    [152, 262],
  ],
  -0.035,
  -0.92,
  [76, 521, 1489, 939]
);
edge(
  'Back spill',
  [
    [555, 209],
    [565, 183],
    [568, 111],
  ],
  -0.024,
  -0.9,
  [76, 521, 1489, 939]
);
place('Island', 'Terrain');

// Raised salt shelves give the furniture and reeds a contact surface in the shallows.
function shelf(name, x, z, w, d, y) {
  // Use the two clean overhead island drawings. Their perimeter points also
  // locate the edge strips so a small shelf does not show a floating rim.
  const large = name === 'Hospital shelf';
  const pins = large
    ? [
        [93, 435],
        [622, 395],
        [716, 513],
        [655, 836],
        [127, 890],
        [42, 721],
      ]
    : [
        [940, 407],
        [1221, 333],
        [1419, 462],
        [1461, 659],
        [1317, 892],
        [981, 920],
        [833, 708],
      ];
  const [cx, cy, r] = large ? [379, 632, 343] : [1149, 624, 325];
  const edgePts = pins.map(([a, b]) => [(a - cx) / r, (b - cy) / r]);
  const top = edgePts.map(([u, v]) => [x + w * u, y, z + d * v]);
  const bottom = top.map(([u, , v]) => [u, -0.117, v]);
  add('Terrain', name, 'fittings', [top], [pins], true);
  const sides = top.slice(1, -1).map((p, i) => [p, top[i + 2], bottom[i + 2], bottom[i + 1]]);
  add(
    'Terrain',
    name + ' rim',
    'rim',
    sides,
    sides.map((_, i) => rect([98 + i * 106, 95, 204 + i * 106, 319]))
  );
}
shelf('Hospital shelf', -1.52, -4.01, 2.37, 2.32, 0.054);
shelf('Root shelf', 0.32, -8.56, 1.89, 1.22, 0.042);
shelf('West islet', -3.15, 4.05, 0.76, 0.97, 0.026);
shelf('Middle islet', -2.68, 0.66, 0.68, 0.69, 0.024);
shelf('Rush islet', -3.19, -2.41, 0.55, 0.61, 0.028);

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
