const reward = (label, effects, requirement, turns) => ({label, effects, requirement, turns});
const object = (id, name, at, ...options) => ({id, name, at, options});
const supplies = amount => ({supplies: amount});
const take = (item, amount = 1) => ({item, amount});
const resource = (...items) => ({items});
const check = (character, trait) => ({character, trait});
const drawer = object('drawer', 'Desk drawer', [1, 1], reward('Search the drawer', supplies(1)));
const locker = object('locker', 'Hall locker', [3, 3], reward('Open the locker', supplies(3), resource('brass', 'lockpick')));
const battery = object('battery', 'Flashlight batteries', [1, 3], reward('Collect the batteries', {scout: 1, scoutingReward: true}));

export const emergencyCabinet = object('emergency', 'Emergency cabinet', [3, 3],
  reward('Open the cabinet', supplies(2), resource('staff', 'lockpick')));

// A purchased tool opens one of several competing caches during the expedition.
function reserve(id) {
  if (['hall', 'cafe', 'gym'].includes(id)) return object('fund', 'Fundraiser safe', [1, 3],
    reward('Break the fundraiser seal', supplies(7), resource('seal')));
  if (['nurse', 'library', 'council'].includes(id)) return object('reserve', 'Staff reserve', [3, 1],
    reward('Claim a traversal relic', {relic: true}, resource('pass')));
  if (['shop', 'auditorium', 'pool'].includes(id)) return object('rift', 'Torn prom banner', [1, 3],
    reward('Mend the rift', {supplies: 4, heal: 8}, resource('spool')));
}

export const rooms = {
  lobby: {name: 'Main Lobby', entrance: 'safe', shape: 'wide', features: []},
  hall: {name: 'Hallway', entrance: 'safe', shape: 'cross', features: [
    object('lost', 'Lost property', [1, 1], reward('Check the box', take('brass'))),
  ]},
  cafe: {name: 'Cafeteria', entrance: 'fight', shape: 'large', features: [
    object('pump', 'Water pump', [3, 1], reward('Power the pump', supplies(4), resource('fuse'))),
    object('cupboard', 'Supply cupboard', [1, 3], reward('Open the cupboard', supplies(2))),
  ]},
  nurse: {name: 'Nurse’s Office', entrance: 'healing', shape: 'small', features: [
    object('medicine', 'Medical cabinet', [3, 1], reward('Take a first-aid kit', take('aid')),
      reward('Treat the party', {heal: 8})),
  ]},
  auditorium: {name: 'Auditorium', entrance: 'elite', shape: 'large', features: [
    object('case', 'Equipment case', [1, 1], reward('Open the case', supplies(5), resource('staff', 'lockpick'))),
    object('backstage', 'Backstage entrance', [3, 1], reward('Unbolt backstage passage', {shortcut: true}, resource('scrap', 'toolkit'))),
  ]},
  shop: {name: 'Woodshop', entrance: 'safe', shape: 'wide', features: [
    object('bench', 'Work bench', [1, 1], reward('Salvage scrap', take('scrap', 2))),
    object('tools', 'Broken tool chest', [3, 1], reward('Repair the hinge', take('toolkit'), resource('scrap', 'toolkit'))),
  ]},
  library: {name: 'Library', entrance: 'mystery', shape: 'large', mystery: [
    reward('Read the evacuation manual', supplies(2)), reward('Pocket the staff key', take('staff')),
    reward('Decode the hidden map', {adjacent: true}, check('felix', 'analytical')),
  ], features: [
    object('research', 'Reference shelves', [1, 1], reward('Read the floor plans', {adjacent: true}, null, 1)),
    object('hidden', 'Hidden locker', [1, 3], reward('Open the locker', supplies(4), resource('brass', 'lockpick'))),
  ]},
  security: {name: 'Security Office', entrance: 'fight', shape: 'small', features: [
    object('cameras', 'Security cameras', [3, 1], reward('Power the cameras', {adjacent: true}, resource('fuse')),
      reward('Patch Felix’s camera feed', {adjacent: true}, check('felix', 'analytical'))),
  ]},
  pool: {name: 'Swimming Pool', entrance: 'mystery', shape: 'large', mystery: [
    reward('Fish out a maintenance fuse', take('fuse')), reward('Search the bleachers', supplies(2)),
  ], features: [
    object('drain', 'Pump controls', [1, 1], reward('Drain the service passage', {shortcut: true}, resource('fuse')),
      reward('Turn the manual valve', {shortcut: true}, check('brock', 'strong'))),
  ]},
  math: {name: 'Math Classroom', entrance: ['safe', 'fight'], shape: 'wide', features: [drawer, locker]},
  science: {name: 'Science Lab', entrance: ['safe', 'mystery'], shape: 'wide', mystery: [
    reward('Take a spare fuse', take('fuse')), reward('Collect sealed materials', supplies(2)),
    reward('Read Candice’s notes', {scout: 2}, check('candice', 'analytical')),
  ], features: [object('fuse', 'Parts tray', [1, 1], reward('Collect a fuse', take('fuse'))), battery]},
  english: {name: 'English Classroom', entrance: ['safe', 'fight'], shape: 'small', features: [
    drawer, object('journal', 'Abandoned journal', [3, 1], reward('Recover the spare key', take('brass')),
      reward('Follow Riley’s lead', supplies(4), check('riley', 'resourceful'))),
  ]},
  art: {name: 'Art Classroom', entrance: ['safe', 'fight'], shape: 'wide', features: [drawer, battery]},
  music: {name: 'Music Room', entrance: 'mystery', shape: 'wide', mystery: [
    reward('Search the instrument cases', supplies(2)), reward('Take the spare batteries', {scout: 1, scoutingReward: true}),
  ], features: [locker]},
  gym: {name: 'Gymnasium', entrance: 'elite', shape: 'large', features: [
    object('bleachers', 'Retractable bleachers', [3, 1], reward('Shift the bleachers', supplies(4), check('max', 'strong')),
      reward('Lift with a tool kit', supplies(4), resource('toolkit'))),
  ]},
  courtyard: {name: 'Garden', entrance: 'safe', shape: 'outdoor', features: [
    object('shed', 'Groundskeeping shed', [1, 1], reward('Take maintenance scrap', take('scrap'))),
  ]},
  council: {name: 'Principal’s Office', entrance: 'safe', shape: 'small', features: [
    object('file', 'Filing cabinet', [1, 1], reward('Look for the staff key', take('staff'))), battery,
  ]},
  utility: {name: 'Custodian’s Closet', entrance: 'safe', shape: 'small', features: [
    object('box', 'Breaker box', [3, 1], reward('Pull a spare fuse', take('fuse'))),
  ]},
  bell: {name: 'Bell Tower', entrance: 'boss', shape: 'small', features: []},
};

