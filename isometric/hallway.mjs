import * as T from './three.mjs';

import { projectDoor } from './rooms.mjs';
import { tintCutout } from './waltz.mjs';

export const partyPath = 'isometric/party/';

// Pixel coordinates refer to the original cutouts, before WebP downsampling.
const sizes = {
  floor: [1774, 887],
  wall: [1536, 1024],
  bell: [1419, 1108],
  door: [1097, 1434],
  tongue: [1536, 1024],
  tower: [1122, 1402],
  lockers: [1429, 1100],
  chest: [1261, 1247],
};
let loading;
export function loadHallway() {
  const loader = new T.TextureLoader();
  return (loading ??= Promise.all(
    [...Object.keys(sizes), 'door-back'].map(async (name) => {
      const map = await loader.loadAsync(
        new URL('../assets/isometric/hall/' + name + '.webp', import.meta.url).href
      );
      map.flipY = false;
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      return [name, map];
    })
  )
    .then(Object.fromEntries)
    .catch((error) => {
      loading = null;
      throw error;
    }));
}

// Measure the bell portal from the threshold to the fangs so the crown
// projects to the middle of the opening, below the lintel.
function doorFrame(room, dir) {
  return room.exits[dir]?.to === 'bell'
    ? { inset: 0.52, width: 3.5, height: 2.5 }
    : { inset: 0.19, width: 2.24, height: 3.19 };
}

export function doorTarget(room, dir, p) {
  return projectDoor(dir, p, doorFrame(room, dir));
}

