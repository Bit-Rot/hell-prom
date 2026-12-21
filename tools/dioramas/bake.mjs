import { buildCampus } from './campus.mjs';
import { cutout } from '../../.agents/skills/texture-projection/scripts/cutout.mjs';
// Rebuild from the isolated WebP drawings. Coordinates in the atlas are pixels.
// Run node tools/dioramas/bake.mjs from the checkout root.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { solids } from './guides.mjs';
import { inventory } from '../../.agents/skills/scene-decomposition/scripts/inventory.mjs';
import { box } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { bake, boxPins } from '../../.agents/skills/texture-projection/scripts/project.mjs';
import { checkGutter, inspect } from '../../.agents/skills/projection-validation/scripts/check.mjs';

const imgs = {};
function image(key) {
  if (!imgs[key]) {
    const file = 'assets/isometric/dioramas/' + key + '.webp';
    const size = execFileSync('identify', ['-format', '%w %h', file]).toString().split(' ').map(Number);
    const [w, h] = size;
    const pixels = execFileSync('convert', [file, '-alpha', 'extract', '-depth', '8', 'gray:-'], {
      maxBuffer: w * h + 256,
    });
    if (pixels.length !== w * h) throw Error(key + ' dimensions');
    imgs[key] = {
      size,
      alpha: (u, v) =>
        pixels[Math.min(w - 1, Math.floor(u * w)) + w * Math.min(h - 1, Math.floor(v * h))] / 255,
    };
  }
  return imgs[key];
}
const rooms = {};
let room;
function start(id, shadows, pins) {
  room = rooms[id] = { folder: 'dioramas', shadows, pins, parts: [], placements: [] };
}
function place(group, id, x, z, scale = 1, yaw = 0, y = 0, swap = false) {
  room.placements.push({ id, group, at: [x, y, z], scale, yaw, swap });
}
function add(group, name, map, faces, uv, solid = false) {
  const { size, alpha } = image(map);
  const geom = bake(faces, size, null, uv);
  const report = inspect(geom, { alpha, threshold: 0.38, steps: 44 });
  if (report.empty === report.tested || (solid && report.empty))
    throw Error(name + ' uncovered samples ' + report.empty);
  const piece = { group, name, map, ...geom };
  room.parts.push(piece);
  return piece;
}
const rect = ([l, t, r, b]) => [
  [l, t],
  [r, t],
  [r, b],
  [l, b],
];
const D = Math.SQRT1_2;
// Each upright cutout has its own horizontal axis. Ridges shift along the
// guide ray, preserving the illustrated proportions at the reference pitch.
function card(
  group,
  name,
  map,
  crop,
  w,
  h,
  [x, y, z],
  {
    yaw = Math.PI / 4,
    mirror = false,
    profile = [
      [0, 0],
      [1, 0],
    ],
    lean = 0,
    flat = false,
    gutter = 3,
    bands,
  } = {}
) {
  const { size, alpha } = image(map);

  if (gutter) checkGutter(size, crop, alpha, gutter);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const { faces, uv } = cutout(
    crop,
    (u, v, push) => {
      const side = (u - 0.5) * w,
        depth = flat ? (v - 0.5) * h : push - lean * (1 - v);
      return [x + c * side + s * depth, y + (flat ? 0 : (1 - v) * h + push * D), z - s * side + c * depth];
    },
    { mirror, profile, bands }
  );
  add(group, name, map, faces, uv);
}
// Register the complete visible faces of the isolated rigid drawings.
// Back, right, front and left top corners, then the three visible feet.
const landmarks = {
  pillar: [
    [225, 29],
    [335, 106],
    [230, 171],
    [113, 103],
    [334, 845],
    [229, 913],
    [114, 844],
  ],
  kit: [
    [800, 64],
    [1050, 218],
    [890, 294],
    [622, 163],
    [1049, 426],
    [893, 519],
    [625, 371],
  ],
  platform: [
    [403, 43],
    [759, 252],
    [396, 456],
    [40, 252],
    [760, 301],
    [396, 508],
    [39, 302],
  ],
  stair: [
    [177, 636],
    [685, 927],
    [568, 995],
    [57, 704],
    [686, 999],
    [568, 1066],
    [56, 774],
  ],
  lockers: [
    [211, 30],
    [784, 370],
    [678, 441],
    [89, 105],
    [784, 720],
    [670, 794],
    [90, 450],
  ],
  door: [
    [1025, 30],
    [1277, 182],
    [1238, 205],
    [991, 56],
    [1274, 572],
    [1238, 598],
    [993, 451],
  ],
  threshold: [
    [186, 861],
    [487, 1039],
    [398, 1087],
    [102, 913],
    [488, 1066],
    [399, 1120],
    [102, 946],
  ],
  case: [
    [843, 768],
    [1065, 899],
    [928, 980],
    [694, 857],
    [1064, 1038],
    [927, 1120],
    [695, 997],
  ],
  stage: [
    [264, 48],
    [940, 443],
    [714, 573],
    [42, 188],
    [940, 534],
    [710, 669],
    [42, 280],
  ],
  tread: [
    [97, 707],
    [581, 996],
    [519, 1032],
    [38, 744],
    [580, 1041],
    [517, 1080],
    [38, 790],
  ],
  pump: [
    [915, 680],
    [1126, 797],
    [1009, 871],
    [788, 755],
    [1127, 1017],
    [1000, 1102],
    [789, 987],
  ],
};
function block(group, name, key, at = [0, 0, 0], scale = [1, 1, 1]) {
  const map = Object.keys(solids).find((id) => solids[id].some(([k]) => key === k));
  const [, size] = solids[map].find(([k]) => k === key);
  const faces = box(...size.map((n, i) => n * scale[i])).map((face) =>
    face.map((p) => p.map((n, i) => n + at[i]))
  );
  add(group, name, map, faces, boxPins(landmarks[key]), true);
}
function floor(id, map, crop, width, depth, stone, thickness, footprint) {
  const group = 'Island',
    alongX = footprint ? footprint[0] >= footprint[1] : id !== 'auditorium',
    reach = 1.3;
  const { size, alpha } = image(map);
  checkGutter(size, crop, alpha, footprint ? 3 : 10);
  const [l, t, r, b] = crop;
  const source = (x, z) => {
    const u = 0.5 + (alongX ? x / width : -z / depth),
      v = 0.5 + (alongX ? z / depth : x / width);
    return (
      u >= 0 &&
      u < 1 &&
      v >= 0 &&
      v < 1 &&
      alpha((l + u * (r - l)) / size[0], (t + v * (b - t)) / size[1]) >= 0.38
    );
  };
  const [w, d] = footprint ?? [id === 'auditorium' ? 4 : 10, id === 'hall' ? 4 : 10];
  for (let x = -w + 0.85; x <= w - 0.28; x += 0.05)
    for (let z = -d + 0.85; z <= d - 0.28; z += 0.05)
      if (!source(x, z)) throw Error('Missing playable floor ' + [id, x, z]);
  const top = rect([-0.5, -0.5, 0.5, 0.5]).map(([u, v]) => [
    (alongX ? u : v) * width,
    0.008,
    (alongX ? v : -u) * depth,
  ]);
  add(group, 'Paving', map, [top], [rect(crop)]);
  const [sw, sh] = image('edges').size;
  const [left, up, right, down] = stone;
  const rim = add(
    group,
    'Cliff',
    'edges',
    [top.map(([x, y, z]) => [x * reach, y, z * reach])],
    [rect([0, 0, sw, sh])]
  );
  rim.rim = {
    top: 'Paving',
    thickness,
    alongX,
    stone: [left / sw, up / sh, (right - left) / sw, (down - up) / sh],
  };
  place(group, group, 0, 0);
  // Pin each hanging detail to a crossing on the delivered alpha mask.
  return (label, east, offset, kind, width, height) => {
    let q = east ? w + 1 : d + 1;
    const at = () => (east ? [q, offset] : [offset, q]);
    while (q > 0 && !source(...at())) q -= 0.006;
    if (q < 2) throw Error('Missing attachment ' + label);
    q += 0.105;
    const [x, z] = at();
    const crop =
      kind.pixels ??
      {
        shard: [961, 567, 1319, 1092],
        root: [23, 701, 359, 1088],
        water: [366, 694, 688, 1098],
        moss: [1040, 722, 1402, 1074],
      }[kind];
    card(
      group,
      label,
      kind.map ?? (kind === 'shard' ? 'relics' : 'edges'),
      crop,
      width,
      height,
      [x, (kind === 'shard' ? -0.15 : 0.13) - height, z],
      { yaw: east ? Math.PI / 2 : 0, lean: 0.035 }
    );
  };
}
function threshold() {
  block('Threshold', 'Step', 'threshold');
}
function foliage() {
  card('Briars', 'Thorns', 'edges', [685, 741, 1032, 984], 1.15, 0.8, [0, -0.08, 0]);
}
function finish(id, kit) {
  const { parts, placements, pins } = room;
  // Skip start and boss rooms, which cannot roll a scouting kit.
  if (kit !== false) {
    const [x, z] = kit ?? { hall: [-7.56, -1.83], pool: [-4.91, 8.38], auditorium: [2.62, 7.62] }[id];
    block('Kit', 'Leather case', 'kit');
    room.shadows.Kit = [0.63, 0.39];
    place('Kit', 'Scouting kit', x, z);
    room.placements.at(-1).pickup = 'scoutCache';
    pins.scoutCache = ['Scouting kit', 0, 0.78, 0];
    if (id === 'hall') {
      place('Kit', 'Supply bag', 6.88, 2.83);
      room.placements.at(-1).pickup = 'supplyCache';
      pins.supplyCache = ['Supply bag', 0, 0.78, 0];
    }
  }
  for (const part of parts)
    if (['Harvest moon', 'Corona', 'Halo', 'Star'].includes(part.name)) part.sky = true;
  const stat = inventory(parts, placements);
  for (const [target] of Object.values(pins))
    if (!placements.some((p) => p.id === target)) throw Error('Unknown feature ' + target);
  console.log(id, stat.instances, 'placements,', stat.parts, 'parts,', stat.maps.length, 'sheets');
}

