import * as T from './three.mjs';

import { tintCutout } from './waltz.mjs';
export { tintShell } from './waltz.mjs';

export const party = ['brock', 'candice', 'max', 'felix', 'riley'];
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
    Object.keys(sizes).map(async (name) => {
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

// Bake the orthographic drawing onto each patch. Combine surfaces with
// the same texture so repeated wall bays and bells cost one draw each.
export function hallwayModel(room, unit, maps, { active, cleared, doors, lost, lockers, backstage, focus }) {
  const hall = room.id === 'hall';
  const garden = room.id === 'courtyard';
  const W = room.rect[2] * unit,
    D = room.rect[3] * unit;
  const model = new T.Group();
  const batches = new Map();
  const ink = '#190f15',
    wine = '#321829';
  function face(key, points, uv, tint = 1) {
    const paint = sizes[key];
    const name = paint ? key : 'trim';
    if (!batches.has(name)) batches.set(name, { position: [], color: [], uv: [] });
    const batch = batches.get(name);
    const color = new T.Color(paint ? '#ffffff' : key).multiplyScalar(tint);
    for (const i of [0, 1, 2, 0, 2, 3]) {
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
  function box(x, z, w, d, b, t, top, f, r) {
    flat(top, x, z, w, d, t);
    flat(ink, x, z, w, d, b);
    front(f, x, z + d, w, b, t);
    front(ink, x, z, w, b, t);
    side(r, x + w, z + d, d, b, t);
    side(ink, x, z + d, d, b, t);
  }
  // A screen projection is affine in x, y and z. Each drawing has its own
  // calibration to absorb the illustrator's differences in foreshortening.
  function project(k, origin, anchor, X, Y, Z) {
    return (pts) =>
      face(
        k,
        pts,
        pts.map((p) =>
          anchor.map(
            (a, i) => a + (p[0] - origin[0]) * X[i] + (p[1] - origin[1]) * Y[i] + (p[2] - origin[2]) * Z[i]
          )
        )
      );
  }
  // A small ink contact mark, lying on the floor.
  function shade(x, z, w, d) {
    const p = (i) => [x + w * Math.cos((i * Math.PI) / 6), 0.012, z + d * Math.sin((i * Math.PI) / 6)];
    for (let i = 0; i < 6; i++) face('#26111a', [[x, 0.012, z], p(2 * i), p(2 * i + 1), p(2 * i + 2)]);
  }
  // Fit the slab and thresholds to the authored footprint. In Field House
  // the room runs north-south, so swap the two axes of the painted boards.
  const X = W / 2,
    Z = D / 2;
  box(-X, -Z, W, D, -0.42, -0.006, ink, '#28131b', '#1b1016');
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
    // Tile an unmarked corner of the floor so rugs and court lines read clearly.
    const boards = [[612, 132], [821, 242], [490, 423], [281, 313]];
    for (let x = -X; x < X; x += 4)
      for (let z = -Z; z < Z; z += 4) flat('floor', x, z, 4, 4, 0, boards);
  }
  for (const [dir, exit] of Object.entries(room.exits)) {
    if (dir === 's' || dir === 'e') {
      const south = dir === 's';
      const x = south ? W * (exit.offset - 0.5) - 0.94 : X - 0.46;
      const z = south ? Z - 0.46 : D * (exit.offset - 0.5) - 0.94;
      const w = south ? 1.88 : 0.46,
        depth = south ? 0.46 : 1.88;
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
  function doorway(x, west, tint, keep = false) {
    if (!keep && (west ? cutWest(x) : cutNorth(x))) return;
    // Mirror the north door onto the other visible wall.
    const at = (u, y) => west ? [-X + 0.19, y, x + u] : [x + u, y, -Z + 0.19];
    if (west) box(-X + 0.05, x - 0.86, 0.12, 1.72, 0.015, 1.93, ink, ink, wine);
    else box(x - 0.86, -Z + 0.05, 1.72, 0.12, 0.015, 1.93, ink, wine, ink);
    face(
      'door',
      [at(-1.12, 0.004), at(1.12, 0.004), at(1.12, 3.19), at(-1.12, 3.19)],
      [[148, 1023], [918, 1468], [918, 172], [148, -273]],
      tint
    );
  }
  for (const [dir, exit] of Object.entries(room.exits)) {
    const west = dir.startsWith('w');
    if (!dir.startsWith('n') && !(west && !hall)) continue;
    const shut = doors.some((door) => door.dir === dir);
    doorway((west ? D : W) * (exit.offset - 0.5), west, shut || !cleared ? 1 : 0.42);
  }
  if (backstage) doorway(backstage.x, false, 1, true);

  if (hall && !cutWest(0)) {
    // A narrow box defines the entrance, with a folded left return and
    // projecting cutout above.
    const tx = -X + 0.52,
      near = 2.13,
      far = -1.66;
    box(-X + 0.01, far + 0.1, 0.47, near - far - 0.2, 0.01, 2.45, ink, ink, '#0b0509');
    const gate = project('tower', [tx, 0, near], [292, 1351], [207, 95], [0, -211], [-157, 47.6]);
    const post = (a, b, l, h) =>
      gate([
        [tx, l, a],
        [tx, l, b],
        [tx, h, b],
        [tx, h, a],
      ]);
    post(near, far, 0, 2.03);
    gate([
      [tx, 0, near],
      [tx, 2.03, near],
      [-X, 2.03, near],
      [-X, 0, near],
    ]);
    // Counter-shear the round eclipse separately from the foundation.
    const roof = (u) => [tx, (1254 - 0.596 * (u - 592)) / 186, near - (u - 292) / 157];
    const bottom = (u) => [tx, 2.03, near - (u - 292) / 157];
    const uv = (u) => [u, 1351 - 0.303 * (u - 292) - 211 * 2.03];
    const L = 60,
      R = 972;
    // Start the transition above the jambs.
    const mid = (u) => [tx, 3.0 - (u - 592) * 0.00205, near - (u - 292) / 157];
    face('tower', [bottom(L), bottom(R), mid(R), mid(L)], [uv(L), uv(R), [R, 673], [L, 673]]);
    face(
      'tower',
      [mid(L), mid(R), roof(R), roof(L)],
      [
        [L, 673],
        [R, 673],
        [R, 2],
        [L, 2],
      ]
    );

    flat('tongue', -X + 0.485, -0.85, 2.48, 2.32, 0.023, [
      [717, 39],
      [1571, 703],
      [946, 1090],
      [43, 422],
    ]);
  }

  if (hall || lockers) {
    const scale = lockers?.scale ?? (W === 8 ? 0.6 : 0.95),
      lx = lockers ? lockers.x - 2 * scale : W === 8 ? 1.32 : -1.05,
      rx = lx + 4 * scale,
      fz = -Z + 0.88,
      bz = -Z + 0.25,
      low = scale,
      high = 2.72 * scale;
    // Corner-pin the projection to three visible planes. The strides hang
    // from the cabinet on their own alpha-tested sheet.
    const lf = [200, 518],
      rf = [1120, 874],
      rt = [1120, 486],
      lt = [195, 99],
      bt = [1222, 430],
      bl = [302, 32];
    face(
      'lockers',
      [
        [lx, low, fz],
        [rx, low, fz],
        [rx, high, fz],
        [lx, high, fz],
      ],
      [lf, rf, rt, lt]
    );
    face(
      'lockers',
      [
        [rx, low, fz],
        [rx, low, bz],
        [rx, high, bz],
        [rx, high, fz],
      ],
      [rf, [1216, 802], bt, rt]
    );
    flat('lockers', lx, bz, rx - lx, fz - bz, high, [bl, bt, rt, lt]);
    side(wine, lx, fz, fz - bz, low, high);
    front(ink, lx, bz, rx - lx, low, high);
    flat(ink, lx, bz, rx - lx, fz - bz, low);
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
    const p = [190, 945],
      q = [705, 1223],
      r = [705, 811],
      s = [190, 615],
      t = [989, 631];
    front('chest', a, c, b - a, 0.013, h, [p, q, r, s]);
    side('chest', b, c, c - d, 0.013, h, [q, [987, 991], t, r]);
    side(wine, a, c, c - d, 0.013, h);
    front(ink, a, d, b - a, 0.013, h);
    flat(ink, a, d, b - a, c - d, 0.013);
    // Fold the scarf and mittens across the top. Continue the drawing
    // vertically along the back hinge to give the handle and rays their profile.
    const seam = [253, 454],
      seamR = [989, 631];
    flat('chest', a, d, b - a, c - d, h, [seam, seamR, r, s]);
    front('chest', a - 0.16, d + 0.006, 1.68, h, h + 1.43, [
      [170, 434],
      [1040, 644],
      [1040, -10],
      [170, -220],
    ]);
    shade((a + b) / 2, (c + d) / 2, 0.84, 0.4);

    model.userData.lost = new T.Vector3((a + b) / 2, 0.94, (c + d) / 2);
  }
  for (const [name, { position, color, uv }] of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const material = new T.MeshBasicMaterial({
      map: maps[name] ?? null,
      vertexColors: true,
      side: 2,
      alphaTest: 0.5,
    });
    if (material.map) tintCutout(material, name);
    if (!cleared) material.color.multiplyScalar(0.6);
    const mesh = new T.Mesh(geo, material);
    mesh.name = name;
    model.add(mesh);
  }
  return model;
}
