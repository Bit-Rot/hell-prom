// Room-local coordinates in world units. X runs along the back wall and Z
// along the left wall. Keep the centre open for the party and encounters.
export function furnishingPlan(room, unit, features) {
  const X = (room.rect[2] * unit) / 2;
  const Z = (room.rect[3] * unit) / 2;
  const has = (id) => features.some((f) => f.id === id);
  const plan = { pieces: [], lost: has('lost') };
  const put = (key, x, z, scale = 1, feature = '', y = 0, mirror = false) => {
    plan.pieces.push({ key, x, z, scale, feature, y, mirror });
  };
  const floorHeight = 0.016;
  const floor = (key, width, depth) => put(key, 0, 0, [width, 1, depth], '', floorHeight);
  const plant = (x, z, scale = 1) => put('snapdragon', x, z, scale);
  const northDoor = Object.keys(room.exits).some((k) => k.startsWith('n'));
  const lockers = (x, scale, feature) => { plan.lockers = { x, scale, feature }; };
  switch (room.id) {
    case 'lobby':
      floor('crescent-rug', 1.26, 1.45);
      if (room.exits.w) put('reception-counter', northDoor ? -2.66 : -1.75, -Z + 0.91, northDoor ? 0.68 : 0.91);
      else put('reception-counter', -X + 1.06, -1.85, 0.91, '', 0, true);
      plant(X - 0.88, -Z + 0.87, 1.23);
      plant(-X + 0.8, Z - 0.9, 1.06);
      break;
    case 'nurse':
      if (X > Z) {
        put('infirmary-sign', -4.65, -Z + 0.35, 1.38, '', 1.32);
        put('medical-cabinet', 4.86, -Z + 1.06, 1.57, 'medicine');
        for (const x of [-4.9, 4.9]) put('infirmary-cot', x, 1.37, 1.08);
        break;
      }
      put('infirmary-sign', -2.15, -Z + 0.35, 1.38, '', 1.32);
      put('medical-cabinet', 2.24, -Z + 1.06, 1.57, 'medicine');
      for (const z of [-Z + 2.56, Z - 2.56]) put('infirmary-cot', -2.47, z, 1.08);
      break;
    case 'utility':
    case 'security':
      lockers(-2.18, 0.72);
      if (room.id === 'utility') {
        put('breaker-panel', 2.36, -Z + 1, 1.54, 'box', 0.46);
        put('packing-crate', -2.93, Z - 1.06, 1.14);
        put('packing-crate', -1.81, Z - 0.94, 0.8);
      } else {
        if (has('cameras')) put('security-camera', 2.3, -Z + 0.94, 1.68, 'cameras', 1.55);
        put('filing-cabinet', 2.84, -Z + 1.03, 1.52);
        put('trestle-table', -2.61, Z - 1.76, 0.7, '', 0, true);
      }
      break;
    case 'library':
    case 'music':
    case 'council': {
      const office = room.id === 'council';
      if (office) {
        floor('quill-rug', 1.42, 1.42);
        put('filing-cabinet', northDoor ? -3.12 : -2.65, -Z + 1.04, 1.94, 'file');
        put('filing-cabinet', northDoor ? -1.78 : -1.15, -Z + 1.04, 1.94);
        plant(2.79, -Z + 0.8);
      } else {
        const music = room.id === 'music';
        lockers(2.19, 0.72, music ? 'locker' : 'hidden');
        if (music) put('instrument-rack', northDoor ? -2.58 : -2.11, -Z + 0.97, 1.45);
        else {
          put('reference-books', -2.58, -Z + 0.78, 1.48, 'research');
          if (!northDoor) put('reference-books', -0.57, -Z + 0.78, 1.48);
        }
      }
      put('trestle-table', -2.61, Z - 1.76, 0.7, '', 0, true);
      if (has('battery')) put('flashlight-batteries', -2.61, Z - 1.76, 1.52, 'battery', 1.04);
      if (has('find')) put('instrument-case', 2.35, 2.16, 1.3, 'find');
      break;
    }
    case 'bell':
    case 'auditorium': {
      const auditorium = room.id === 'auditorium';
      const width = auditorium ? 7.65 : 6;
      if (!auditorium) put('stage-riser', 0, -Z + 1.61, [width / 3.47, 0.64, 1.04]);
      for (const s of [-1, 1]) put('velvet-curtain', s * (width / 2 - 0.53), -Z + 0.89, auditorium ? 1.08 : 1.67, '', auditorium ? 0 : 0.56, s < 0);
      if (auditorium) {
        const passage = Object.values(room.exits).find(exit => exit.shortcut === 'backstage');
        if (has('backstage')) plan.backstage = { x: X - 0.01, z: (passage.offset - 0.5) * Z * 2 };
        if (has('case')) put('equipment-case', -2.72, -Z + 2.05, 1.16, 'case');
      }
      break;
    }
    case 'courtyard':
      put('groundskeeping-shed', -X + (room.exits.w ? 3.75 : 3.16), -Z + 2.65, 1.13, 'shed');
      for (const [x, z] of [[-1.46,-2.7],[2.27,-2.79],[5.04,-2.68],[6.94,1.93]]) plant(x, z, 1.24);
      break;
    case 'pool':
      floor('pool-lanes', X * 0.243, Z * 0.307);
      put('drain-valve', -X + 2.68, -Z + 1.11, 1.61, 'drain', 0.48);
      break;
    case 'gym':
      floor('court-markings', X * 0.237, Z * 0.36);
      for (const s of [-1, 1]) put('retractable-bleachers', s * 4.72, -Z + 0.99, 1.06, s > 0 ? 'bleachers' : '');
      break;
    case 'shop':
      put('woodshop-bench', -X + 1.67, -Z + 1.68, 1.01, 'bench', 0, true);
      put('broken-toolbox', X - 1.79, -Z + 1.56, 1.18, 'tools');
      put('packing-crate', -X + 0.91, 1.76, 1.12);
      put('packing-crate', -X + 1.97, 2.58, 0.76);
      put('packing-crate', -X + 0.86, 2.94, 0.92);
      break;
    case 'cafe':
      put('water-pump', X - 1.45, -Z + 1.12, 1.16, 'pump');
      put('supply-cupboard', -X + 1.26, -Z + 1, 1.55, 'cupboard');
      for (const x of [-X * 0.49, X * 0.49]) {
        const belowDoor = x < 0 && (room.exits.nw || room.exits.n?.offset === 0.25);
        for (const z of X < Z ? [-2.22, 3.9] : [-Z + (belowDoor ? 2.62 : 2.25), Z - 1.8]) {
          put('trestle-table', x, z, 0.84);
          put('hoof-stool', x + 0.33, z + 0.97, 0.83);
        }
      }
      break;
    case 'math':
    case 'english':
    case 'art':
    case 'science': {
      const lab = room.id === 'science';
      const math = room.id === 'math';
      if (math) lockers(2.35, 0.65, 'locker');
      if (northDoor) put('lunar-chalkboard', -X + 0.89, -Z + 1.52, 0.91, '', 1.24, true);
      else put('lunar-chalkboard', math ? -1.25 : 0, -Z + 1, 1.02, '', 1.17);
      for (const x of [-2.4, 2.4]) {
        for (const z of [-Z + 2.02, Z - 1.88]) {
          const drawer = !lab && x < 0 && z < 0;
          put(lab ? 'chemistry-desk' : 'student-desk', x, z, lab ? 0.82 : 0.99, drawer ? 'drawer' : '');
          const byHinge = room.exits.w && x < 0 && z < 0 && Z === 4;
          put('hoof-stool', x + (byHinge ? 0.57 : 0.29), z + 1, 0.83);
        }
      }
      if (has('battery')) put('flashlight-batteries', -2.62, Z - 1.56, 1.6, 'battery', lab ? 1.03 : 1.15);
      if (has('journal')) put('abandoned-journal', 2.32, -Z + 2.04, 1.55, 'journal', 1.14);
      if (has('fuse')) put('fuse-tray', 1.13, Z - 0.92, 1.56, 'fuse');
      break;
    }
  }

  // Dynamic rewards have logical cells assigned by the expedition. Prefer
  // those cells, then nearby open ground if occupied by another furnishing.
  const extras = {
    fund: 'fundraiser-safe', emergency: 'emergency-cabinet', reserve: 'staff-reserve',
    rift: 'torn-prom-banner', scoutCache: 'scouting-kit', supplyCache: 'supply-cache',
  };
  for (const { id, at } of features) {
    if (!extras[id]) continue;
    if (id === 'rift') {
      put(extras[id], X - 1.6, -Z + 0.61, 1.05, id, 1.63);
      continue;
    }
    const target = [(at[0] - 2) * X * 0.4, (at[1] - 2) * Z * 0.4];
    const candidates = [target];
    for (const x of [-X + 1.14, X - 1.14]) candidates.push([x, 0]);
    candidates.push([0, Z - 1.24]);
    for (const x of [-X + 1.03, X - 1.03, -X * 0.42, X * 0.42])
      for (const z of [-Z + 1.26, Z - 1.18, -Z * 0.45, Z * 0.45]) candidates.push([x, z]);
    const score = ([x, z]) => {
      let cost = Math.hypot(x - target[0], z - target[1]);
      for (const [dir, { offset }] of Object.entries(room.exits)) {
        const along = 'ns'.includes(dir[0]);
        const u = offset * 2 - 1;
        const dx = x - (along ? X * u : dir[0] === 'w' ? -X : X);
        const dz = z - (along ? dir[0] === 'n' ? -Z : Z : Z * u);
        cost += 10 * Math.max(0, 1.9 - Math.hypot(dx, dz));
        // Leave the swing of an upper door clear when placing pickup rewards.
        if (dir[0] === 'n' && dz < 2.4 && Math.abs(dx) < 1.7) cost += 25;
        if (dir[0] === 'w' && dx < 2.4 && Math.abs(dz) < 1.7) cost += 25;
      }
      for (const p of plan.pieces) {
        if (p.y > 1.5 || p.y === floorHeight) continue;
        // Account for how the diagonal camera stacks objects on screen.
        const dx = p.x - x, dz = p.z - z;
        const screen = Math.hypot((dx - dz) * 0.707, (dx + dz) * 0.5 - p.y * 0.707);
        cost += 10 * Math.max(0, 1.63 - screen);
        cost += 12 * Math.max(0, 1.83 - Math.hypot(dx, dz));
      }
      if (room.id === 'hall' && z < -Z + 2) cost += 10;
      if (room.id === 'pool' && Math.abs(x) < X * 0.8 && Math.abs(z) < Z * 0.76) cost += 20;
      if (Math.hypot(x, z) < 2.8) cost += 5;
      return cost;
    };
    const [x, z] = candidates.sort((a, b) => score(a) - score(b))[0];
    put(extras[id], x, z, id === 'scoutCache' ? 1.25 : 1, id);
  }
  return plan;
}
