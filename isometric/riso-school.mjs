// The school rearranges itself. After the hand-built West Wing, every wing of
// a SCHOOL DRAFT 1 run is laid out from the run's seed: footprints, doors,
// which rooms turn up, what is waiting in them and who is standing around.
// The last act is always the gym, where the dance is.
import { rooms, wings } from './content.mjs';
import { cast } from './riso-cast.mjs';

const feature = (id, name, at, ...options) => ({ id, name, at, options });
const opt = (label, effects, items) => ({ label, effects, ...(items ? { requirement: { items } } : {}) });

export const extraRooms = {
  homeec: { name: 'Home Ec Kitchen', entrance: ['safe', 'fight'], shape: 'wide', features: [
    feature('cashbox', 'Bake sale cash box', [1, 1], opt('Count the cash box', { supplies: 2 })),
    feature('mitts', 'Oven-mitt drawer', [3, 1], opt('Take the burn kit', { item: 'aid', amount: 1 })) ] },
  av: { name: 'AV Room', entrance: 'mystery', shape: 'small',
    mystery: [opt('Rewind the hallway tape', { adjacent: true }), opt('Strip the cart for a fuse', { item: 'fuse', amount: 1 }), opt('Pocket the spare batteries', { supplies: 2 })],
    features: [feature('battery', 'Camcorder batteries', [1, 1], opt('Collect the batteries', { scout: 1, scoutingReward: true }))] },
  office: { name: 'Attendance Office', entrance: 'safe', shape: 'small', features: [
    feature('file', 'Tardy files', [1, 1], opt('Look for the staff key', { item: 'staff', amount: 1 })),
    feature('slips', 'Excuse-slip pad', [3, 1], opt('Forge yourself a hall pass', { supplies: 2 })) ] },
  greenhouse: { name: 'Greenhouse', entrance: ['safe', 'fight'], shape: 'outdoor', features: [
    feature('shed', 'Potting bench', [1, 1], opt('Take a trowel’s worth of scrap', { item: 'scrap', amount: 1 })),
    feature('aloe', 'Very large aloe', [3, 1], opt('Break off a leaf', { heal: 4 })) ] },
  lockers: { name: 'Locker Room', entrance: 'fight', shape: 'wide', features: [
    feature('locker', 'Jammed locker', [3, 3], opt('Open the locker', { supplies: 3 }, ['brass', 'lockpick'])),
    feature('towels', 'Towel bin', [1, 1], opt('Dig to the bottom', { item: 'brass', amount: 1 })) ] },
  boiler: { name: 'Boiler Room', entrance: 'elite', shape: 'small', features: [
    feature('box', 'Breaker box', [3, 1], opt('Pull a spare fuse', { item: 'fuse', amount: 1 })) ] },
  drama: { name: 'Costume Loft', entrance: 'mystery', shape: 'wide',
    mystery: [opt('Go through the coat pockets', { supplies: 3 }), opt('Borrow a stage key', { item: 'brass', amount: 1 })],
    features: [feature('trunk', 'Prop trunk', [1, 3], opt('Open the trunk', { supplies: 4 }, ['staff', 'lockpick']))] },
  detention: { name: 'Detention Hall', entrance: 'fight', shape: 'wide', features: [
    feature('drawer', 'Confiscation drawer', [1, 1], opt('Reclaim somebody’s things', { supplies: 2 })) ] },
  lounge: { name: 'Teachers’ Lounge', entrance: 'healing', shape: 'small', features: [
    feature('fridge', 'Labelled fridge', [3, 1], opt('Eat a lunch marked DO NOT', { heal: 5 })) ] },
  darkroom: { name: 'Darkroom', entrance: ['safe', 'fight'], shape: 'small', features: [
    feature('fixer', 'Bottle of fixer', [3, 1], opt('Pocket the bottle', { supplies: 2 })) ] },
  chem: { name: 'Chemical Stores', entrance: ['safe', 'fight'], shape: 'small', features: [
    feature('goggles', 'Box of goggles', [1, 3], opt('Take a pair that fits', { supplies: 2 })) ] },
  fame: { name: 'Hall of Fame', entrance: 'fight', shape: 'wide', features: [
    feature('plaque', 'Loose plaque', [3, 3], opt('Prise it off for the brass', { supplies: 3 })) ] },
  coat: { name: 'Coat Check', entrance: 'healing', shape: 'small', features: [] },
  dance: { name: 'The Big Dance', entrance: 'safe', shape: 'large', features: [] },
  // The last wing: through the wings and out onto the floor of the auditorium.
  wings: { name: 'The Wings', entrance: 'elite', shape: 'small', features: [] },
  house: { name: 'The Auditorium', entrance: 'safe', shape: 'large', features: [] },
};
// Built-in furniture, wall colours and stand-in set dressing for the new rooms.
export const looks = { homeec: 'science', av: 'security', office: 'council', greenhouse: 'courtyard', lockers: 'gym', boiler: 'utility',
  drama: 'music', detention: 'math', lounge: 'nurse', coat: 'utility', dance: 'gym', darkroom: 'security', chem: 'utility', fame: 'gym', wings: 'bare', house: 'gym' };