export const directions = {
  n: {name: 'North', delta: [0, -1], cell: [2, 0], opposite: 's'},
  e: {name: 'East', delta: [1, 0], cell: [4, 2], opposite: 'w'},
  s: {name: 'South', delta: [0, 1], cell: [2, 4], opposite: 'n'},
  w: {name: 'West', delta: [-1, 0], cell: [0, 2], opposite: 'e'},
};
// A long room can share a wall with two rooms on the other side.
export const extraDoors = {
  ne: {name: 'North-east', cell: [4, 0], opposite: 'sw'},
  sw: {name: 'South-west', cell: [0, 4], opposite: 'ne'},
  nw: {name: 'North-west', cell: [0, 0], opposite: 'se'},
  se: {name: 'South-east', cell: [4, 4], opposite: 'nw'},
};
export const thresholds = {...directions, ...extraDoors};
export const center = [2, 2];
export const interiorSize = 5;

// The perimeter and central crossing stay walkable. Furniture occupies the marked cells.
export const shapes = {
  wide: {blocked: [[3, 3]]},
  small: {blocked: [[3, 3], [1, 3]]},
  large: {blocked: []},
  cross: {blocked: [[1, 3], [3, 3], [3, 1]]},
  outdoor: {blocked: [[3, 3]]},
};

export const layouts = {
  west: {
    name: 'West Wing', floorDoor: ['hall', 'ne', 'auditorium'],
    rows: [
      ['nurse', 'math', 'auditorium', 'bell'],
      ['lobby', 'hall', 'library', 'english'],
      ['shop', 'cafe', 'security', 'science'],
      [null, 'courtyard', 'utility', 'music'],
    ],
    walls: ['bell/english', 'library/security', 'shop/cafe', 'science/music'],
    shortcuts: {'auditorium/library': 'backstage'},
    partitions: [[0, 156, 330, 630, 780], [0, 142, 456, 616, 780],
      [0, 182, 428, 574, 780], [0, 182, 400, 558, 780]], heights: [210, 126, 185, 155],
  },
  east: {
    name: 'East Annex', floorDoor: ['hall', 'nw', 'auditorium'],
    rows: [
      ['bell', 'auditorium', 'music', 'council'],
      ['library', 'science', 'hall', 'nurse'],
      ['art', 'cafe', 'lobby', 'utility'],
      [null, 'shop', 'english', 'security'],
    ],
    walls: ['bell/library', 'music/hall', 'nurse/utility', 'library/art', 'hall/lobby', 'shop/english'],
    shortcuts: {'auditorium/science': 'backstage'},
    partitions: [[0, 164, 446, 620, 790], [0, 166, 320, 650, 790],
      [0, 146, 392, 610, 790], [0, 146, 338, 596, 790]], heights: [226, 133, 202, 149],
  },
  field: {
    name: 'Field House', floorDoor: ['cafe', 'nw', 'courtyard'],
    rows: [
      ['bell', 'gym', 'council', 'security'],
      ['utility', 'pool', 'hall', 'nurse'],
      ['shop', 'courtyard', 'lobby', 'science'],
      ['art', 'math', 'cafe', null],
    ],
    walls: ['bell/utility', 'council/security', 'nurse/science', 'courtyard/math', 'lobby/cafe'],
    shortcuts: {'pool/utility': 'drain'},
    partitions: [[0, 155, 468, 650, 814], [0, 148, 406, 657, 814],
      [0, 200, 466, 634, 814], [0, 172, 358, 634, 814]], heights: [208, 167, 167, 174],
  },
};

