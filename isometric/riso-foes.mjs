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
  projector: { name: 'Overhead', kind: 'fight', hp: 12, blurb: 'Still warming up. Has been warming up since 1996. Turns the lights off so you cannot see what it does next.',
    moves: [m('Flash', 4), m('Lights off', 0, { charge: 2, veil: 4 }), m('Burn', 5)] },
  frogs: { name: 'Biology Choir', kind: 'fight', hp: 12, blurb: 'Four frogs, one tray, close harmony.',
    moves: [m('Ribbit', 2), m('Chorus', 4), m('Chorus', 6), m('Big finish', 7)] },
  vending: { name: 'Exact Change', kind: 'fight', hp: 13, blurb: 'It kept every dollar it ever ate and grew teeth to match.',
    moves: [m('Coil', 4), m('Jam', 0, { guard: 3 }), m('Dispense', 7)] },

  pencils: { name: 'Number Two', kind: 'fight', hp: 12, blurb: 'Five pencils, one answer sheet, and it has filled in every bubble with you.',
    moves: [m('Jab', 3), m('Jab', 4), m('Erase', 0, { heal: 3 }), m('All of the above', 7)] },
  dodge: { name: 'Picked Last', kind: 'fight', hp: 15, blurb: 'Every dodgeball that was ever thrown at somebody on purpose.',
    moves: [m('Bounce', 3), m('Headshot', 6), m('Regroup', 0, { guard: 2, charge: 2 }), m('Everyone at once', 5)] },
  trophies: { name: 'Participation', kind: 'fight', hp: 13, armor: 2, blurb: 'Third place in everything, forever, and it would like a word.',
    moves: [m('Pinch', 4), m('Polish up', 0, { guard: 3 }), m('Acceptance speech', 6)] },
  bunsen: { name: 'The Bunsen Twins', kind: 'fight', hp: 11, blurb: 'Lab partners since 1996. Neither has done any of the work.',
    moves: [m('Singe', 4), m('Singe', 4), m('Turn it up', 0, { charge: 3 }), m('Blue flame', 5)] },
  cupcake: { name: 'Bake Sale', kind: 'fight', hp: 14, blurb: 'One dollar. It will be collecting.',
    moves: [m('Sprinkles', 3), m('Sugar rush', 5), m('Second helping', 0, { heal: 4 }), m('Candle', 6)] },

  monitor: { name: 'Hall Monitor', kind: 'elite', hp: 17, blurb: 'Six arms, six whistles, one hall pass where the face should be.',
    moves: [m('Whistle', 4), m('Citation', 5), m('Write-up', 0, { charge: 2, guard: 2 }), m('Detention', 6)] },
  substitute: { name: 'The Substitute', kind: 'elite', hp: 16, blurb: 'Chalk dust in a cardigan. Does not know your name and will not learn it.',
    moves: [m('Pop quiz', 5), m('Erase', 0, { heal: 4 }), m('Yardstick', 7)] },
  lostfound: { name: 'Lost and Found', kind: 'elite', hp: 19, blurb: 'Every single mitten, finally reunited, and angry about it.',
    moves: [m('Mitten slap', 4), m('Umbrella', 5), m('Swallow', 8)] },
  buffer: { name: 'Sir Buffer', kind: 'elite', hp: 16, armor: 1, blurb: 'The floor has never been shinier. The floor is afraid.',
    moves: [m('Polish', 0, { guard: 3 }), m('Cord lash', 5), m('Charge', 8)] },

  photobooth: { name: 'Say Cheese', kind: 'elite', hp: 17, blurb: 'Four poses for a dollar. It keeps the fifth, and it draws the curtain when it has plans.',
    moves: [m('Flash', 4), m('Flash', 5), m('Draw the curtain', 0, { charge: 2, guard: 2, veil: 6 }), m('Strip of four', 7)] },
  laminator: { name: 'The Laminator', kind: 'elite', hp: 18, armor: 2, blurb: 'Everything it has ever liked, it has kept flat and shiny.',
    moves: [m('Hot roller', 5), m('Seal', 0, { guard: 4 }), m('Paper jam', 4), m('Permanent', 8)] },
  coatrack: { name: 'Coat Check', kind: 'elite', hp: 18, blurb: 'Not Dru’s date. A cousin. It wants your jacket and it has more arms than tickets.',
    moves: [m('Sleeve', 4), m('Sleeve', 5), m('Hang up', 0, { heal: 3, guard: 2 }), m('Check everything', 8)] },

  bell: { name: 'The Last Bell', kind: 'boss', hp: 24, blurb: 'Head chaperone. Has been about to ring for thirty years.',
    moves: [m('Toll', 4), m('Toll', 5), m('Streamers', 0, { guard: 4, charge: 1 }), m('FINAL BELL', 8)] },
  queen: { name: 'Queen of Queens', kind: 'boss', hp: 27, blurb: 'Every prom queen since 1996, wearing each other.',
    moves: [m('Royal wave', 4), m('Sash bind', 5, { guard: 2 }), m('Tiara rain', 6), m('Coronation', 0, { charge: 4, heal: 3 }), m('Decree', 7)] },
  principal: { name: 'Principal Intercom', kind: 'boss', hp: 27, armor: 0, blurb: 'Attention students. Attention students. Attention.',
    moves: [m('Announcement', 4), m('Detention', 5), m('Redacted', 0, { guard: 3, charge: 2, veil: 7 }), m('Suspension', 5), m('Expulsion', 7)] },
  punch: { name: 'The Punch', kind: 'boss', hp: 26, blurb: 'Somebody spiked it in 1996. It has been fermenting an opinion ever since.',
    moves: [m('Ladle', 5), m('Splash', 4, { guard: 2 }), m('Top up', 0, { heal: 3, charge: 2 }), m('Paper cups', 6), m('Bottoms up', 8)] },
  compass: { name: 'Sharp Angle', kind: 'fight', hp: 11, blurb: 'A geometry set that worked out where you are standing. The needle goes through anything you hold up.',
    moves: [m('Measure twice', 2), m('Bisect', 4, { pierce: true }), m('Scribe', 3)] },
  rope: { name: 'The Climb', kind: 'fight', hp: 13, blurb: 'Thirty feet of gym rope nobody ever got to the top of. It ties up your rerolls.',
    moves: [m('Rope burn', 3), m('Tangle', 2, { snag: 1 }), m('Whip', 5)] },
  erasers: { name: 'Clean Slate', kind: 'fight', hp: 10, blurb: 'Everything that was ever wiped off a board, and the erasers that did it.',
    moves: [m('Clap', 0, { guard: 2, veil: 4 }), m('Dust up', 4), m('Wipe', 5)] },
  tuba: { name: 'First Chair', kind: 'fight', hp: 14, blurb: 'Last tuned in 1996. It takes a long breath first, and then you find out why.',
    moves: [m('Spit valve', 3), m('Deep breath', 0, { charge: 4 }), m('Blat', 4)] },
  record: { name: 'Permanent Record', kind: 'elite', hp: 22, armor: 3, blurb: 'Four drawers, every one of them about you. It files things where you cannot see them.',
    moves: [m('Paper trail', 4), m('File under', 0, { guard: 3, veil: 6 }), m('Drawer slam', 6), m('Cross-reference', 5, { pierce: true })] },
  chaperone: { name: 'The Chaperone', kind: 'elite', hp: 24, blurb: 'Forty folding chairs in a coat. It would like to see some daylight between you and your rerolls.',
    moves: [m('Flashlight', 4), m('Leave room', 3, { snag: 1 }), m('Whistle', 0, { guard: 4, charge: 2 }), m('Lights up', 7)] },
  court: { name: 'The Prom Court', kind: 'elite', hp: 20, sharp: 'own', blurb: 'King and Queen, 1996. Two cardboard standees with holes where the faces go. They have waited thirty years for somebody to stand behind them.',
    moves: [m('Royal wave', 4), m('Your face here', 3, { jam: 1, tell: 'jam' }), m('Straighten the sash', 0, { guard: 4, charge: 2 }), m('Coronation', 6)] },
  alma: { name: 'Alma Mater', kind: 'boss', hp: 40, sharp: 'own', blurb: 'The school, in person. The school song has eleven thousand verses. She knows all of them, and she would like you to stay for the rest.',
    moves: [m('First verse', 7), m('Roll call', 5, { jam: 1, tell: 'jam' }), m('House lights down', 0, { guard: 6, veil: 6 }), m('Second verse', 8), m('Cuts in', 5, { part: 2, tell: 'part' }),
      m('Standing ovation', 0, { charge: 5, heal: 5, tell: 'swing' }), m('Curtain call', 7, { big: true })] },
  mirrorball: { name: 'The Last Song', kind: 'boss', hp: 33, shroud: 0.25, blurb: 'It has watched this dance eleven thousand times. It knows how it ends, and it would like it to keep ending that way.',
    moves: [m('Spotlight', 6), m('Slow dance', 5, { heal: 3 }), m('Streamers', 0, { guard: 5, charge: 2 }), m('Last call', 7), m('One more song', 0, { charge: 4, heal: 3 }), m('Encore', 10)] },
};