export const extraFinishes = {
  homeec: [0xf9e3b5, 0xe77e3b], av: [0xe4be8b, 0x341839], office: [0xf3dcab, 0x56255a], greenhouse: [0x67a57a, 0x0f9088],
  lockers: [0xe9c98f, 0x3f7460], boiler: [0x91695a, 0x341839], drama: [0xf3dcab, 0xe64166], detention: [0xe4be8b, 0x3f7460],
  lounge: [0xf9e3b5, 0x56255a], coat: [0xe4be8b, 0x56255a], dance: [0xe9c98f, 0x56255a],
  darkroom: [0x91695a, 0xe64166], chem: [0xe4be8b, 0x0f9088], fame: [0xf3dcab, 0x341839],
  wings: [0x91695a, 0x341839], house: [0xe9c98f, 0x341839],
};
export const extraDecor = {
  homeec: [['class-0', 0.5, 0.12, 2.2], ['corrupt-5', 0.2, 0.8, 1.3]],
  av: [['class-1', 0.3, 0.22, 2], ['corrupt-1', 0.82, 0.8, 1.1]],
  office: [['class-2', 0.5, 0.12, 2.3], ['school-5', 0.2, 0.8, 1]],
  greenhouse: [['class-3', 0.5, 0.14, 2.2], ['corrupt-2', 0.2, 0.78, 1.6], ['class-3', 0.85, 0.75, 1.6]],
  lockers: [['class-4', 0.3, 0.72, 1.3], ['school-0', 0.5, 0.1, 2.3], ['corrupt-0', 0.84, 0.74, 1.4]],
  boiler: [['class-5', 0.5, 0.2, 2.8], ['corrupt-7', 0.2, 0.82, 1.6]],
  drama: [['class-6', 0.3, 0.16, 2.3], ['corrupt-4', 0.84, 0.78, 1.8]],
  detention: [['class-8', 0.82, 0.2, 2.6], ['school-4', 0.3, 0.72, 1.3], ['corrupt-3', 0.2, 0.2, 1.2]],
  lounge: [['class-7', 0.34, 0.2, 1.9], ['corrupt-5', 0.8, 0.8, 1.2]],
  coat: [['prom-3', 0.5, 0.2, 2.2]],
  dance: [['prom-0', 0.5, 0.1, 2.6], ['prom-5', 0.84, 0.16, 2.6], ['prom-2', 0.14, 0.2, 3], ['prom-1', 0.12, 0.78, 1.8], ['prom-7', 0.88, 0.8, 2.4],
    ['prom-6', 0.5, 0.86, 2], ['corrupt-4', 0.5, 0.48, 2.4]],
};
export const eventLines = {
  av: 'Every monitor is showing the hallway outside. On every monitor you have already walked past.',
  drama: 'A rack of rental tuxedos. One is still warm. All of them are your size.',
  lounge: 'A coffee maker gurgles. A mug on the counter says WORLD’S OKAYEST SENIOR. It is full, and it is how you take it.',
  wings: 'Ropes, sandbags, and a prop table with one of everything you have picked up tonight laid out on it, labelled. Through the gap in the curtain somebody is tuning up.',
  coat: 'The coat check attendant is a coat. It hands you a jacket, your jacket, with a ticket stub in the pocket dated 1996.',
};

let installed = false;
export function install() {
  if (installed) return;
  installed = true;
  Object.assign(rooms, extraRooms);
}

