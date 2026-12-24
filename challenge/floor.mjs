import { mysteries } from './encounters.mjs?v=61';
export const eventNames = { campfire: 'Campfire', forge: 'Forge', ...mysteries };
const weights = Object.keys(eventNames).map((key) => key + 'Weight');
const initialWeights = Object.fromEntries(weights.map((key) => [key, 1]));
export const mundane = ['Rope', 'Pick', 'Hammer', 'Fire', 'Heal', 'Boot', 'Sneak', 'Ear', 'Eye', 'Mask'];
export const arcane = ['Demonic', 'Angelic', 'Divination', 'Illusion', 'Enchantment'];
export const attributes = ['Strength', 'Dexterity', 'Charisma', 'Intelligence', 'Constitution', 'Wisdom'];
export const directions = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const reverse = { n: 's', w: 'e', s: 'n', e: 'w' };
const repeat = (n, value) => Array(n).fill(value);

export const defaults = {
  seed: 'first-bell',
  hp: 48,
  sanity: 2,
  luck: 3,
  freeze: 0,
  autoSlot: true,
  rooms: 15,
  combat: 5,
  mystery: 3,
  treasure: 1,
  rest: 2,
  shop: 1,
  hallucinations: 10,
  silverPiles: null,
  ...initialWeights,
  threshold: 8,
  reduction: 1,
  acts: [{}, {}, {}],
};
export const globalFields = {
  hp: ['Starting HP', 1, 999],
  sanity: ['Sanity dice', 1, 12],
  luck: ['Luck', 0, 99],
  freeze: ['Freeze limit', 0, 3],
};
export const actFields = {
  rooms: ['Explorable rooms', 4, 60],
  combat: ['Combat', 0, 60],
  mystery: ['Mystery', 0, 60],
  treasure: ['Treasure chests', 0, 60],
  rest: ['Rest sites', 0, 60],
  shop: ['Shop', 0, 60],
  hallucinations: ['Crates', 0, 60],
  silverPiles: ['Silver Piles', 0, 60],
  ...Object.fromEntries(
    Object.entries(eventNames).map(([id, name]) => [id + 'Weight', [name + ' weight', 0, 100]]),
  ),
  threshold: ['Boss threshold', 0, 100],
  reduction: ['Drop per room', 0, 10],
};
export function rules(s, i) {
  const a = { ...s, ...s.acts[i] };
  a.silverPiles ??= a.combat;
  a.hallucinations = Math.min(a.rooms, a.hallucinations);
  return a;
}
export const emptyCount = (s) => s.rooms - s.combat - s.mystery - s.shop;
function validate(s, fields, prefix = '') {
  for (const [k, [name, min, max]] of Object.entries(fields)) {
    if (k === 'silverPiles' && s[k] == null) continue;
    if (!Number.isInteger(s[k]) || s[k] < min || s[k] > max)
      throw Error(prefix + name + ' must be a whole number from ' + min + ' to ' + max + '.');
  }
}
export function migrateWeights(settings) {
  // Keep explicit legacy campfire/forge-only tuning. Default saves use the new pool.
  for (const layer of [settings, ...(Array.isArray(settings.acts) ? settings.acts : [])]) {
    if (!layer) continue;
    const old = layer.campfirePercent;
    if (old != null && (old !== 50 || layer !== settings)) {
      for (const key of weights) layer[key] = 0;
      layer.campfireWeight = old;
      layer.forgeWeight = 100 - old;
    }
    delete layer.campfirePercent;
  }
  for (const key of weights) settings[key] ??= 1;
}
function drawMysteries(s, act) {
  const next = random(s.seed + '/mysteries/' + act);
  let bag = [];
  return Array.from({ length: s.mystery }, () => {
    if (!bag.length) bag = Object.keys(eventNames).filter((k) => s[k + 'Weight'] > 0);
    let pick = next(bag.reduce((n, k) => n + s[k + 'Weight'], 0));
    const i = bag.findIndex((k) => (pick -= s[k + 'Weight']) < 0);
    return bag.splice(i, 1)[0];
  });
}
export function configure(input = {}) {
  const s = structuredClone({ ...defaults, ...input });
  if (typeof s.seed !== 'string' || !s.seed.trim() || s.seed.length > 80)
    throw Error('Enter a seed of 1–80 characters.');
  if (typeof s.autoSlot !== 'boolean') throw Error('Auto-slot must be on or off.');
  migrateWeights(s);
  validate(s, globalFields);
  validate(s, actFields);
  if (!Array.isArray(s.acts) || s.acts.length !== 3) throw Error('Expected three acts.');
  for (const layer of [s, ...s.acts])
    if (layer) {
      delete layer.damage;
      delete layer.bossDamage;
    }
  for (let i = 0; i < 3; i++) {
    const p = 'Act ' + (i + 1) + ' · ';
    if (!s.acts[i] || Object.keys(s.acts[i]).some((k) => !Object.hasOwn(actFields, k)))
      throw Error(p + 'Invalid override.');
    const a = rules(s, i);
    validate(a, actFields, p);
    if (a.mystery && !weights.some((k) => a[k]))
      throw Error(p + 'Give at least one mystery a positive weight.');
    if (emptyCount(a) < 0) throw Error(p + 'Too many encounters for the room count.');
    if (a.treasure > a.rooms) throw Error(p + 'Only one treasure chest fits in each room.');
    if (a.rest > a.rooms) throw Error(p + 'Only one rest site fits in each room.');
    if (a.silverPiles > a.rooms) throw Error(p + 'Only one Silver Pile fits in each room.');
    const count = s.acts[i].hallucinations ?? s.hallucinations;
    if (count !== defaults.hallucinations && count > a.rooms)
      throw Error(p + 'Only one Crate fits in each room.');
    if (Math.max(0, a.threshold - a.rooms * a.reduction) > 2)
      throw Error(p + 'The boss must remain reachable with one Sanity die after exploring all rooms.');
  }
  return s;
}

