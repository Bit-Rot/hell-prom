import * as T from './three.mjs';

export const unit = 8;
export function point(room, u = 0.5, v = 0.5) {
  const [x, z, w, d] = room.rect;
  return new T.Vector3((x + u * w) * unit, 0, (z + v * d) * unit);
}
export const onCell = (room, [x, y]) => point(room, (x + 0.5) / 5, (y + 0.5) / 5);
export function doorPoint(room, door) {
  const n = door.offset;
  return point(room, ...{ n: [n, 0], e: [1, n], w: [0, n], s: [n, 1] }[door.dir[0]]);
}

export function projectDoor(dir, p, { inset, width, height }) {
  if ('se'.includes(dir[0])) {
    const outward = p.clone();
    outward[dir[0] === 's' ? 'z' : 'x'] += 1;
    return { outward };
  }
  const west = dir[0] === 'w';
  const along = west ? 'z' : 'x';
  p[west ? 'x' : 'z'] += inset;
  p.y = height / 2;
  const corners = [-1, 1].flatMap(sign => [0, height].map(y => {
    const corner = p.clone();
    corner[along] += sign * width / 2;
    corner.y = y;
    return corner;
  }));
  return { corners };
}

// Each shell is one inward-wound cube. Face colours and the trim are geometry,
// so the only images in the scene belong to the billboards.
const ink = 0x303245,
  brass = 0xefbb71,
  wood = 0x865044,
  parchment = 0xffe4ab;
const finishes = {
  lobby: [0xe3bb85, 0x46767a],
  hall: [0xdda578, 0x51769c],
  shop: [0xc5855d, 0x724854],
  nurse: [0xb5d1bc, 0x477e78],
  math: [0xddb88a, 0x557464],
  cafe: [0xeab37f, 0xa85145],
  library: [0xc39370, 0x704955],
  auditorium: [0xb97769, 0x80384e],
  bell: [0xad8178, 0x503e5c],
  english: [0xd2ae88, 0x51737a],
  security: [0x95aaa8, 0x485971],
  science: [0xb3cdc6, 0x347376],
  courtyard: [0x91b979, 0x335d59],
  utility: [0xabb0a1, 0x466473],
  music: [0xd8ac91, 0x835570],
  art: [0xe3bca2, 0x6073a0],
  gym: [0xe7a561, 0x4e6493],
  pool: [0xb2d3cd, 0x3a7392],
  council: [0xc39874, 0x434c68],
};
const cube = new T.BoxGeometry();
const { position, normal } = cube.attributes;

// Batch each room into a single draw. The mirrored triangle winding and
// negated vertex normals make both culling and lighting face the interior.
function builder() {
  const positions = [],
    normals = [],
    colours = [];
  function box(x, y, z, w, h, d, colour, inward = false, side = null) {
    const tint = new T.Color();
    for (let f = 0; f < 6; f++) {
      if (side !== null && side !== f) continue;
      tint.set(Array.isArray(colour) ? colour[f] : colour);
      for (let n = 0; n < 6; n++) {
        const i = cube.index.getX(6 * f + (inward ? 5 - n : n)),
          sign = inward ? -1 : 1;
        positions.push(x + position.getX(i) * w, y + position.getY(i) * h, z + position.getZ(i) * d);
        normals.push(sign * normal.getX(i), sign * normal.getY(i), sign * normal.getZ(i));
        colours.push(tint.r, tint.g, tint.b);
      }
    }
  }
  function mesh() {
    const geo = new T.BufferGeometry();
    for (const [name, values] of Object.entries({ position: positions, normal: normals, color: colours }))
      geo.setAttribute(name, new T.Float32BufferAttribute(values, 3));
    return new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
  }
  return { box, mesh };
}