const hash = (s) => {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
};
export function rng(seed) {
  let a = hash(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, r) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Fill a grid with one- and two-cell-wide rooms, left to right, top to bottom.
function tile(cols, rows, r) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const rects = [];
  for (let z = 0; z < rows; z++)
    for (let x = 0; x < cols; x++) {
      if (grid[z][x] >= 0) continue;
      const fits = (w, d) => {
        if (x + w > cols || z + d > rows) return false;
        for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) if (grid[z + dz][x + dx] >= 0) return false;
        return true;
      };
      const sizes = [[1, 1, 5], [2, 1, 3], [1, 2, 3], [2, 2, 1.4]].filter(([w, d]) => fits(w, d));
      let pick = r() * sizes.reduce((n, s) => n + s[2], 0);
      const [w, d] = sizes.find((s) => (pick -= s[2]) <= 0) ?? sizes[0];
      for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) grid[z + dz][x + dx] = rects.length;
      rects.push([x, z, w, d]);
    }
  return rects;
}
// a sits left of or above b. Doors go in the middle of the shared wall.
function touching(a, b) {
  const [ax, az, aw, ad] = a, [bx, bz, bw, bd] = b;
  if (ax + aw === bx) {
    const lo = Math.max(az, bz), hi = Math.min(az + ad, bz + bd);
    if (hi - lo >= 1) return { wall: 'e', mid: (lo + hi) / 2 };
  }
  if (az + ad === bz) {
    const lo = Math.max(ax, bx), hi = Math.min(ax + aw, bx + bw);
    if (hi - lo >= 1) return { wall: 's', mid: (lo + hi) / 2 };
  }
  return null;
}
const pairs = { e: [['e', 'w'], ['es', 'wn']], s: [['s', 'n'], ['se', 'nw'], ['sw', 'ne']] };
function connected(count, edges, skip = -1) {
  const start = [...Array(count).keys()].find((i) => i !== skip);
  const seen = new Set([start]), queue = [start];
  for (const at of queue)
    for (const [a, b] of edges) {
      if (a === skip || b === skip) continue;
      const to = a === at ? b : b === at ? a : -1;
      if (to >= 0 && !seen.has(to)) { seen.add(to); queue.push(to); }
    }
  return seen.size === count - (skip >= 0 ? 1 : 0);
}
function distances(count, edges, from) {
  const dist = Array(count).fill(-1);
  dist[from] = 0;
  const queue = [from];
  for (const at of queue)
    for (const [a, b] of edges) {
      const to = a === at ? b : b === at ? a : -1;
      if (to >= 0 && dist[to] < 0) { dist[to] = dist[at] + 1; queue.push(to); }
    }
  return dist;
}

const wingNames = ['East Annex', 'Field House', 'North Stairs', 'Science Block', 'The Old Wing', 'Portable Classrooms', 'Sub-Basement', 'Arts Corridor', 'Back Forty'];
const startNames = ['Stairwell', 'Breezeway', 'Side Entrance', 'Loading Dock', 'Fire Door', 'Covered Walk'];
const everyRoom = ['hall', 'cafe', 'nurse', 'auditorium', 'shop', 'library', 'security', 'pool', 'math', 'science', 'english', 'art', 'music', 'gym',
  'courtyard', 'council', 'utility', 'homeec', 'av', 'office', 'greenhouse', 'lockers', 'boiler', 'drama', 'detention', 'lounge', 'darkroom', 'chem', 'fame'];
const spec = (id) => rooms[id] ?? extraRooms[id];
const fixed = (id) => (typeof spec(id).entrance === 'string' ? spec(id).entrance : null);