// Separate keyed streams keep the layout independent of rolls and rerolls.
export function random(seed) {
  let v = 2166136261;
  for (const ch of seed) v = Math.imul(v ^ ch.codePointAt(0), 16777619);
  return (n) => {
    v = (v + 0x6d2b79f5) | 0;
    let t = Math.imul(v ^ (v >>> 15), 1 | v);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}
export function distances(rooms, from = 0) {
  const queue = [from],
    dist = { [from]: 0 };
  for (const id of queue)
    for (const next of Object.values(rooms[id].exits)) {
      if (next in dist) continue;
      dist[next] = dist[id] + 1;
      queue.push(next);
    }
  return dist;
}
// Coordinates are in eight-unit bays. A door belongs to a particular bay, so
// opposing walls can have different local offsets at the same world point.
export function doorway(room, dir) {
  const offset = room.offsets[dir];
  const x = room.x + room.w * (dir[0] === 'e' ? 1 : dir[0] === 'w' ? 0 : offset);
  const y = room.y + room.h * (dir[0] === 's' ? 1 : dir[0] === 'n' ? 0 : offset);
  return [x, y];
}
export function validLayout(rooms) {
  const cells = new Set();
  for (const r of rooms) {
    for (let x = r.x; x < r.x + r.w; x++)
      for (let y = r.y; y < r.y + r.h; y++) {
        const k = x + ',' + y;
        if (cells.has(k)) return false;
        cells.add(k);
      }
    for (const [dir, id] of Object.entries(r.exits)) {
      const other = rooms[id],
        back = Object.keys(other.exits).find((k) => other.exits[k] === r.id);
      if (back?.[0] !== reverse[dir[0]] || !(r.offsets[dir] > 0 && r.offsets[dir] < 1)) return false;
      const [x, y] = doorway(r, dir),
        [u, v] = doorway(other, back);
      if (x !== u || y !== v) return false;
    }
  }
  const paths = distances(rooms),
    boss = rooms.find((r) => r.kind === 'boss');
  return (
    Object.keys(paths).length === rooms.length && paths[boss.id] >= 5 && Object.keys(boss.exits).length === 1
  );
}

// Breadth-first search through revealed rooms only. Each step identifies
// the actual crossing, even on walls with two doors.
export function route(r, to) {
  const paths = new Map([[r.current, []]]);
  for (const [from, path] of paths) {
    if (from === to) return path;
    for (const [dir, id] of Object.entries(r.rooms[from].exits))
      if (r.visited.includes(id) && !paths.has(id)) paths.set(id, [...path, { from, dir, to: id }]);
  }
  throw Error('No explored route.');
}

function layout(s, act, attempt) {
  const rand = random(s.seed + '/layout/' + act + (attempt ? '/' + attempt : ''));
  const pick = (list) => list[rand(list.length)];
  const rooms = [],
    cells = new Map();
  const key = (x, y) => x + ',' + y;
  function add(x, y, w, h, kind = 'empty') {
    const r = { id: rooms.length, x, y, w, h, kind, exits: {}, offsets: {} };
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) cells.set(key(i, j), r);
    rooms.push(r);
    return r;
  }
  function connect(a, b, d, along) {
    const dir = d in a.exits ? d + '2' : d;
    a.exits[dir] = b.id;
    a.offsets[dir] = 'ns'.includes(d) ? (along - a.x) / a.w : (along - a.y) / a.h;
  }
  function link(a, b, d, along) {
    connect(a, b, d, along);
    connect(b, a, reverse[d], along);
  }
  function edges(room, dir, visit) {
    const [dx, dy] = directions[dir];
    for (let i = 0; i < (dx ? room.h : room.w); i++) {
      const x = room.x + (dx > 0 ? room.w : dx < 0 ? -1 : i);
      const y = room.y + (dy > 0 ? room.h : dy < 0 ? -1 : i);
      visit(x, y, (dx ? y : x) + 0.5);
    }
  }
  const shapes = [
    [1, 1],
    [1, 1],
    [1, 1],
    [1, 2],
    [2, 1],
    [2, 2],
  ];
  function extend({ room, dir, x, y, along }, [w, h], spine = false, kind) {
    const [dx, dy] = directions[dir];
    const left = x - (dx < 0 ? w - 1 : dx > 0 || spine ? 0 : rand(w));
    const top = y - (dy < 0 ? h - 1 : dy > 0 || spine ? 0 : rand(h));
    for (let i = left; i < left + w; i++)
      for (let j = top; j < top + h; j++) if (cells.has(key(i, j))) return null;
    const next = add(left, top, w, h, kind);
    link(room, next, dir, along);
    return next;
  }
  // Reserve the north-facing portal before growing branches around the path.
  let tip = add(0, 0, 1, 1, 'entrance');
  const lateral = pick(['w', 'e']);
  const length = 4 + rand(Math.min(s.rooms - 3, 1 + Math.floor(Math.min(24, s.rooms) / 3)));
  const path = Array.from({ length }, () => pick(['n', lateral]));
  for (const dir of [...path, 'n']) {
    const end = tip.id === length;
    const options = [];
    edges(tip, dir, (x, y, along) => {
      if (!cells.has(key(x, y))) options.push({ room: tip, dir, x, y, along });
    });
    if (!options.length) return null;
    const edge = pick(options);
    tip =
      extend(edge, end ? [1, 2] : pick(shapes), true, end ? 'boss' : 'empty') ??
      extend(edge, [1, 1], true, end ? 'boss' : 'empty');
  }
  const boss = tip;
  while (rooms.length < s.rooms + 2) {
    const options = [];
    for (const room of rooms)
      if (room !== boss)
        for (const dir of Object.keys(directions))
          edges(room, dir, (x, y, along) => {
            if (!cells.has(key(x, y))) options.push({ room, dir, x, y, along });
          });
    // A bay touching several rooms occurs several times in the frontier.
    const edge = pick(options);
    extend(edge, pick(shapes)) ?? extend(edge, [1, 1]);
  }
  for (const a of rooms)
    if (a !== boss)
      for (const dir of ['e', 's'])
        edges(a, dir, (x, y, along) => {
          const b = cells.get(key(x, y));
          if (b && b !== boss && !Object.values(a.exits).includes(b.id) && rand(3) === 0)
            link(a, b, dir, along);
        });
  return rooms;
}

