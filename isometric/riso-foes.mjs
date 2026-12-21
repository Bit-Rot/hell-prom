// What thirty years of prom night did to the school supplies.
const m = (name, dmg = 0, extra = {}) => ({ name, dmg, ...extra });

export const foes = {
  traypede: { name: 'Traypede', kind: 'fight', hp: 13, grows: 1, blurb: 'Forty lunch trays and one milk carton with a grudge. Gets longer every lap.',
    moves: [m('Clatter', 3), m('Clatter', 3), m('Stampede', 6)] },
  locker: { name: 'Locker 213', kind: 'fight', hp: 11, armor: 2, blurb: 'Nobody remembers the combination. It remembers everyone’s.',
    moves: [m('Slam', 5), m('Lock up', 0, { guard: 3 }), m('Sock whip', 6)] },
  slips: { name: 'Detention Slips', kind: 'fight', hp: 10, blurb: 'Filed in triplicate. All three copies bite.',
    moves: [m('Paper cuts', 4), m('Paper cuts', 4), m('Permanent record', 7)] },
  mascot: { name: 'The Wildcat (Vacant)', kind: 'fight', hp: 14, blurb: 'School spirit, in the literal sense. Nobody is inside it.',
    moves: [m('Pep', 3), m('Tackle', 6), m('Restuff', 0, { heal: 3 })] },
  gum: { name: 'Underdesk', kind: 'fight', hp: 14, sticky: true, blurb: 'Thirty years of gum with a pencil problem. Sticky: you get one fewer reroll.',
    moves: [m('Stick', 4), m('Stick', 4), m('Chew', 6)] },
  projector: { name: 'Overhead', kind: 'fight', hp: 12, blurb: 'Still warming up. Has been warming up since 1996.',
    moves: [m('Flash', 4), m('Focus', 0, { charge: 3 }), m('Burn', 5)] },
  frogs: { name: 'Biology Choir', kind: 'fight', hp: 12, blurb: 'Four frogs, one tray, close harmony.',
    moves: [m('Ribbit', 2), m('Chorus', 4), m('Chorus', 6), m('Big finish', 7)] },
  vending: { name: 'Exact Change', kind: 'fight', hp: 13, blurb: 'It kept every dollar it ever ate and grew teeth to match.',
    moves: [m('Coil', 4), m('Jam', 0, { guard: 3 }), m('Dispense', 7)] },

  monitor: { name: 'Hall Monitor', kind: 'elite', hp: 17, blurb: 'Six arms, six whistles, one hall pass where the face should be.',
    moves: [m('Whistle', 4), m('Citation', 5), m('Write-up', 0, { charge: 2, guard: 2 }), m('Detention', 6)] },
  substitute: { name: 'The Substitute', kind: 'elite', hp: 16, blurb: 'Chalk dust in a cardigan. Does not know your name and will not learn it.',
    moves: [m('Pop quiz', 5), m('Erase', 0, { heal: 4 }), m('Yardstick', 7)] },
  lostfound: { name: 'Lost and Found', kind: 'elite', hp: 19, blurb: 'Every single mitten, finally reunited, and angry about it.',
    moves: [m('Mitten slap', 4), m('Umbrella', 5), m('Swallow', 8)] },
  buffer: { name: 'Sir Buffer', kind: 'elite', hp: 16, armor: 1, blurb: 'The floor has never been shinier. The floor is afraid.',
    moves: [m('Polish', 0, { guard: 3 }), m('Cord lash', 5), m('Charge', 8)] },

  bell: { name: 'The Last Bell', kind: 'boss', hp: 24, blurb: 'Head chaperone. Has been about to ring for thirty years.',
    moves: [m('Toll', 4), m('Toll', 5), m('Streamers', 0, { guard: 4, charge: 1 }), m('FINAL BELL', 8)] },
  queen: { name: 'Queen of Queens', kind: 'boss', hp: 27, blurb: 'Every prom queen since 1996, wearing each other.',
    moves: [m('Royal wave', 4), m('Sash bind', 5, { guard: 2 }), m('Tiara rain', 6), m('Coronation', 0, { charge: 4, heal: 3 }), m('Decree', 7)] },
  principal: { name: 'Principal Intercom', kind: 'boss', hp: 27, armor: 0, blurb: 'Attention students. Attention students. Attention.',
    moves: [m('Announcement', 5), m('Detention', 6), m('Paperwork', 0, { guard: 3, charge: 2 }), m('Suspension', 7), m('Expulsion', 8)] },
};

const byRoom = {
  cafe: 'traypede', hall: 'locker', math: 'slips', gym: 'mascot', english: 'gum', security: 'projector', science: 'frogs',
  lobby: 'vending', library: 'slips', music: 'frogs', shop: 'gum', utility: 'locker', nurse: 'projector', art: 'gum',
  pool: 'mascot', council: 'slips', courtyard: 'traypede', auditorium: 'mascot',
};
const elites = ['monitor', 'substitute', 'lostfound', 'buffer'];
const bosses = { west: 'bell', east: 'queen', field: 'principal' };
const hash = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

export function foeFor(room, layout = 'west', act = 0) {
  if (room.kind === 'boss' || room.id === 'bell') return bosses[layout] ?? ['bell', 'queen', 'principal'][act % 3];
  if (room.kind === 'elite') return elites[(hash(room.id) + act) % elites.length];
  return byRoom[room.id] ?? 'slips';
}