function wing(seed, act, index) {
  for (let n = 0; n < 50; n++) {
    const made = build(seed, act, index, rng(seed + '/wing/' + act + '/' + n));
    if (made) return made;
  }
  throw Error('The school refused to rearrange.');
}
function build(seed, act, index, r) {
  let rects, edges, start, boss;
  for (let attempt = 0; attempt < 60; attempt++) {
    const [cols, rows] = [[5, 4], [4, 5], [5, 5], [6, 4], [4, 4]][Math.floor(r() * 5)];
    rects = tile(cols, rows, r);
    const target = Math.min(rects.length, 10 + Math.min(3, act) + Math.floor(r() * 2));
    const link = () => {
      const out = [];
      for (let a = 0; a < rects.length; a++)
        for (let b = 0; b < rects.length; b++) {
          const t = a !== b && touching(rects[a], rects[b]);
          if (t) out.push([a, b, t]);
        }
      return out;
    };
    // Knock rooms off the outline until the wing is the size we want.
    for (let guard = 0; rects.length > target && guard < 80; guard++) {
      const i = Math.floor(r() * rects.length);
      const rest = rects.filter((_, k) => k !== i);
      const keep = rects;
      rects = rest;
      if (!connected(rects.length, link())) rects = keep;
    }
    edges = link();
    if (rects.length < 8 || !connected(rects.length, edges)) continue;
    const small = rects.map((q, i) => i).filter((i) => rects[i][2] * rects[i][3] <= 2);
    start = small[Math.floor(r() * small.length)] ?? 0;
    const dist = distances(rects.length, edges, start);
    boss = rects.map((q, i) => i).filter((i) => i !== start && connected(rects.length, edges, i))
      .sort((a, b) => dist[b] - dist[a] || rects[a][2] * rects[a][3] - rects[b][2] * rects[b][3])[0];
    if (boss != null && dist[boss] >= 3) break;
  }
  // Doors: a spanning tree through everything but the boss room, a few
  // extra loops, and one door into the boss room from its far neighbour.
  const inner = edges.filter(([a, b]) => a !== boss && b !== boss);
  const reach = new Set([start]), doors = [];
  for (let guard = 0; reach.size < rects.length - 1 && guard < 400; guard++) {
    const open = inner.filter(([a, b]) => reach.has(a) !== reach.has(b));
    if (!open.length) break;
    const e = open[Math.floor(r() * open.length)];
    reach.add(e[0]).add(e[1]);
    doors.push(e);
  }
  const loops = [];
  for (const e of inner) if (!doors.includes(e) && r() < 0.3) loops.push(e);
  const tree = distances(rects.length, doors, start);
  const gate = edges.filter(([a, b]) => a === boss || b === boss).sort((p, q) => tree[q[0] === boss ? q[1] : q[0]] - tree[p[0] === boss ? p[1] : p[0]])[0];
  const exits = rects.map(() => ({}));
  const cut = (e, extra = {}) => {
    const [a, b, t] = e;
    const pair = pairs[t.wall].find(([ka, kb]) => !exits[a][ka] && !exits[b][kb]);
    if (!pair) return false;
    const frac = (q) => (t.wall === 'e' ? (t.mid - q[1]) / q[3] : (t.mid - q[0]) / q[2]);
    exits[a][pair[0]] = { to: b, offset: frac(rects[a]), ...extra };
    exits[b][pair[1]] = { to: a, offset: frac(rects[b]), ...extra };
    return true;
  };
  if (boss == null || !gate || ![...doors, gate].every((e) => cut(e))) return null;

  // Which rooms these are. Big footprints go to the big rooms.
  const count = rects.length - 2;
  const pool = shuffle(everyRoom, rng(seed + '/rooms'));
  const want = [];
  // One infirmary, one big set-piece room and at most two oddities a wing.
  const limit = { healing: 1, elite: 1, mystery: 2 }, have = {};
  const take = (id) => {
    if (!id || want.includes(id) || want.length >= count) return;
    const k = fixed(id);
    if (limit[k] && (have[k] || 0) >= limit[k]) return;
    have[k] = (have[k] || 0) + 1;
    want.push(id);
  };
  take(['nurse', 'lounge'][(act + hash(seed)) % 2]);
  take(['auditorium', 'gym', 'boiler'][(act + hash(seed)) % 3]);
  for (let i = 0; i < pool.length && want.length < count; i++) take(pool[(i + (act - 1) * 8) % pool.length]);
  const bySize = rects.map((q, i) => i).filter((i) => i !== start && i !== boss).sort((a, b) => rects[b][2] * rects[b][3] - rects[a][2] * rects[a][3] || r() - 0.5);
  const big = (id) => ({ large: 2, wide: 1, outdoor: 1, cross: 1, small: 0 })[spec(id).shape];
  const ids = [...want].sort((a, b) => big(b) - big(a));
  const name = rects.map(() => '');
  name[start] = 'lobby';
  name[boss] = 'bell';
  bySize.forEach((i, k) => { name[i] = ids[k]; });
  // One back way in, if the stage or the pool turned up next to something.
  const back = { auditorium: 'backstage', pool: 'drain' };
  let shortcut = '';
  for (const e of loops) {
    const key = back[name[e[0]]] ?? back[name[e[1]]];
    if (key && !shortcut) { if (cut(e, { shortcut: key })) shortcut = key; } else cut(e);
  }

  // What is waiting inside. Rooms with a fixed purpose keep it; the rest are
  // dealt fights until about two in five rooms have one.
  const all = distances(rects.length, [...doors, gate, ...loops], start);
  const flexible = shuffle(bySize.filter((i) => !fixed(name[i]) || ['safe', 'fight'].includes(fixed(name[i]))), r);
  const fights = Math.round(count * 0.48) - 1;
  const kind = rects.map(() => null);
  let dealt = 0, near = 0;
  for (const i of flexible.sort((a, b) => all[b] - all[a])) {
    const soft = all[i] === 1 && near >= 1;
    if (dealt < fights && !soft) { kind[i] = 'fight'; dealt++; if (all[i] === 1) near++; } else kind[i] = 'safe';
  }
  if (act >= 2) {
    const second = flexible.find((i) => kind[i] === 'fight' && rects[i][2] * rects[i][3] >= 2);
    if (second != null) kind[second] = 'elite';
  }
  const plan = {};
  rects.forEach((rect, i) => {
    const id = name[i];
    const site = { rect, exits: Object.fromEntries(Object.entries(exits[i]).map(([dir, d]) => [dir, { ...d, to: name[d.to] }])) };
    if (kind[i]) site.kind = kind[i];
    if (id === 'lobby') site.name = startNames[(index + hash(seed)) % startNames.length];
    const own = spec(id).features;
    if (back[id] && shortcut !== back[id]) site.features = own.filter((f) => !f.options.some((o) => o.effects.shortcut));
    plan[id] = site;
  });
  return { name: wingNames[(hash(seed) + index * 3) % wingNames.length], plan, generated: true };
}