function wood() {
  start(
    'hall',
    {
      Lockers: [2.7, 0.63],
      Watcher: [1.12, 0.74],
      Sapling: [0.85, 0.6],
      Pine: [0.55, 0.44],
      Bramble: [0.61, 0.29],
    },
    { lost: ['Lost property', 0.52, 1.45, 0.64] }
  );
  const hang = floor('hall', 'walks', [25, 40, 1300, 567], 21.85, 9.77, [81, 57, 1343, 160], 0.56);
  for (const [i, x] of [-8.75, -6, -3.3, 2.2, 3.65, 7.1, 9.2].entries())
    hang('Root ' + (i + 1), false, x, 'root', 1.3 + (i % 3) * 0.41, 1.1 + (i % 3) * 0.48);
  hang('East roots', true, 2.37, 'root', 2.3, 1.7);
  threshold();
  place('Threshold', 'Café step', 0, 4.13);
  place('Threshold', 'Library step', 10.1, 0, 1, 0, 0, true);
  block('Lockers', 'Enamel cabinets', 'lockers');
  // The sixth panel is hinged on the right of the open compartment.
  card('Lockers', 'Open door', 'cabinets', [1185, 620, 1356, 1132], 1.02, 2.66, [1.1, 0.06, 0.96], {
    yaw: 2.04,
  });
  place('Lockers', 'Lost property', -0.2, -3.34);
  block('Door', 'Timber and transom', 'door');
  place('Door', 'Math door', -6, -3.73);
  place('Door', 'Auditorium door', 6, -3.73);
  place('Door', 'Lobby door', -9.76, 0, 1, 0, 0, true);
  const fold = [
    [0, 0],
    [0.51, 0.29],
    [1, 0],
  ];
  card('Watcher', 'Eye knot', 'wood', [8, 3, 544, 1034], 4.55, 8.56, [0, -0.33, 0], { profile: fold });
  card('Watcher', 'Moss roots', 'wood', [1001, 411, 1496, 768], 2.71, 1.53, [0.22, -0.09, 0.23], {
    lean: 0.4,
  });
  card('Sapling', 'Twisted bole', 'undertow', [870, 4, 1415, 1096], 3.52, 7.47, [0, -0.24, 0], {
    profile: fold,
    gutter: 0,
    bands: [
      [908, 4, 1415, 484],
      [870, 484, 1415, 1096],
    ],
  });
  card('Pine', 'Boughs', 'wood', [546, 14, 986, 1031], 2.64, 6.7, [0, -0.18, 0], { profile: fold });
  card('Bramble', 'Briars and shale', 'wood', [999, 776, 1483, 1026], 1.82, 0.82, [0, -0.08, 0]);
  for (const [i, [x, z, k]] of [
    [-6.47, -4.58, 1.1],
    [6.21, -4.54, 0.87],
    [-10.4, -0.32, 0.84],
  ].entries())
    place('Watcher', 'Watcher ' + (i + 1), x, z, k);
  for (const [i, [x, z, k]] of [
    [-9.22, -3.88, 0.86],
    [3.49, -4, 0.96],
    [8.91, -3.68, 0.87],
    [-9.58, 2.7, 0.84],
  ].entries())
    place('Sapling', 'Sapling ' + (i + 1), x, z, k);
  for (const [i, [x, z, k]] of [
    [-10.59, -3, 1.17],
    [-8.15, -4.65, 0.95],
    [-4.8, -4.72, 1.1],
    [-2.9, -4.76, 0.83],
    [-1.45, -5.05, 0.97],
    [1.6, -5.09, 0.96],
    [4.62, -4.95, 0.73],
    [7.98, -4.77, 1.03],
    [9.91, -3.95, 0.65],
    [-10.37, 1.96, 0.82],
  ].entries())
    place('Pine', 'Fir ' + (i + 1), x, z, k);
  for (const [i, [x, z, k]] of [
    [-9, 3.67, 1.22],
    [-3.6, -3.56, 0.93],
    [3.72, -3.37, 1.19],
    [8.32, -3.32, 1.11],
    [-8.65, -2.98, 1.08],
    [9.12, 3.86, 0.91],
    [-6.39, 4.14, 0.57],
    [5.47, 4.03, 0.56],
    [9.87, -1.65, 0.78],
  ].entries())
    place('Bramble', 'Bramble ' + (i + 1), x, z, k);
  card('Verge', 'Twining grass', 'fittings', [717, 785, 1351, 1092], 2.08, 1.06, [0, -0.27, 0], { yaw: 0 });
  for (const [i, x] of [-9.33, -7.6, -4.03, -2.4, 1.91, 4.6, 6.18, 8.98].entries())
    place('Verge', 'Edge grass ' + (i + 1), x, 4.18, 0.8 + (i % 3) * 0.19);
  for (const [i, z] of [-3.1, -1.56, 1.81, 3.2].entries())
    place('Verge', 'East grass ' + i, 10.14, z, 1, 0.0, 0, true);
  card('Roots', 'Overgrown roots', 'wood', [1001, 411, 1496, 768], 1.79, 1.54, [0, -0.17, 0], { lean: 0.65 });
  for (const [i, x] of [-7.18, -4.92, 4.91, 7.13].entries())
    place('Roots', 'Door roots ' + (i + 1), x, -3.65, 0.87);
  card('Moon', 'Harvest moon', 'wood', [1043, 34, 1411, 395], 3.58, 3.22, [0, 0, 0], { lean: 1.46 });
  place('Moon', 'Harvest moon', -1.33, -6.08, 1, 0, 4.54);
  finish('hall');
}