// Bake the orthographic drawing onto each patch. Combine surfaces with
// the same texture so repeated wall bays and bells cost one draw each.
export function hallwayModel(room, unit, maps, { active, cleared, doors, open = [], lost, lockers, focus, separate = false }) {
  const hall = room.id === 'hall';
  const garden = room.id === 'courtyard';
  const W = room.rect[2] * unit,
    D = room.rect[3] * unit;
  const model = new T.Group();
  const batches = new Map();
  // Optional ground pivots for animated rooms. Keep baked vertex coordinates
  // intact so the wall shader can still cut openings in room space.
  let part = model;
  function pivot(name, x, z) {
    if (!separate) return;
    part = new T.Group();
    part.name = name;
    part.position.set(x, 0, z);
    model.add(part);
  }
  function attach(parent, object) {
    if (parent !== model) object.position.sub(parent.position);
    parent.add(object);
  }
  pivot('boards', 0, 0);
  const ink = '#190f15',
    wine = '#321829';
  const quad = [0, 1, 2, 0, 2, 3];
  function face(key, points, uv, tint = 1, indices = quad) {
    const paint = sizes[key];
    const name = paint ? key : 'trim';
    const id = separate ? part.id + '/' + name : name;
    if (!batches.has(id)) batches.set(id, { name, part, position: [], color: [], uv: [], index: [] });
    const batch = batches.get(id);
    const color = new T.Color(paint ? '#ffffff' : key).multiplyScalar(tint);
    const start = batch.position.length / 3;
    for (const i of indices) batch.index.push(start + i);
    for (let i = 0; i < points.length; i++) {
      batch.position.push(...points[i]);
      batch.color.push(color.r, color.g, color.b);
      if (paint) batch.uv.push(uv[i][0] / paint[0], uv[i][1] / paint[1]);
    }
  }
  const flat = (k, x, z, w, d, y, uv) =>
    face(
      k,
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y, z + d],
        [x, y, z + d],
      ],
      uv
    );
  const front = (k, x, z, w, b, t, uv) =>
    face(
      k,
      [
        [x, b, z],
        [x + w, b, z],
        [x + w, t, z],
        [x, t, z],
      ],
      uv
    );
  const side = (k, x, z, d, b, t, uv) =>
    face(
      k,
      [
        [x, b, z],
        [x, b, z - d],
        [x, t, z - d],
        [x, t, z],
      ],
      uv
    );
  // The top, front and right faces share seven corners. Each pin has
  // one UV across all three faces, including the seams at the top lip.
  const openBox = (key, left, right, near, far, bottom, top, uv) =>
    face(key, [
      [left, bottom, near], [right, bottom, near], [right, top, near], [left, top, near],
      [right, bottom, far], [right, top, far], [left, top, far],
    ], uv, 1, [
      0, 1, 2, 0, 2, 3,
      1, 4, 5, 1, 5, 2,
      6, 5, 2, 6, 2, 3,
    ]);

  // A single contact diamond under each shoe or case.
  function shade(x, z, w, d) {
    face('#26111a', [[x - w, 0.012, z], [x, 0.012, z + d], [x + w, 0.012, z], [x, 0.012, z - d]]);
  }
  // Fit the slab and thresholds to the authored footprint. In Field House
  // the room runs north-south, so swap the two axes of the painted boards.
  const X = W / 2,
    Z = D / 2;
  front('#28131b', -X, Z, W, -0.42, 0);
  side('#1b1016', X, Z, D, -0.42, 0);
  const rim = active ? '#af2b55' : '#4f1b32';
  front(rim, -X + 0.01, Z + 0.001, W - 0.02, -0.22, -0.06);
  side(rim, X + 0.001, Z - 0.01, D - 0.02, -0.22, -0.06);
  const [a, b, c, d] = [
    [632, 21],
    [1675, 571],
    [1091, 880],
    [56, 334],
  ];
  if (hall) flat('floor', -X, -Z, W, D, 0, W < D ? [a, d, c, b] : [a, b, c, d]);
  else {
    // One quad per floor. The material repeats the unmarked board patch.
    const u = (sizes.floor[0] * W) / 4, v = (sizes.floor[1] * D) / 4;
    flat('floor', -X, -Z, W, D, 0, [[0, 0], [u, 0], [u, v], [0, v]]);
  }
  for (const [dir, exit] of Object.entries(room.exits)) {
    if (dir[0] === 's' || dir[0] === 'e') {
      const south = dir[0] === 's';
      const x = south ? W * (exit.offset - 0.5) - 0.94 : X - 0.46;
      const z = south ? Z - 0.46 : D * (exit.offset - 0.5) - 0.94;
      const w = south ? 1.88 : 0.46,
        depth = south ? 0.46 : 1.88;
      pivot('threshold', x + w / 2, z + depth / 2);
      flat(ink, x, z, w, depth, 0.007);
      flat(
        doors.some((door) => door.dir === dir) ? '#ebae96' : wine,
        x + 0.05,
        z + 0.05,
        w - 0.1,
        depth - 0.1,
        0.009
      );
    }
  }

  // Open the shared edge when this room is between the camera and the
  // current party. A wide room can border two different neighbours.
  const [column, row] = room.rect;
  const cutNorth = (x) => focus && row === focus[1] + focus[3] &&
    column + (x + X) / unit >= focus[0] && column + (x + X) / unit < focus[0] + focus[2];
  const cutWest = (z) => focus && column === focus[0] + focus[2] &&
    row + (z + Z) / unit >= focus[1] && row + (z + Z) / unit < focus[1] + focus[3];
  const wallUV = [
    [58, 586],
    [1478, 1006],
    [1478, 120],
    [58, -132],
  ];
  for (let i = 0; i < W / 4; i++) {
    const x = -X + 4 * i;
    pivot('bay', x + 2, -Z);
    if (cutNorth(x + 2)) {
      flat(wine, x, -Z, 4, 0.12, 0.006);
      continue;
    }
    front('wall', x, -Z + 0.025 + (i % 2) * 0.012, 4, 0,
      hall ? [5.8, 5.68, 5.93, 5.68][i] : garden ? 1.45 : 4.8, wallUV);
    if (!hall && room.id !== 'bell') continue;
    // One affine quad per watchbell. A constant texel scale across both
    // tassels avoids stretching the rope to fit the contour of the shingles.
    const center = x + 2.05;
    const width = W === 16 && i === 2 ? 1.86 : 2.24;
    const height = ((width * 1083) / 1260) * 0.89;
    const top = width < 2 ? 4.24 : 4.07;
    const tilt = width * 0.22;
    const edge = (sign, y) => [center + (sign * width) / 2, y + sign * tilt, -Z + 0.22];
    face(
      'bell',
      [edge(-1, top - height), edge(1, top - height), edge(1, top), edge(-1, top)],
      [
        [80, 1095],
        [1340, 1095],
        [1340, 12],
        [80, 12],
      ]
    );
  }
  for (let i = 0; i < D / 4; i++) {
    pivot('bay', -X, -Z + 4 * i + 2);
    if (cutWest(-Z + 4 * i + 2)) {
      flat(wine, -X, -Z + 4 * i, 0.12, 4, 0.006);
      continue;
    }
    side('wall', -X + 0.025 + (i % 2) * 0.012, -Z + 4 * (i + 1), 4, 0, hall ? 5.37 : garden ? 1.45 : 4.8, [
      wallUV[1],
      wallUV[0],
      wallUV[3],
      wallUV[2],
    ]);
  }
  // Wall cutaways must leave the door, its frame and hinge in place.
  const openings = [];
  function doorway(x, dir, opened) {
    const west = dir[0] === 'w';
    const { inset, width, height } = doorFrame(room, dir);
    const at = (u, y) => west ? [-X + inset, y, x + u] : [x + u, y, -Z + inset];
    const uv = [[148, 1023], [918, 1468], [918, 172], [148, -273]];
    pivot('doorway', west ? -X + inset : x, west ? x : -Z + inset);
    openings.push(new T.Vector3(...at(0, 0.96)));
    const r = width / 2;
    face('door', [at(-r, 0.004), at(r, 0.004), at(r, height), at(-r, height)], uv);

    // Pivot a single double-sided quad at the left edge of the planks.
    const hinge = -width * 268 / 770;
    const geo = new T.BufferGeometry();
    geo.setIndex(west ? [0, 2, 1, 0, 3, 2] : quad);
    const corners = uv.flatMap(([u], i) => {
      const along = (u - 265) * width / 770;
      const y = i < 2 ? 0 : height;
      return west ? [0, y, along] : [along, y, 0];
    });
    geo.setAttribute('position', new T.Float32BufferAttribute(corners, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv.flatMap(([u, v]) => [u / sizes.door[0], v / sizes.door[1]]), 2));
    const material = new T.MeshBasicMaterial({ map: maps.door ?? null, side: 2, alphaTest: 0.5 });
    if (maps.door) tintCutout(material, 'door', { back: maps['door-back'] });
    if (!cleared) material.color.multiplyScalar(0.6);
    const leaf = new T.Mesh(geo, material);
    leaf.name = room.id + '/' + dir;
    leaf.position.set(...at(hinge, 0.004));
    leaf.position[west ? 'x' : 'z'] += 0.012;
    leaf.userData.openAngle = (west ? 1 : -1) * Math.PI * 0.55;
    if (opened) leaf.rotation.y = leaf.userData.openAngle;
    attach(part, leaf);
  }
  for (const [dir, exit] of Object.entries(room.exits)) {
    if (!'nw'.includes(dir[0]) || exit.to === 'bell') continue;
    doorway((dir[0] === 'w' ? D : W) * (exit.offset - 0.5), dir, open.includes(dir));
  }
  const boss = room.exits.n;
  if (boss?.to === 'bell') {
    // The tower is a fixed portal. Mirror the original west-wall projection
    // onto the north wall and align the mouth with the actual threshold.
    const { inset } = doorFrame(room, 'n');
    const center = W * (boss.offset - 0.5);
    const tz = -Z + inset;
    pivot('portal', center, tz);
    openings.push(new T.Vector3(center, 1.45, tz));
    const L = 60, fold = 292, R = 972;
    const base = (u) => 1351 - 0.303 * (u - fold);
    // Keep the bell and eclipse on one affine projection. Only the bottom
    // of the right jamb needs an extra triangle to meet the sloping ink line.
    const roof = (u) => 1351 - 0.56 * (u - fold);
    const pin = (u, y) => {
      const inset = Math.max(0, fold - u) / 465;
      return [center + 1.86 - (u - fold) / 157 - inset, y, tz - inset];
    };
    const peak = (u) => ((u < fold ? base(u) : roof(u)) - 2) / 176;
    const foot = 1.15;
    face(
      'tower',
      [
        pin(L, 0), pin(fold, 0), pin(fold, peak(fold)), pin(L, peak(L)),
        pin(R, foot), pin(R, peak(R)), pin(R, 0),
      ],
      [
        [L, base(L)], [fold, base(fold)], [fold, 2], [L, 2],
        [R, roof(R) - 176 * foot], [R, 2], [R, base(R)],
      ],
      1,
      [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 1, 6, 4]
    );

    flat('tongue', center - 1.16, -Z + 0.49, 2.32, 2.43, 0.023, [
      [717, 39],
      [43, 422],
      [946, 1090],
      [1571, 703],
    ]);
  }

  if (hall || lockers) {
    const scale = lockers?.scale ?? (W === 8 ? 0.6 : 0.95),
      lx = lockers ? lockers.x - 2 * scale : W === 8 ? 1.32 : room.exits.n?.offset === 0.5 ? 2.14 : -1.05,
      rx = lx + 4 * scale,
      fz = -Z + 0.88,
      bz = -Z + 0.25,
      low = scale,
      high = 2.72 * scale;
    // Corner-pin the projection to three visible planes. The strides hang
    // from the cabinet on their own alpha-tested sheet.
    pivot('locker-bank', lx, fz);
    openBox('lockers', lx, rx, fz, bz, low, high, [
      [200, 518], [1120, 874], [1120, 486], [195, 99],
      [1216, 802], [1222, 430], [302, 32],
    ]);
    front('lockers', lx - 0.25 * scale, fz - 0.038, 4.44 * scale, 0, 1.034 * scale, [
      [142, 802],
      [1163, 1147],
      [1163, 875],
      [142, 485],
    ]);
    for (let i = 0; i < 8; i++)
      shade(lx + (-0.095 + i * 0.546) * scale, fz - 0.135 - i * 0.012, 0.215 * scale, 0.104);
  }

  if (lost) {
    const a = -2.93,
      b = -1.51,
      c = -Z + 0.885,
      d = -Z + 0.115,
      h = 0.91;
    pivot('treasure', (a + b) / 2, (c + d) / 2);
    openBox('chest', a, b, c, d, 0.013, h, [
      [190, 945], [705, 1223], [705, 811], [190, 615],
      [987, 991], [989, 631], [253, 454],
    ]);
    // The handle and rays stand above the back hinge on one cutout.
    front('chest', a - 0.16, d + 0.006, 1.68, h, h + 1.43, [
      [170, 434],
      [1040, 644],
      [1040, -10],
      [170, -220],
    ]);
    shade((a + b) / 2, (c + d) / 2, 0.84, 0.4);

    model.userData.lost = new T.Vector3((a + b) / 2, 0.94, (c + d) / 2);
  }
  for (const { name, part, position, color, uv, index } of batches.values()) {
    const geo = new T.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const material = new T.MeshBasicMaterial({
      map: maps[name] ?? null,
      vertexColors: true,
      side: 2,
      alphaTest: 0.5,
    });
    if (material.map) tintCutout(material, name, { boards: name === 'floor' && !hall, openings });
    if (!cleared) material.color.multiplyScalar(0.6);
    if (name === 'tower' && cutNorth(0)) {
      // Fade the roof when the camera is focused on the boss room.
      material.transparent = true;
      material.depthWrite = false;
      material.opacity = 0.18;
      material.alphaTest *= material.opacity;
    }
    const mesh = new T.Mesh(geo, material);
    mesh.name = name;
    attach(part, mesh);
  }
  return model;
}