const layoutIds = Object.keys(layouts);
export const actLayout = (start, act) => layoutIds[(layoutIds.indexOf(start) + act) % layoutIds.length];
export function hash(value) {
  let result = 2166136261;
  for (const character of value) result = Math.imul(result ^ character.codePointAt(0), 16777619);
  return result >>> 0;
}
const prefixSum = (positions, index) => positions.slice(0, index).reduce((sum, length) => sum + length, 0);
const pairValue = (records, a, b) => records[a + '/' + b] ?? records[b + '/' + a];

export function makeSchool(layoutId, seed, act = 0, lockdown = false, purchase = false, floor = false) {
  const layout = layouts[layoutId];
  const school = {};
  layout.rows.forEach((row, y) => row.forEach((id, x) => {
    if (!id) return;
    const template = rooms[id];
    const roll = hash([seed, act, layoutId, id].join('/'));
    const entrance = Array.isArray(template.entrance) ? template.entrance[roll % template.entrance.length] : template.entrance;
    const features = [...template.features];
    if (lockdown && id !== 'lobby' && id !== 'bell' && (id === 'hall' || roll % 3 === 0) && !features.some(f => f.id === 'locker')) {
      features.push(emergencyCabinet);
    }
    const shape = shapes[template.shape];
    const cuts = layout.partitions[y];
    const rect = [cuts[x], prefixSum(layout.heights, y), cuts[x + 1] - cuts[x], layout.heights[y]];
    const cache = purchase && reserve(id);
    if (cache) {
      cache.at = [[1, 3], [3, 1], [1, 1], [3, 3]].find(cell => !features.some(f => sameCell(cell, f.at)));
      features.push(cache);
    }
    const exits = {};
    for (const [dir, {delta: [dx, dy]}] of Object.entries(directions)) {
      const to = layout.rows[y + dy]?.[x + dx];
      if (!to || layout.walls.includes(id + '/' + to) || layout.walls.includes(to + '/' + id)) continue;
      exits[dir] = {to, shortcut: pairValue(layout.shortcuts, id, to)};
    }
    const blocked = shape.blocked.filter(cell => !features.some(feature => sameCell(feature.at, cell)));
    school[id] = {...template, id, entrance, features, blocked, tile: [x, y], rect, exits, roll};
  }));
  if (floor) {
    const [from, dir, to] = layout.floorDoor;
    school[from].exits[dir] = {to};
    school[to].exits[thresholds[dir].opposite] = {to: from};
  }
  // Center doors on the shared portion of each wall, even on a staggered floor.
  for (const room of Object.values(school)) {
    for (const [dir, exit] of Object.entries(room.exits)) {
      const other = school[exit.to].rect;
      const axis = dir.startsWith('n') || dir.startsWith('s') ? 0 : 1;
      const start = Math.max(room.rect[axis], other[axis]);
      const end = Math.min(room.rect[axis] + room.rect[axis + 2], other[axis] + other[axis + 2]);
      if (end <= start) throw new Error('Missing shared wall at ' + room.id + '/' + dir);
      exit.offset = ((start + end) / 2 - room.rect[axis]) / room.rect[axis + 2];
    }
  }
  return school;
}

export const sameCell = (a, b) => a[0] === b[0] && a[1] === b[1];

export function interiorPath(room, from, to) {
  if (!to || to.length !== 2 || to.some(value => !Number.isInteger(value) || value < 0 || value >= interiorSize)) return null;
  const queue = [[from]];
  const seen = new Set([from.join()]);
  for (const path of queue) {
    const cell = path.at(-1);
    if (sameCell(cell, to)) return path;
    for (const {delta: [dx, dy]} of Object.values(directions)) {
      const next = [cell[0] + dx, cell[1] + dy];
      if (next.some(value => value < 0 || value >= interiorSize) || seen.has(next.join()) ||
          room.blocked.some(blocked => sameCell(blocked, next))) continue;
      seen.add(next.join());
      queue.push([...path, next]);
    }
  }
  return null;
}
