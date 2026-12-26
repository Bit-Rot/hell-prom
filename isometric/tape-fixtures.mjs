// The three switches along the back wall each feed a separate bank of lamps.
export const banks = [-4, 0, 4].map((z, i) => ({ id: 'bank' + i, x: -7.85, y: 2.75, z }));
// Positive Z appears on the left in both the room and the recording.
const [left, middle, right] = [...banks].sort((a, b) => b.z - a.z);
export const musicSequence = [left, right, left, middle, left];
export const monitor = { x: -0.88, y: 1.85, z: -2.17, width: 1.28, height: 1, depth: 0.08 };
export const avDesk = { x: -2.28, z: 1.24 };
export const hasStairs = room => ['stairs', 'landing'].includes(room.decor);
export const customLighting = room => hasStairs(room) || ['rehearsal', 'corridor', 'mosaic'].includes(room.decor);

// Leave a real opening through all three floor layers for the descending treads.
export function stairFloor(box, floor) {
  const slab = (x, z, w, d) => box(x, -0.22, z, w, 0.44, d, floor);
  slab(-1.95, 0, 4.1, 8);
  slab(3.25, 0, 1.5, 8);
  slab(1.3, 2.15, 2.4, 3.7);
  slab(1.3, -3.75, 2.4, 0.5);
}

function stairs({ box, glow }) {
  for (let i = 0; i < 10; i++) {
    const y = -0.19 * (i + 1), z = -3.31 + i * 0.38;
    box(1.3, y - 0.12, z, 2.4, 0.24, 0.38, 0x929292);
    glow(3);
    box(1.3, y + 0.01, z + 0.148, 2.3, 0.028, 0.082, i < 4 ? 0xe2a654 : 0x783119);
    glow(0);
  }
  for (const x of [0.04, 2.56]) {
    box(x, -0.91, -1.6, 0.12, 2, 3.86, 0x44464a);
    for (const z of [0.28, -1.6, -3.48]) box(x, 0.51, z, 0.08, 1.02, 0.08, 0x20222a);
    box(x, 1.04, -1.6, 0.1, 0.1, 3.9, 0xe1b463);
  }
}

function vending({ box, glow }) {
  const x = -2.2;
  box(x, 1.24, -3.29, 1.86, 2.48, 1.25, 0x8e192c);
  box(x, 1.36, -2.64, 1.62, 1.96, 0.08, 0x141526);
  glow(3);
  box(x, 2.12, -2.57, 1.51, 0.31, 0.06, 0xd63e27);
  for (const w of [0.1, 0.26]) box(x, 2.12, -2.52, w, 0.36 - w, 0.04, 0xffe4ba);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    box(x - 0.58 + i * 0.28, 1.03 + j * 0.33, -2.57, 0.17, 0.24, 0.04, [0x53ad9e, 0xdda348, 0xbb312b][(i + j) % 3]);
  }
  box(x + 0.55, 1.65, -2.57, 0.24, 0.13, 0.05, 0x7fffd0);
  glow(0);
  box(x, 0.53, -2.57, 1.17, 0.23, 0.09, 0x050305);
}

// The aisle cuts through the concentric risers, two shallow steps per row.
export function riserHeight(x, z) {
  if (Math.abs(z) < 1) return Math.max(0, Math.min(8, Math.ceil(2 - x))) * 0.16;
  const r = Math.hypot(x - 6, z);
  return Math.max(0, Math.min(4, Math.ceil((r - 4) / 2))) * 0.32;
}

