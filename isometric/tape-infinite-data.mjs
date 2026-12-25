// Chris Aesthetic Experiment 2: what is waiting when the last Sanity Die goes.
// Pure data (no browser), so the fight can be simulated.
//
// It has four names and uses a different one each time you meet it. Nothing it
// says is a sentence. The verse and the corruption are both written here; the
// staging (the eclipse, the steeple, the interface coming apart) is in
// tape-infinite.mjs.
const m = (name, dmg = 0, extra = {}) => ({ name, dmg, ...extra });

export const names = ['THE END', 'THE EYE', 'THE TRUTH', 'THE BEAST'];

// n: how many times it has been met before (picks the name).
export const foe = (n = 0) => ({
  id: 'infinite', name: names[n % names.length], art: 'infinite', kind: 'boss', hp: 30, sound: 'infinite',
  blurb: 'look',
  moves: [
    m('it looks back', 6),
    m('the steeple counts you', 4, { jam: true }),
    m('a door closes in the sun', 0, { guard: 6 }),
    m('every window at once', 7, { dot: 2 }),
    m('your name, said wrong', 3, { snag: 1 }),
    m('THE EYE OPENS', 11, { tell: 'swing' }),
  ],
});

// What the panel says instead of a description. Each entry is a stanza.
export const verse = [
  ['a door', 'was a mouth', 'was a door'],
  ['it has always been tuesday', 'in the steeple'],
  ['count the windows.', 'count them again.', 'one of them is you.'],
  ['the bell rings inward'],
  ['whose hands are these', 'whose hands are these', 'whose'],
  ['we kept your seat warm', 'since before there were chairs'],
  ['every hallway is the same hallway', 'seen from further off'],
  ['look', 'l o o k', 'l   o   o   k'],
  ['the eye is not on the tower.', 'the tower is on the eye.'],
  ['attendance has been taken.', 'attendance has been taken', 'from you.'],
  ['the sun went out to see', 'what was looking at it'],
  ['you were promised a night.', 'this is the one that was left.'],
  ['there is a room above this one', 'and it is this one'],
  ['say when', 'say when', 'say'],
];
// What the fight log mutters between turns, over whatever really happened.
export const asides = ['it noticed.', 'that was felt somewhere.', 'the count goes on.', 'a window went dark.', 'it is still looking.', 'something up there turned.', 'the steeple leans in.'];
// How each kind of move is put, once it stops using plain words.
export const said = { dmg: ['it takes', 'you lose', 'less of you:', 'it wants'], guard: ['it closes', 'it hides behind'], jam: ['one of you holds still'], dot: ['and it stays'], snag: ['it keeps a chance'] };

const junk = '█▓▒░▚▞▙▟#@%$?/|_¬ø×÷';
const hex = '0123456789ABCDEF';
// A small seeded generator, so one tick's corruption is stable while it is on screen.
export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Break a line. rot 0..1 is how far gone the panel is. Numbers survive more often than letters, so the fight stays playable.
export function corrupt(text, rot, rand = Math.random) {
  const p = 0.05 + 0.42 * rot;
  let out = '';
  for (const ch of String(text)) {
    if (ch === ' ' || ch === '\n') { out += rand() < rot * 0.08 ? '  ' : ch; continue; }
    const digit = ch >= '0' && ch <= '9';
    const r = rand();
    if (r < p * (digit ? 0.35 : 1)) out += junk[Math.floor(rand() * junk.length)];
    else if (r < p * 1.25 && !digit) out += ch + ch;
    else if (r < p * 1.4 && !digit) out += rand() < 0.5 ? ch.toUpperCase() : ch.toLowerCase();
    else if (r < p * 1.5 && !digit) out += '0x' + hex[Math.floor(rand() * 16)] + hex[Math.floor(rand() * 16)];
    else out += ch;
  }
  return out;
}
// A whole line lost to static.
export const snow = (n, rand = Math.random) => Array.from({ length: n }, () => '▒░▓ '[Math.floor(rand() * 4)]).join('');
