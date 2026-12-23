export const mundane = ['Rope', 'Pick', 'Hammer', 'Fire', 'Heal', 'Boot', 'Sneak', 'Ear', 'Eye', 'Mask'];
export const arcane = ['Demonic', 'Angelic', 'Divination', 'Illusion', 'Enchantment'];
export const directions = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const reverse = { n: 's', w: 'e', s: 'n', e: 'w' };
const repeat = (n, value) => Array(n).fill(value);

export const defaults = {
  seed: 'first-bell',
  hp: 48,
  sanity: 4,
  luck: 6,
  freeze: 0,
  rooms: 15,
  combat: 5,
  mystery: 3,
  treasure: 1,
  rest: 2,
  shop: 1,
  crates: 3,
  campfirePercent: 50,
  threshold: 8,
  reduction: 1,
  damage: 4,
  bossDamage: 8,
  acts: [{}, { damage: 6, bossDamage: 10 }, { damage: 8, bossDamage: 12 }],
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
  treasure: ['Treasure', 0, 60],
  rest: ['Rest', 0, 60],
  shop: ['Shop', 0, 60],
  crates: ['Supply crates', 0, 60],
  campfirePercent: ['Campfires (%)', 0, 100],
  threshold: ['Boss threshold', 0, 100],
  reduction: ['Drop per room', 0, 10],
  damage: ['Fight damage', 0, 999],
  bossDamage: ['Boss damage', 0, 999],
};
export const rules = (s, i) => ({ ...s, ...s.acts[i] });
export const emptyCount = (s) => s.rooms - s.combat - s.mystery - s.treasure - s.rest - s.shop;
function validate(s, fields, prefix = '') {
  for (const [k, [name, min, max]] of Object.entries(fields)) {
    if (!Number.isInteger(s[k]) || s[k] < min || s[k] > max)
      throw Error(prefix + name + ' must be a whole number from ' + min + ' to ' + max + '.');
  }
}
export function configure(input = {}) {
  const s = structuredClone({ ...defaults, ...input });
  if (typeof s.seed !== 'string' || !s.seed.trim() || s.seed.length > 80)
    throw Error('Enter a seed of 1–80 characters.');
  validate(s, globalFields);
  validate(s, actFields);
  if (!Array.isArray(s.acts) || s.acts.length !== 3) throw Error('Expected three acts.');
  for (let i = 0; i < 3; i++) {
    const p = 'Act ' + (i + 1) + ' · ';
    if (!s.acts[i] || Object.keys(s.acts[i]).some((k) => !Object.hasOwn(actFields, k)))
      throw Error(p + 'Invalid override.');
    const a = rules(s, i);
    validate(a, actFields, p);
    if (emptyCount(a) < 0) throw Error(p + 'Too many encounters for the room count.');
    if (a.crates > a.rooms) throw Error(p + 'Only one crate fits in each room.');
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
export function floor(settings, act) {
  const s = rules(settings, act);
  const rand = random(s.seed + '/layout/' + act);
  const pick = (list) => list[rand(list.length)];
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const rooms = [],
    cells = new Map();
  const key = (x, y) => x + ',' + y;
  function link(a, b, dir) {
    a.exits[dir] = b.id;
    b.exits[reverse[dir]] = a.id;
  }
  function add(x, y, parent, dir) {
    const room = { id: rooms.length, x, y, exits: {}, kind: 'empty' };
    cells.set(key(x, y), room);
    rooms.push(room);
    if (parent) link(parent, room, dir);
    return room;
  }
  function extend(parent, dir) {
    const [dx, dy] = directions[dir];
    return add(parent.x + dx, parent.y + dy, parent, dir);
  }
  // A monotone path makes the Manhattan lower bound hold even after adding loops.
  let tip = add(0, 0);
  tip.kind = 'entrance';
  const lateral = pick(['w', 'e']);
  const length = 4 + rand(Math.min(s.rooms - 3, 1 + Math.floor(s.rooms / 3)));
  for (let i = 0; i < length; i++) tip = extend(tip, pick(['n', lateral]));
  const boss = extend(tip, 'n');
  boss.kind = 'boss';
  while (rooms.length < s.rooms + 2) {
    const frontier = [];
    for (const room of rooms)
      if (room !== boss) {
        for (const [d, [dx, dy]] of Object.entries(directions)) {
          if (!cells.has(key(room.x + dx, room.y + dy))) frontier.push([room, d]);
        }
      }
    extend(...pick(frontier));
  }
  for (const a of rooms)
    for (const d of ['s', 'e']) {
      const [dx, dy] = directions[d],
        b = cells.get(key(a.x + dx, a.y + dy));
      if (b && a !== boss && b !== boss && a.exits[d] == null && rand(3) === 0) link(a, b, d);
    }
  if (distances(rooms)[boss.id] < 5) throw Error('Boss path too short.');
  const ordinary = rooms.filter((r) => r.id && r !== boss);
  const bag = shuffle(['combat', 'treasure', 'rest', 'shop', 'mystery'].flatMap((k) => repeat(s[k], k)));
  const camps = Math.floor((s.mystery * s.campfirePercent) / 100 + rand(100) / 100);
  const events = shuffle([...repeat(camps, 'campfire'), ...repeat(s.mystery - camps, 'forge')]);
  for (const r of ordinary) {
    r.kind = bag.pop() ?? 'empty';
    if (r.kind === 'mystery') r.event = events.pop();
  }
  for (const r of shuffle(ordinary).slice(0, s.crates)) {
    r.crate = {
      faces: [pick(mundane), pick(mundane)],
      rewards: Array.from({ length: 2 }, () => pick(['Reagent', 'Greenery', 'Indulgence'])),
    };
  }
  return rooms;
}