function rehearsal({ box, chunk }) {
  for (let i = 0; i < 8; i++) {
    const h = 0.16 * (i + 1);
    box(1.5 - i, h / 2, 0, 1, h, 2, 0x947460);
    box(1.94 - i, h, 0, 0.09, 0.028, 2, 0xe8cf92);
  }
  box(-7, 0.64, 0, 2, 1.28, 2, 0x947460);
  for (const side of [-1, 1]) {
    // Slice the curved terraces across the aisle. Contiguous strips share
    // edges, so the tape's vertex snapping never opens cracks between rows.
    for (let i = 0; i < 56; i++) {
      const z = 1 + (i + 0.5) / 8;
      let edge = 6;
      for (let row = 0; row < 4; row++) {
        const r = 4 + row * 2, h = 0.32 * (row + 1);
        const x = 6 - Math.sqrt(Math.max(0, r * r - z * z));
        const end = row === 3 ? -8 : 6 - Math.sqrt(Math.max(0, (r + 2) ** 2 - z * z));
        if (x > end) {
          box((x + end) / 2, h / 2, side * z, x - end, h, 0.125, row % 2 ? 0x875846 : 0x926c51);
          if (x < edge) box(x - 0.04, h, side * z, 0.08, 0.025, 0.125, 0xd6ad74);
        }
        edge = x;
      }
    }
    for (const r of [5, 7, 9, 11]) {
      const h = riserHeight(6 - Math.sqrt(r * r - 4), 2);
      for (let angle = 1.75 / r; angle < 1.25 && r * Math.sin(angle) < 7; angle += 1.55 / r) {
        const a = side * angle, c = Math.cos(a), s = Math.sin(a);
        // Vinyl seat and back on two pairs of crossed tubular legs.
        const part = (x, y, z, w, height, d, colour, tilt = 0) =>
          chunk([6 + (x - r) * c + z * s, h + y, (r - x) * s + z * c], [w, height, d], a, tilt, colour);
        part(0, 0.53, 0, 0.66, 0.09, 0.72, 0x27475e);
        part(-0.35, 0.97, 0, 0.07, 0.37, 0.72, 0x315878, 0.1);
        for (const z of [-0.32, 0.32]) {
          for (const tilt of [-0.73, 0.73]) part(0, 0.28, z, 0.052, 0.78, 0.052, 0xb2b1a6, tilt);
          part(-0.32, 0.8, z, 0.052, 0.59, 0.052, 0xb2b1a6, 0.12);
        }
      }
    }
  }
  for (const { x, y, z } of banks) {
    box(x - 0.09, y, z, 0.13, 0.52, 0.4, 0xf5e6cf);
    box(x, y, z, 0.1, 0.22, 0.15, 0x392d2d);
  }
}