const prom = {
  name: 'The Gymnasium',
  finale: true,
  plan: {
    lobby: { name: 'Gym Doors', rect: [0, 1, 1, 1], exits: { e: { to: 'coat', offset: 0.5 } } },
    coat: { rect: [1, 1, 1, 1], exits: { w: { to: 'lobby', offset: 0.5 }, e: { to: 'dance', offset: 0.5 } } },
    dance: { rect: [2, 0, 2, 2], exits: { w: { to: 'coat', offset: 0.75 }, e: { to: 'bell', offset: 0.5 } } },
    bell: { name: 'Under the Mirror Ball', rect: [4, 0, 1, 2], exits: { w: { to: 'dance', offset: 0.5 } } },
  },
};

// After the gym, the last wing: the stage door, the wings, the auditorium
// floor with the stage at the far end, and the stage itself.
const encore = {
  name: 'The Auditorium',
  encore: true,
  plan: {
    lobby: { name: 'Stage Door', rect: [0, 3, 1, 1], exits: { e: { to: 'wings', offset: 0.5 } } },
    wings: { rect: [1, 3, 1, 1], kind: 'elite', exits: { w: { to: 'lobby', offset: 0.5 }, e: { to: 'house', offset: 5 / 6 } } },
    house: { rect: [2, 1, 3, 3], kind: 'safe', exits: { w: { to: 'wings', offset: 5 / 6 }, n: { to: 'bell', offset: 0.5 } } },
    bell: { name: 'Centre Stage', rect: [3, 0, 1, 1], exits: { s: { to: 'house', offset: 0.5 } } },
  },
};

// Six acts: the West Wing as built, three wings the school made up tonight,
// the gym, and the auditorium. Keys follow the rules' wing order, starting from "west".
const built = new Map();
export function layouts(seed) {
  install();
  if (!built.has(seed)) {
    built.set(seed, {
      west: wings.west,
      east: wing(seed, 1, 0),
      field: wing(seed, 2, 1),
      annex: wing(seed, 3, 2),
      prom,
      encore,
    });
  }
  return built.get(seed);
}
export const newSeed = () => 'night-' + Math.random().toString(36).slice(2, 8);