// From the second night on, the things in the rooms have learned a trick.
// Each is announced a turn ahead or as it happens, and each has an answer:
// a haymaker wants guard, daze or a friend; a braced foe wants burn or a
// piercing face; a grabbed die wants a plan that survives without it; an
// ache wants healing.
export const tells = {
  swing: 'It is winding up. The next one is a haymaker: guard, daze, or call somebody.',
  brace: 'It digs in. Plain hits will bounce. Burn it, pierce it, or wait it out.',
  jam: 'It goes for your dice. One of them sits the next turn out.',
  ache: 'This one lingers. You take a little each turn until it fades. Healing eases it.',
  part: 'She cuts in. Whoever is on stage with you is danced away and cannot step in for two turns.',
};
export function sharpen(foe, night = 0, random = Math.random) {
  if (!night || foe.sharp) return foe;
  const plain = foe.kind !== 'elite' && foe.kind !== 'boss';
  if (random() > Math.min(plain ? 0.5 : 0.75, (plain ? 0.15 : 0.3) + 0.12 * night)) return foe;
  const top = Math.max(...foe.moves.map((x) => x.dmg || 0)), more = Math.min(2, night - 1);
  const kind = ['swing', 'swing', 'brace', 'jam', 'ache'][Math.floor(random() * 5)];
  const mid = Math.max(2, top - 3);
  const extra = {
    swing: [m('Winds up', 0, { charge: 4 + more, guard: 2, tell: 'swing' }), m('Haymaker', top + 1, { big: true })],
    brace: [m('Digs in', mid, { guard: 4 + more, tell: 'brace' })],
    jam: [m('Grabs a die', mid + 1, { jam: 1, tell: 'jam' })],
    ache: [m('Gets under your skin', mid, { dot: 3 + Math.min(1, more), tell: 'ache' })],
  }[kind];
  const at = 1 + Math.floor(random() * foe.moves.length);
  return { ...foe, sharp: kind, moves: [...foe.moves.slice(0, at), ...extra, ...foe.moves.slice(at)] };
}