export function furnish(room, parts, width, depth) {
  const { box, glow } = parts;
  if (hasStairs(room)) stairs(parts);
  if (room.decor === 'landing') vending(parts);
  if (room.decor === 'rehearsal') rehearsal(parts);
  if (room.decor === 'corridor') {
    for (const x of [-2, 2]) box(x, 0.012, 0, 0.16, 0.02, depth, 0x711728);
    // Center each bank between consecutive west doors, including locked ones.
    const doors = Object.entries(room.exits)
      .filter(([dir]) => dir[0] === 'w')
      .map(([, exit]) => (exit.offset - 0.5) * depth)
      .sort((a, b) => a - b);
    const x = -width / 2 + 0.4, bankWidth = 2.85, doorClearance = 1.25;
    for (let j = 1; j < doors.length; j++) {
      if (doors[j] - doors[j - 1] < bankWidth + 2 * doorClearance) continue;
      const z = (doors[j - 1] + doors[j]) / 2;
      box(x, 1.05, z, 0.7, 2.1, bankWidth, 0x534b56);
      for (let i = -1; i <= 1; i++) {
        box(x + 0.38, 1.04, z + i * 0.93, 0.08, 2, 0.88, 0x733441);
        for (const y of [1.65, 1.75, 1.85]) box(x + 0.44, y, z + i * 0.93, 0.04, 0.04, 0.51, 0x221b26);
      }
    }
  }
  if (room.decor === 'entry') {
    // The same objects follow them down, even though the room does not.
    if (room.wing === 'west') {
      box(0.4, 0.46, -3.38, 1.6, 0.92, 1, 0x586781);
      box(0.4, 0.94, -3.38, 1.68, 0.09, 1.08, 0x243341);
      for (let i = 0; i < 4; i++) box(-0.14 + i * 0.28, 1.04, -3.36, 0.22, 0.18, 0.51, i % 2 ? 0x833548 : 0xd5aa67);
    } else if (room.wing === 'field') {
      box(-2.4, 1.52, -3.9, 2.65, 1.72, 0.12, 0x255043);
      for (let i = 0; i < 6; i++) box(-2.56, 2.08 - i * 0.21, -3.81, 1.8 - (i % 3) * 0.41, 0.054, 0.04, 0xd6cfb8);
    } else {
      box(3.15, 0.46, 3.05, 1.44, 0.92, 1.05, 0x243341);
      box(3.15, 1.48, 3.05, 1.55, 1.12, 1.12, 0x121019);
      glow(5);
      box(3.1, 1.48, 3.62, 1.25, 0.87, 0.05, 0x343437);
      glow(0);
    }
  }
  if (room.decor === 'av') {
    // Laminate desk, steel drawer pedestal and a single cassette laid label up.
    const { x, z } = avDesk;
    const deskTop = 1.04;
    box(x, deskTop - 0.07, z, 2.6, 0.14, 1.35, 0xb47753);
    box(x, 0.79, z, 2.46, 0.22, 1.24, 0x423d47);
    box(x - 0.81, 0.42, z, 0.8, 0.84, 1.2, 0x252835);
    for (const y of [0.22, 0.59]) {
      box(x - 0.81, y, z + 0.6, 0.74, 0.32, 0.06, 0x63616b);
      box(x - 0.81, y + 0.06, z + 0.65, 0.33, 0.055, 0.06, 0xc3b8a3);
    }
    for (const dz of [-0.53, 0.53]) box(x + 1.12, 0.4, z + dz, 0.1, 0.8, 0.1, 0x76717a);
    if (parts.pickup) {
      // About 19 × 10 × 2.5 cm beside a 2.04-unit student.
      const top = deskTop + 0.03;
      box(x, deskTop + 0.015, z, 0.225, 0.03, 0.124, 0x11101a);
      glow(3);
      box(x, top + 0.001, z, 0.09, 0.002, 0.08, 0xffefcb);
      box(x, top + 0.003, z, 0.07, 0.002, 0.018, 0xff2035);
      for (const dx of [-0.074, 0.074]) box(x + dx, top + 0.001, z, 0.027, 0.002, 0.027, 0xbfbcb1);
      glow(0);
    }

    for (const x of [-0.8, 1.7]) {
      for (const dx of [-0.8, 0.8]) box(x + dx, 0.58, -2.8, 0.08, 1.16, 0.08, 0x666672);
      for (const y of [0.25, 1.1]) box(x, y, -2.8, 1.96, 0.1, 1.4, 0x243341);
      box(x, 1.83, -2.8, 1.68, 1.35, 1.22, 0x121019);
      if (x < 0) {
        const m = monitor;
        glow(8);
        box(m.x, m.y, m.z, m.width, m.height, m.depth, 0x343437);
        glow(0);
        // Recessed cassette mouth, brushed lip and the little transport key.
        box(m.x, 1.25, -2.17, 1.32, 0.18, 0.09, 0x666672);
        box(m.x - 0.11, 1.25, -2.12, 1, 0.095, 0.012, 0x020104);
        box(m.x - 0.11, 1.3, -2.11, 1, 0.012, 0.012, 0xada59c);
        glow(3);
        box(m.x + 0.52, 1.25, -2.11, 0.13, 0.075, 0.05, 0x74bb9a);
        glow(0);
      } else box(x - 0.08, 1.85, -2.17, 1.28, 1, 0.08, 0x343437);
      for (let i = 0; i < 6; i++) box(x - 0.25, 0.38 + i * 0.106, -2.54, 0.68, 0.093, 0.57, i % 2 ? 0x74687c : 0x282435);
    }
  }
}