// Who is standing where. Everyone turns up in two wings a night; the first
// night's West Wing is the one the residents call home.
let guests = () => [];
let nights = () => 0;
export const setGuests = (fn) => { guests = fn; };
export const setNights = (fn) => { nights = fn; };
// Later nights keep two rooms for people who remember you: { echo, thorn } are cast ids or null.
let returns = () => null;
export const setReturns = (fn) => { returns = fn; };
// Who goes on stage with you at the end: a cast id or null.
let lead = () => null;
export const setLead = (fn) => { lead = fn; };
const spots = [[0.72, 0.32], [0.3, 0.42], [0.7, 0.62], [0.28, 0.66]];
const early = ['dru', 'cal'];
const placed = new Map();
export function residents(game, loops = nights()) {
  const { seed } = game.s, act = game.run.act, layout = game.w.layout;
  const back = loops ? returns() : null;
  const key = [seed, act, layout, loops ? 1 : 0, back?.echo ?? '', back?.thorn ?? ''].join('/');
  if (game.layouts[layout]?.finale) {
    const here = {};
    guests().slice(0, 6).forEach((id, i) => {
      here[id] = { room: 'dance', at: [[0.3, 0.3], [0.68, 0.34], [0.26, 0.62], [0.74, 0.66], [0.46, 0.22], [0.52, 0.72]][i] };
    });
    return here;
  }
  if (game.layouts[layout]?.encore) {
    // Everybody who likes you is on the auditorium floor; whoever you are closest to waits by the stage.
    const here = {}, floor = [[0.24, 0.4], [0.8, 0.44], [0.22, 0.88], [0.84, 0.7], [0.4, 0.92], [0.68, 0.92], [0.4, 0.26], [0.72, 0.3]];
    const with_ = lead();
    if (with_ && cast[with_]) here[with_] = { room: 'house', at: [0.5, 0.36], special: 'lead' };
    guests().filter((id) => id !== with_).slice(0, floor.length).forEach((id, i) => { here[id] = { room: 'house', at: floor[i] }; });
    return here;
  }
  if (placed.has(key)) return placed.get(key);
  const plan = game.plan, here = {}, taken = new Set(['bell']);
  const free = shuffle(Object.keys(plan).filter((id) => id !== 'bell' && id !== 'lobby'), rng(key + '/free'));
  // The three seniors wander, so they never keep a resident out of a room.
  const seat = (id) => {
    const who = cast[id], mine = who.romance ? taken : new Set(['bell']);
    let room = plan[who.room] && !mine.has(who.room) ? who.room : free.find((q) => !taken.has(q));
    if (!room) return;
    if (who.romance) taken.add(room);
    here[id] = { room, at: room === who.room ? who.at : spots[hash(id + key) % spots.length] };
  };
  const dates = shuffle(Object.keys(cast).filter((id) => cast[id].romance && !early.includes(id)), rng(seed + '/cast'));
  const trio = Object.keys(cast).filter((id) => !cast[id].romance);
  if (act === 0 && !loops) {
    for (const id of Object.keys(cast)) if (plan[cast[id].room]) seat(id);
  } else {
    // Whoever lives by the front doors is there at the start of every night.
    if (act === 0) early.forEach(seat);
    dates.forEach((id, i) => {
      const first = i % 4, again = (first + 1 + (Math.floor(i / 4) % 3)) % 4;
      if (act === first || act === again) seat(id);
    });
    early.forEach((id, i) => { if (act === 2 + (i + hash(seed)) % 2) seat(id); });
    if (act === 0) trio.forEach(seat);
    else seat(trio[(act + hash(seed)) % trio.length]);
    // The art room and the greenhouse belong to nobody now. On alternate
    // wings one of them holds somebody with something to say to you.
    const guest = (id, home, special) => {
      if (!id || !cast[id]) return;
      delete here[id];
      const room = plan[home] && !taken.has(home) ? home : free.find((q) => !taken.has(q));
      if (!room) return;
      taken.add(room);
      here[id] = { room, at: [0.7, 0.36], special };
    };
    if (act % 2 === 0) guest(back?.echo, 'art', 'echo');
    else guest(back?.thorn, 'greenhouse', 'thorn');
  }
  placed.set(key, here);
  return here;
}