const byRoom = {
  cafe: ['traypede', 'cupcake'], hall: ['locker', 'dodge'], math: ['slips', 'pencils', 'compass'], gym: ['mascot', 'dodge', 'rope'], english: ['gum', 'pencils', 'erasers'],
  security: ['projector', 'locker'], science: ['frogs', 'bunsen'], lobby: ['vending'], library: ['slips', 'gum', 'erasers'], music: ['frogs', 'tuba', 'mascot'],
  shop: ['gum', 'trophies', 'compass'], utility: ['locker', 'vending', 'rope'], nurse: ['projector'], art: ['gum', 'pencils', 'compass'], pool: ['mascot', 'frogs', 'rope'],
  council: ['slips', 'trophies'], courtyard: ['traypede', 'mascot'], auditorium: ['mascot', 'trophies', 'tuba'], homeec: ['cupcake', 'bunsen'], av: ['projector', 'erasers'],
  office: ['slips', 'pencils'], greenhouse: ['frogs', 'traypede'], lockers: ['dodge', 'locker', 'rope'], boiler: ['bunsen'], drama: ['mascot', 'trophies', 'tuba'],
  detention: ['pencils', 'slips', 'gum', 'erasers'], lounge: ['vending', 'cupcake'], coat: ['vending'], dance: ['mascot'],
  darkroom: ['projector', 'erasers'], chem: ['bunsen', 'frogs'], fame: ['trophies', 'rope', 'tuba'],
};
const elites = ['monitor', 'substitute', 'lostfound', 'buffer', 'photobooth', 'laminator', 'coatrack', 'record', 'chaperone'];
const bosses = ['bell', 'queen', 'punch', 'principal', 'mirrorball', 'alma'];
const hash = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

// The wing decides nothing now; the act picks the boss, the room and its
// seed pick everything else, so a rearranged school has rearranged trouble.
export function foeFor(room, layout = 'west', act = 0) {
  if (room.kind === 'boss' || room.id === 'bell') return bosses[Math.min(act, bosses.length - 1)];
  const seed = (room.seed ?? hash(room.id)) + act;
  if (room.kind === 'elite') return layout === 'encore' ? 'court' : elites[seed % elites.length];
  const list = byRoom[room.id] ?? ['slips'];
  return act === 0 ? list[0] : list[seed % list.length];
}