export function floor(settings, act) {
  const s = rules(settings, act);
  // Compare a small deterministic sample. Penalize long thin wings and
  // especially the camera's depth axis, where space for the HUD is tight.
  let rooms,
    best = Infinity;
  const samples = s.rooms < 10 ? 1 : 7;
  for (let attempt = 0; attempt < samples || (!rooms && attempt < 100); attempt++) {
    const candidate = layout(s, act, attempt);
    if (!candidate || !validLayout(candidate)) continue;
    const extent = (low, high) => Math.max(...candidate.map(high)) - Math.min(...candidate.map(low));
    const width = extent(
      (r) => r.x,
      (r) => r.x + r.w,
    );
    const depth = extent(
      (r) => r.y,
      (r) => r.y + r.h,
    );
    const diagonal = extent(
      (r) => r.x + r.y,
      (r) => r.x + r.y + r.w + r.h,
    );
    const score = width + depth + diagonal;
    if (score < best) {
      rooms = candidate;
      best = score;
    }
  }
  if (!rooms) throw Error('Could not generate a connected floor.');
  const rand = random(s.seed + '/encounters/' + act);
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const ordinary = rooms.filter((r) => r.id && r.kind !== 'boss');
  // Keep the old shuffle order so existing seeds retain their encounter
  // and feature locations. Extra chests and beds may share encounter rooms.
  const chests = Math.min(s.treasure, emptyCount(s));
  const beds = Math.min(s.rest, emptyCount(s) - chests);
  const bag = shuffle([
    ...repeat(s.combat, 'combat'),
    ...repeat(chests, 'treasure'),
    ...repeat(beds, 'bed'),
    ...repeat(s.shop, 'shop'),
    ...repeat(s.mystery, 'mystery'),
  ]);
  // Advance the legacy stream by the same number of draws, so independent
  // mystery weights don't relocate pickups in existing seeds.
  for (let i = 0; i < Math.max(1, s.mystery); i++) rand(100);
  const events = drawMysteries(s, act);
  for (const r of ordinary) {
    const kind = bag.pop();
    if (kind === 'treasure') r.treasure = true;
    else if (kind === 'bed') r.rest = true;
    else r.kind = kind ?? 'empty';
    if (r.kind === 'mystery') r.event = events.pop();
  }
  for (const r of shuffle([...ordinary]).slice(0, s.hallucinations)) r.hallucination = true;
  for (const r of shuffle([...ordinary]).slice(0, s.silverPiles)) r.silverPile = true;
  for (const [key, count] of [
    ['rest', beds],
    ['treasure', chests],
  ]) {
    if (s[key] > count)
      for (const room of shuffle(ordinary.filter((r) => !r[key])).slice(0, s[key] - count)) room[key] = true;
  }
  return rooms;
}