function auditorium() {
  start(
    'auditorium',
    { Chair: [0.47, 0.38], Case: [0.9, 0.62], Spire: [0.48, 0.38], Rubble: [0.68, 0.38] },
    { case: ['Equipment case', 0, 0.88, 0.24], backstage: ['Backstage', 0, 0.1, 0] }
  );
  const hang = floor('auditorium', 'walks', [23, 615, 1303, 1158], 9.6, 21.97, [74, 293, 1332, 394], 0.63);
  threshold();
  place('Threshold', 'Backstage', 4.04, 6, 1, 0, 0, true);
  place('Threshold', 'Hallway step', 0, 10.02);
  place('Threshold', 'West step', -3.98, 0, 1, 0, 0, true);
  block('Dais', 'Stone platform', 'stage');
  for (let i = 0; i < 3; i++)
    block('Dais', 'Stair ' + (i + 1), 'tread', [0, 0.15 - 0.21 * i, 1.67 + 0.42 * i], [1, 2, 1]);
  place('Dais', 'Stage', 0, -8.48);
  block('Case', 'Brass corners', 'case');
  place('Case', 'Equipment case', -2.76, -4.83);
  card('Bell Door', 'Stone portal', 'theatre', [26, 22, 832, 776], 5.25, 5.14, [0, -0.055, 0], { yaw: 0 });
  card('Bell Door', 'Beam', 'theatre', [807, 832, 1457, 940], 3.95, 0.52, [0, 2.86, -0.07], { yaw: 0 });
  card('Bell Door', 'Bell', 'theatre', [1149, 69, 1457, 467], 1.61, 1.92, [0, 1.37, 0.23], { lean: 0.34 });
  for (const s of [-1, 1]) {
    block('Bell Door', s === 1 ? 'Right pier' : 'Left pier', 'pillar', [s * 3.1, 0, -0.47]);
    const label = s === -1 ? 'Left ' : 'Right ';
    card('Bell Door', label + 'velvet', 'theatre', [833, 38, 1193, 777], 2.05, 4.17, [s * 1.9, -0.05, 0.36], {
      mirror: s > 0,
      yaw: 0,
      profile: [
        [0, 0],
        [0.5, 0.15],
        [1, 0],
      ],
      gutter: 0,
      bands: [
        [833, 38, 1149, 463],
        [833, 463, 1193, 777],
      ],
    });
    card(
      'Bell Door',
      label + 'streamer',
      'theatre',
      [20, 780, 806, 1029],
      3.65,
      1.23,
      [s * 3.68, 0.84, 0.58],
      {
        mirror: s > 0,
        yaw: s * 0.04,
        profile: [
          [0, 0],
          [0.44, 0.34],
          [1, 0],
        ],
      }
    );
    card(
      'Bell Door',
      label + 'pennant',
      'theatre',
      [1200, 469, 1424, 808],
      0.86,
      1.88,
      [s * 3.13, 1.73, 0.002],
      { yaw: 0 }
    );
  }
  place('Bell Door', 'Bell Door', 0, -8.72, 1, 0, 0.85);
  card('Eclipse', 'Corona', 'ruins', [562, 1, 1101, 509], 4.8, 4.63, [0, 0, 0], { lean: 2.34 });
  place('Eclipse', 'Black sun', -0.89, -10.6, 1, 0, 2.61);
  card('Gate', 'Lintel and pillars', 'ruins', [563, 508, 1026, 973], 2.83, 3.27, [0, -0.09, 0], {
    yaw: Math.PI / 2,
  });
  place('Gate', 'Math arch', -3.97, 0);
  for (const [i, z] of [-8.51, -6.53, -4.64].entries())
    place('Gate', 'Arcade ' + (i + 1), -4.22, z, 1.18 - 0.19 * i);
  card('Spire', 'Carved shard', 'ruins', [1080, 24, 1472, 729], 1.15, 2.31, [0, -0.15, 0], {
    profile: [
      [0, 0],
      [0.58, 0.14],
      [1, 0],
    ],
    bands: [
      [1125, 24, 1472, 482],
      [1080, 482, 1472, 729],
    ],
    gutter: 0,
  });
  card('Rubble', 'Rubble', 'ruins', [28, 695, 506, 970], 1.71, 0.85, [0, -0.09, 0]);
  foliage();
  for (const [i, [x, z, k]] of [
    [-3.4, -9.92, 2.37],
    [3.3, -9.95, 2.13],
    [3.97, -7.91, 1.2],
    [-3.87, -2.56, 1.38],
    [-3.96, 2.01, 0.74],
    [-3.87, 4.31, 1.3],
    [-3.81, 6.75, 0.8],
    [-4, 8.29, 1.06],
    [3.95, -5.1, 1.21],
    [3.91, -0.72, 0.85],
    [3.92, 3.2, 1.04],
    [3.98, 8.1, 0.58],
  ].entries()) {
    place('Spire', 'Spire ' + (i + 1), x, z, k);
    place('Rubble', 'Shale ' + (i + 1), x - 0.08, z + 0.22, 0.68 + (i % 3) * 0.12);
    if (i % 2) place('Briars', 'Thorns ' + (i + 1), x, z - 0.63, 0.76);
  }
  card('Chair', 'Velvet seat', 'stage', [1025, 82, 1353, 659], 0.96, 1.54, [0, -0.05, 0], { lean: 0.16 });
  for (const [i, [x, z, k]] of [
    [-3.31, 9.06, -0.1],
    [-2.37, 9, 0.19],
    [-3.27, 8.25, -0.08],
  ].entries())
    place('Chair', 'Seat ' + (i + 1), x, z, 0.91, k);
  card('Broken seat', 'Torn upholstery', 'relics', [401, 629, 951, 1073], 1.57, 1.0, [0, -0.07, 0], {
    lean: 0.54,
  });
  place('Broken seat', 'Fallen chair', -1.55, 9.21, 0.88);
  for (const [i, z] of [-8.39, -5.62, -3.71, -0.63, 2.04, 5.31, 8.29].entries())
    hang('Shards ' + i, true, z, 'shard', 2.23, (i % 3) * 0.28 + 0.85);
  for (const [i, x] of [-3.38, -1.34, 1.22, 3.46].entries())
    hang('Lip ' + i, false, x, 'shard', 1.83, 0.92 + (i % 2) * 0.38);
  finish('auditorium');
}