export function roomModel(room, active, cleared, doors, padding = 0) {
  const { box, mesh } = builder();
  const W = room.rect[2] * unit,
    D = room.rect[3] * unit,
    H = room.id === 'courtyard' ? 0.9 : 2.65;
  const [floor, wall] = finishes[room.id];
  const dark = new T.Color(wall).multiplyScalar(0.5);
  const edge = active ? 0xffce79 : ink;
  box(0, -0.23, 0, W - 0.02, 0.42, D - 0.02, ink);
  box(0, -0.075, 0, W - 0.01, 0.09, D - 0.01, edge);
  const floorColor = new T.Color(floor).multiplyScalar(cleared ? 1 : 0.8);
  box(0, H / 2, 0, W, H, D, [wall, wall, wall, floorColor, wall, wall], true);
  const slab = (x, z, w, d, c, y = 0.012) => box(x, y, z, w, 0.012, d, c);
  // A slim perimeter inlay and expansion joints trace the underlying grid.
  for (const s of [-1, 1]) {
    slab(s * (W / 2 - 0.32), 0, 0.055, D - 0.58, wall);
    slab(0, s * (D / 2 - 0.32), W - 0.58, 0.055, wall);
  }
  // Multi-cell dioramas absorb the internal gap. Keep their joints evenly spaced.
  const cols = (W + padding) / (unit + padding), rows = (D + padding) / (unit + padding);
  for (let i = 1; i < cols; i++) slab(W * (i / cols - 0.5), 0, 0.025, D, wood);
  for (let i = 1; i < rows; i++) slab(0, D * (i / rows - 0.5), W, 0.025, wood);
  for (const face of ['n', 'w', 's', 'e']) {
    const side = { n: 5, w: 1, s: 4, e: 0 }[face];
    const along = face === 'n' || face === 's',
      length = along ? W : D;
    const sign = face === 'n' || face === 'w' ? -1 : 1;
    function strip(u, y, width, height, colour, offset = 0.015) {
      if (along) box(u, y, sign * (D / 2 - offset), width, height, 0.001, colour, true, side);
      else box(sign * (W / 2 - offset), y, u, 0.001, height, width, colour, true, side);
    }
    strip(0, 0.36, length, 0.72, dark);
    strip(0, 0.735, length, 0.06, brass);
    strip(0, H - 0.08, length, 0.16, ink);
    strip(0, H - 0.2, length, 0.05, brass);
    for (let u = 0.42; u < length; u += 0.85) strip(u - length / 2, 0.35, 0.035, 0.7, wall, 0.022);
    for (const [dir, exit] of Object.entries(room.exits)) {
      if (dir[0] !== face) continue;
      const offset = length * (exit.offset - 0.5);
      const shut = doors.some((d) => d.dir === dir);
      strip(offset, 1.05, 1.65, 2.1, ink, 0.038);
      strip(offset, 0.98, 1.39, 1.96, shut ? wood : 0x212434, 0.05);
      if (shut) {
        strip(offset, 1, 1.22, 1.75, 0xaa6243, 0.063);
        strip(offset, 1.5, 0.78, 0.44, 0x97c7c4, 0.072);
        strip(offset + 0.44, 0.86, 0.13, 0.11, brass, 0.08);
      }
      strip(offset, 2.1, 1.78, 0.1, shut ? brass : dark, 0.08);
      const v = sign * ((along ? D : W) / 2 - 0.16);
      slab(
        along ? offset : v,
        along ? v : offset,
        along ? 1.7 : 0.32,
        along ? 0.32 : 1.7,
        shut ? brass : dark,
        0.028
      );
    }
  }

  // Simple room-specific silhouettes, kept around the walls to leave the
  // playable area and the combat line open.
  const block = (x, z, w, h, d, c) => box(x, h / 2, z, w, h, d, c);
  const table = (x, z, w, d, c = wood) => {
    block(x, z, w - 0.12, 0.66, d - 0.12, ink);
    box(x, 0.72, z, w, 0.14, d, c);
    box(x, 0.56, z, w - 0.08, 0.045, d - 0.08, brass);
  };
  const cabinet = (x, z, w, h, c) => {
    block(x, z, w, h, 0.56, c);
    box(x, h, z, w + 0.06, 0.07, 0.62, ink);
    for (const dy of [0.32, 0.55, 0.78]) box(x, h * dy, z + 0.29, w * 0.76, 0.048, 0.035, brass);
  };
  const planter = (x, z) => {
    block(x, z, 0.66, 0.62, 0.66, 0x9c5441);
    box(x, 0.59, z, 0.74, 0.15, 0.74, brass);
    box(x, 1, z, 0.73, 0.8, 0.73, 0x316154);
    box(x + 0.1, 1.44, z, 0.52, 0.46, 0.55, 0x629664);
  };
  const back = -D / 2 + 0.55,
    left = -W / 2 + 0.55;
  // The exterior pass uses the door panel itself as a button. Leave it
  // visible where the original room relied on a floating door icon.
  const clearNorth = padding && room.exits.n?.offset === 0.5;
  const clearWest = padding && room.exits.w?.offset === 0.5;
  switch (room.id) {
    case 'lobby':
      planter(left + 0.24, back + 0.26);
      planter(-left - 0.26, back + 0.24);
      table(left + 0.16, clearWest ? 2.35 : 0.25, 0.94, 2.55);
      box(left + 0.16, 0.97, clearWest ? 2.3 : 0.2, 0.58, 0.39, 0.55, 0x387476);
      box(left + 0.16, 1.18, clearWest ? 2.3 : 0.2, 0.65, 0.05, 0.65, brass);
      for (let i = -2; i <= 2; i++)
        box(left + 0.16, 1.46, back + 2 + i * 0.33, 0.1, 0.72, 0.25, i % 2 ? brass : parchment);
      slab(0.2, 0, 3.65, 3.5, 0x9d5448, 0.03);
      slab(0.2, 0, 3.42, 3.27, brass, 0.047);
      slab(0.2, 0, 3.28, 3.13, 0x9d5448, 0.065);
      break;
    case 'nurse':
      for (const z of [-D * 0.3, D * 0.25]) {
        block(left + 0.92, z, 2.36, 0.44, 1.22, wall);
        box(left + 0.92, 0.56, z, 2.33, 0.24, 1.2, 0xfef7e2);
        box(left + 0.16, 0.75, z, 0.55, 0.19, 0.96, 0xffffff);
      }
      box(clearNorth ? 2 : 0, 1.53, back - 0.5, 1.45, 1.43, 0.08, parchment);
      for (const a of [true, false]) box(clearNorth ? 2 : 0, 1.53, back - 0.44, a ? 0.27 : 0.98, a ? 0.98 : 0.27, 0.07, 0xc63736);
      break;
    case 'hall':
    case 'security':
    case 'utility':
      for (let i = 0; i < 4; i++) {
        const x = -1.44 + i * 0.96;
        cabinet(clearNorth ? x + Math.sign(x) * 1.1 : x, back, 0.91, 1.75, i % 2 ? 0x3b5471 : 0x506c8b);
      }
      break;
    case 'library':
    case 'music':
    case 'council':
      for (const s of [-1, 1]) cabinet(s * W * 0.31, back, 1.9, 2.15, wood);
      table(left + 0.55, back + 1.85, 1.8, 0.95);
      break;
    case 'auditorium':
    case 'bell':
      block(0, back + 0.55, W * 0.89, 0.47, 2.1, wood);
      for (const s of [-1, 1]) {
        block(s * W * 0.32, back, W * 0.21, 2.32, 0.58, 0x8c2639);
        block(s * W * 0.25, back + 0.23, 0.32, 2.42, 0.35, 0xb64349);
      }
      break;
    case 'courtyard':
      for (const x of [-0.4, -0.22, 0.22, 0.4]) planter(x * W, back + 0.3);
      break;
    case 'pool':
    case 'gym':
      slab(0, 0, W * 0.69, D * 0.68, parchment, 0.04);
      slab(0, 0, W * 0.66, D * 0.65, room.id === 'pool' ? 0x428ca2 : wood, 0.056);
      for (const z of [-0.16, 0, 0.16]) slab(0, D * z, W * 0.66, 0.045, parchment, 0.073);
      break;
    case 'shop':
      table(left + 0.34, back + 1, 1.55, 2.4);
      for (const [x, z, h] of [
        [2.5, -2.8, 1],
        [2.1, -1.7, 0.67],
        [2.9, -1.8, 0.4],
      ])
        block(x, z, 0.9, h, 0.9, wood);
      break;
    default:
      for (const x of [-0.31, 0.31])
        for (const z of [-0.31, 0.28]) {
          table(W * x, D * z, room.id === 'cafe' ? 2.65 : 1.55, 0.88, room.id === 'science' ? 0xb1dddd : wood);
          block(W * x, D * z + 0.74, 0.55, 0.43, 0.49, wall);
        }
      if (room.id !== 'cafe') {
        const x = clearNorth ? -2.35 : 0;
        const width = clearNorth ? 2.6 : 3.45;
        box(x, 1.58, back - 0.48, width, 1.34, 0.06, wood);
        box(x, 1.58, back - 0.43, width - 0.21, 1.14, 0.06, 0x245249);
      }
  }
  const result = mesh();
  result.position.copy(point(room));
  result.name = room.id;
  return result;
}
