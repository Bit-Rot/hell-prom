import { wings } from './content.mjs';

// Only the two fixed maps carry room knowledge across runs. Keep scouted
// rooms distinct from cleared ones, which are available for return travel.
const roomLists = ['visited', 'cleared', 'scouted'];

export function restoreExploration(map, previous) {
  if (!previous) return;
  for (const key of roomLists) {
    for (const id of previous[key] ?? []) {
      if (Object.hasOwn(map.plan, id) && !map.w[key].includes(id)) map.w[key].push(id);
    }
  }
}

export function syncExploration(map, hub) {
  const area = map.visit ? 'upsideDown' : map.layouts[map.w.layout].hub ? 'lobby' : null;
  if (!area) return;
  const explored = hub.explored ??= {};
  restoreExploration(map, explored[area]);
  explored[area] = Object.fromEntries(roomLists.map(key => [key, [...map.w[key]]]));
}

// In the isometric view east is down-right. Rotate the floor plan so the
// corridor runs along Z, with detention at the near end of the stairs.
function fixed(name, rect, decor, template = 'hall') {
  return { name, rect, decor, template, exits: {}, kind: 'safe', features: [], fixed: true };
}

export function lobbyLayout(open) {
  const plan = {
    lobby: fixed('Detention Hall', [0, 0, 1, 1], 'lobby', 'lobby'),
    stairs: fixed('Stairwell', [1, 0, 1, 1], 'stairs'),
    corridor: fixed('Hallway', [2, 0, 0.65, 8], 'corridor'),
    rehearsal: fixed('Music Room', [0, 1, 2, 2], 'rehearsal', 'music'),
    av: fixed('A/V Room', [1, 7, 1, 1], 'av', 'security'),
  };
  plan.lobby.exits.e = { to: 'stairs', offset: 0.5 };
  plan.stairs.exits.w = { to: 'lobby', offset: 0.5 };
  function connect(id, side, locked = false) {
    const [, z, , depth] = plan[id].rect;
    const offset = (z + depth / 2) / 8;
    plan.corridor.exits[side + z] = { to: id, offset, locked };
    plan[id].exits[side === 'w' ? 'e' : 'w'] = { to: 'corridor', offset: 0.5, locked };
  }
  connect('stairs', 'w', !open);
  connect('rehearsal', 'w');
  connect('av', 'w');
  for (let z = 3; z < 7; z++) {
    for (const side of ['w', 'e']) {
      const id = 'class-' + side + z;
      plan[id] = fixed('Classroom', [side === 'w' ? 1 : 2.65, z, 1, 1], 'classroom', 'math');
      connect(id, side, true);
    }
  }
  return { west: { name: 'Lobby', plan, hub: true, localDoors: true } };
}

// Freeze the variable entrances at the kinds rolled by the original three
// tapes. Scouting kits and other loose finds still use the expedition seed.
const kinds = {
  west: { math: 'fight', english: 'fight', science: 'mystery' },
  field: { science: 'safe', art: 'fight', math: 'safe' },
  east: { science: 'safe', art: 'fight', english: 'safe' },
};

export function floorLayout(layout) {
  const wing = wings[layout];
  const landing = layout !== 'east';
  return { [layout]: { name: wing.name, landing, localDoors: true, arrange(random) {
    // Shuffle identities, leaving the physical sockets and their reciprocal
    // edges intact. Keep the approach to the boss and the shortcut pair.
    const slots = new Map(), occupants = {};
    for (const [id, site] of Object.entries(wing.plan)) {
      occupants[id] = id;
      if (['lobby', 'bell'].includes(id) || Object.values(site.exits).some(d => d.to === 'bell' || d.shortcut)) continue;
      const size = site.rect.slice(2).join('x');
      if (!slots.has(size)) slots.set(size, []);
      slots.get(size).push(id);
    }
    for (const ids of slots.values()) {
      for (let i = ids.length - 1; i > 0; i--) {
        const a = ids[i], b = ids[Math.floor(random(a) * (i + 1))];
        [occupants[a], occupants[b]] = [occupants[b], occupants[a]];
      }
    }
    const plan = {};
    for (const [slot, site] of Object.entries(wing.plan)) {
      const id = occupants[slot];
      const exits = Object.fromEntries(Object.entries(site.exits).map(([dir, d]) => [dir, { ...d, to: occupants[d.to] }]));
      plan[id] = { ...site, exits, kind: kinds[layout][id] };
    }
    Object.assign(plan.lobby, { name: 'Lower Landing', decor: 'entry', wing: layout });
    if (landing) {
      const [x, z, width] = plan.bell.rect;
      const right = layout === 'west';
      plan.landing = fixed('Vending Alcove', [right ? x + width : x - 1, z, 1, 1], 'landing');
      plan.bell.exits[right ? 'e' : 'w'] = { to: 'landing', offset: right ? 0.25 : 0.5 };
      plan.landing.exits[right ? 'w' : 'e'] = { to: 'bell', offset: 0.5 };
    }
    return plan;
  } } };
}