function pool() {
  start(
    'pool',
    {
      Pump: [0.89, 0.61],
      Tower: [1.16, 1.08],
      Reeds: [0.59, 0.37],
      Column: [0.55, 0.49],
      Stone: [1.01, 0.51],
    },
    { drain: ['Pump controls', 0, 1.14, 0.52] }
  );
  const hang = floor('pool', 'tiles', [0, 0, 1254, 1254], 22.77, 22.77, [86, 512, 1326, 618], 0.82);
  for (const [i, x] of [6.55, 9.34].entries())
    hang('Cascade ' + (i + 1), false, x, 'water', 1.98, 3.3 + 0.51 * i);
  for (const [i, m] of [
    [-5.52, true],
    [2.43, true],
    [-7.1, false],
    [-3.2, false],
  ].entries())
    hang('Hanging moss ' + i, m[1], m[0], 'moss', 1.32, 1.22);
  // The waterline bends around the half-submerged face. Only the centre
  // ridge of the cheeks advances, the distant hair curves back on both ends.
  card('Giant', 'Hair and face', 'marble', [6, 40, 1477, 711], 11.9, 5.45, [0, -0.68, 0], {
    profile: [
      [0, -0.47],
      [0.39, 0.26],
      [0.7, 0.78],
      [1, -0.51],
    ],
    lean: 0.74,
  });
  card('Giant', 'Ripples', 'undertow', [16, 8, 908, 466], 11.77, 5.01, [0.35, 0.045, 0.35], {
    flat: true,
    gutter: 1,
  });
  card('Giant', 'Halo', 'undertow', [144, 467, 772, 1051], 6.98, 6.31, [-0.87, 1.19, -0.87], {
    lean: 2.13,
    gutter: 1,
  });
  card('Giant', 'Star', 'marble', [1113, 709, 1473, 1052], 3.05, 3.41, [-1.28, 4.12, -1.28], { lean: 1.45 });
  place('Giant', 'Sleeping giant', -5.93, -5.93);
  card('Lane', 'Buoys', 'tower', [21, 950, 1393, 1048], 13.65, 0.535, [0, 0.011, 0], { yaw: 0, lean: 0.33 });
  for (const [i, z] of [-3.26, 0, 3.26].entries()) place('Lane', 'Lane rope ' + (i + 1), 0, z);
  card('Portal', 'Gothic arch', 'ruins', [37, 31, 556, 682], 3.74, 4.35, [0, -0.14, 0], { yaw: 0 });
  place('Portal', 'Gym arch', 0, -9.77);
  place('Portal', 'Drain arch', -9.77, 0, 1, 0, 0, true);
  block('Pump', 'Pressure gauges', 'pump');
  place('Pump', 'Pump controls', -8.85, 2.76, 1, 0, 0, true);
  block('Threshold', 'Marble step', 'stair');
  for (const k of [0, 1, 2]) {
    const at = 10.17 + k * 0.51;
    place('Threshold', 'South step ' + (k + 1), 0, at, 1.03, 0, -0.043 - 0.196 * k);
    place('Threshold', 'East step ' + (k + 1), at, 0, 1.03, 0, -0.043 - 0.196 * k, true);
  }
  // Two pairs of braced faces share the sloping legs of the tower.
  for (const [i, angle] of [0, Math.PI / 2, Math.PI, Math.PI * 1.5].entries()) {
    const support = [4, 53, 587, 916];
    const face = rect([0, 0, 1, 1]).map(([u, v]) => {
      const radius = 0.545 + v * 0.51,
        x = (u - 0.5) * 2.3;
      return [
        Math.cos(angle) * x + Math.sin(angle) * radius,
        3.13 - v * 3.25,
        Math.cos(angle) * radius - Math.sin(angle) * x,
      ];
    });
    add('Tower', 'Trestle ' + (i + 1), 'tower', [face], [rect(support)]);
  }
  block('Tower', 'Timber platform', 'platform', [0, 2.94, 0]);
  card('Tower', 'Seat', 'tower', [585, 56, 1009, 437], 1.85, 1.67, [0.3, 2.97, 0.3], { lean: 0.87 });
  card('Tower', 'Life ring', 'tower', [1015, 47, 1394, 445], 1.4, 1.48, [1.07, 1.36, 0.13], { yaw: 1.12 });
  place('Tower', 'Lifeguard chair', 4.72, -8.44);
  for (const sign of [-1, 1])
    card(
      'Ladder',
      sign === 1 ? 'Near rail' : 'Far rail',
      'tower',
      [625, 504, 921, 915],
      1.11,
      1.69,
      [sign * 0.58, -0.17, 0],
      { yaw: Math.PI / 2 }
    );
  place('Ladder', 'Pool ladder', 5.63, 6.87);
  card('Stone', 'Blue shale', 'marble', [22, 739, 690, 1018], 2.52, 0.94, [0, -0.11, 0]);
  card('Reeds', 'Cattails', 'marble', [719, 714, 1042, 1034], 1.54, 1.65, [0, -0.1, 0]);
  card('Column', 'Fluted marble', 'tower', [1020, 450, 1361, 925], 1.28, 2.27, [0, -0.13, 0], {
    profile: [
      [0, 0],
      [0.53, 0.14],
      [1, 0],
    ],
  });
  for (const [i, [x, z, k]] of [
    [-9.68, -4.66, 1.02],
    [-9.71, -2.07, 0.66],
    [-3.41, -9.33, 0.93],
    [2.13, -9.72, 0.52],
    [8.77, -9.34, 0.91],
    [-9.17, 8.52, 0.71],
    [-9.39, 4.35, 0.61],
  ].entries())
    place('Stone', 'Rock ' + (i + 1), x, z, k);
  for (const [i, [x, z, k]] of [
    [-9.85, -5, 1.12],
    [-9.65, 7.1, 0.79],
    [-9.47, 9.19, 0.9],
    [-4.21, 9.88, 0.65],
    [2.2, 10, 0.92],
    [7.51, 9.9, 0.84],
    [9.97, 5.15, 0.83],
    [9.8, 2.03, 0.64],
    [9.8, -4.97, 0.78],
    [9.58, -8.81, 0.91],
    [7.59, -9.7, 0.84],
    [1.74, -9.65, 1.17],
    [-3.21, -9.76, 0.71],
  ].entries())
    place('Reeds', 'Reeds ' + (i + 1), x, z, k);
  for (const [i, [x, z, k]] of [
    [-9.34, 5.96, 0.86],
    [8.11, -9.6, 1.07],
    [-9.62, -2.71, 0.63],
  ].entries())
    place('Column', 'Column ' + (i + 1), x, z, k);
  card('Needles', 'Twin peaks', 'fittings', [814, 24, 1080, 742], 2.17, 5.66, [0, -0.55, 0]);
  card('Needle', 'Basalt tooth', 'fittings', [1082, 194, 1354, 754], 1.46, 3.78, [0, -0.44, 0]);
  for (const [i, [x, z, k]] of [
    [-10.03, -4.7, 0.96],
    [-10.07, 4.91, 1],
    [-10.15, 6.21, 0.77],
    [-9.09, -8.36, 1.2],
    [-8.32, -9.32, 0.99],
    [-4.74, -10.1, 0.91],
    [6.73, -10.21, 1.23],
    [8.71, -10.23, 0.94],
  ].entries())
    place(i % 2 ? 'Needle' : 'Needles', 'Peak ' + (i + 1), x, z, k);
  finish('pool');
}
wood();
auditorium();
pool();
buildCampus({ start, place, add, block, card, floor, image, finish, current: () => room });
const pack = (v) => JSON.stringify(v, (_, n) => (typeof n === 'number' ? Number(n.toFixed(6)) : n));
writeFileSync(
  'isometric/diorama-data.mjs',
  '// Generated by node tools/dioramas/bake.mjs\nexport const rooms = {\n' +
    Object.entries(rooms)
      .map(
        ([key, { parts, placements, ...info }]) =>
          key +
          ':{...' +
          pack(info) +
          ',parts:[\n' +
          parts.map(pack).join(',\n') +
          '\n],placements:[\n' +
          placements.map(pack).join(',\n') +
          '\n]}'
      )
      .join(',\n') +
    '\n};\n'
);
