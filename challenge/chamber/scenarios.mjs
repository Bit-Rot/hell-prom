import { foes } from '../../encounters.mjs';
import { eventNames } from '../floor.mjs?v=61';
import { roomFeatures } from '../encounters.mjs?v=66';
import { formations } from '../formations.mjs?v=51';
import { beginFight, foeFor } from '../combat.mjs?v=66';
import { lobby, step, openEncounter, utility } from '../run.mjs?v=66';
import { starters, classmates, unlocks, maxHearts } from '../unlocks.mjs?v=61';
import { die, sanityDie } from '../dice.mjs?v=66';
import { afflictions } from '../afflictions.mjs?v=61';

const battle = (foesList, kind = 'combat') => ({
  id: 'fight-' + foesList.join('+'),
  group: 'Battles',
  name: foesList.map((k) => foes[k].name).join(' + '),
  open: (r) => {
    beginFight(r, kind, foesList);
    return r;
  },
});
const interact = (id, name, action = { type: id }) => ({
  id,
  name,
  group: 'Features',
  open: (r) => step(r, action),
});
export const scenarios = [
  ...Object.entries(eventNames).map(([id, name]) => ({
    id,
    name,
    group: 'Mysteries',
    open: (r) => {
      openEncounter(r, { kind: 'mystery', event: id });
      return r;
    },
  })),
  ...Object.entries(roomFeatures).map(([id, name]) => interact(id, name)),
  {
    id: 'shop',
    name: 'Traveling shop',
    group: 'Features',
    open: (r) => {
      openEncounter(r, { kind: 'shop' });
      return r;
    },
  },
  interact('gate', 'Boss door', { type: 'enter', value: 'n' }),
  ...formations.map((group) => battle(group)),
  battle([foeFor('boss')], 'boss'),
];
const scenario = (id) => scenarios.find((s) => s.id === id);
export const features = Object.fromEntries(Object.keys(roomFeatures).map((id) => [id, true]));
const spot = (x, z) => [(z + x) / Math.SQRT2, (z - x) / Math.SQRT2];
const layout = {
  distance: 1.26,
  positions: {
    kiln: spot(-6.6, -2.4),
    incinerator: spot(-2.4, -2.4),
    mascot: spot(2.1, -2.4),
    booth: spot(6.4, -2.4),
    locker: spot(-6.3, 1.9),
    rest: spot(-2, 2.2),
    treasure: spot(2.4, 2.2),
    gift: spot(6.5, 1.9),
    hallucination: spot(-2.7, 6),
    silverPile: spot(2.6, 6),
  },
  stations: [
    { value: 'Mysteries', label: 'Mystery', pos: spot(-4.7, -5.95), file: 'challenge/darkroom', height: 2.4 },
    {
      value: 'Battles',
      label: 'Battle',
      pos: spot(-1.45, -6.2),
      file: 'challenge/practice-dummy',
      height: 2.5,
    },
    {
      value: 'shop',
      label: 'Shop',
      pos: spot(2.1, -6.2),
      aspect: 1.5,
      file: 'challenge/caravan',
      height: 2.35,
    },
  ],
};
export const roomLayout = (id) => (id === 0 ? layout : null);
export function room(run) {
  const r = structuredClone(run);
  r.pending = null;
  r.status = 'playing';
  r.current = 0;
  r.visited = [0];
  r.rooms = [
    { id: 0, x: -1, y: -1, w: 2, h: 2, kind: 'entrance', exits: { n: 1 }, offsets: { n: 0.5 }, ...features },
    { id: 1, x: -0.5, y: -2, w: 1, h: 1, kind: 'boss', exits: { s: 0 }, offsets: { s: 0.5 } },
  ];
  if (run.status !== 'playing' && !r.hp) r.hp = r.settings.hp;
  return r;
}

export function addUtility(r, label, level = 1) {
  const d = die('utility', label, 'utility-' + r.nextUtility++, level);
  r.utility.push({ ...d, level });
}
export function unlockAll(r) {
  r.unlocks = unlocks.map((u) => u.id);
  r.hearts = Object.fromEntries(classmates.map((n) => [n, maxHearts]));
  r.settings.sanity = Math.max(r.settings.sanity, 5);
  r.plots = Array.from({ length: 4 }, (_, i) => r.plots[i] ?? null);
}
export const presets = {
  'Fresh Run': () => {},
  'Everything Unlocked': unlockAll,
  'Every Utility Die': (r) => utility.forEach((label) => addUtility(r, label)),
  '1 HP, No Luck': (r) => {
    r.hp = 1;
    r.luck = 0;
  },
  'All Sanity Afflictions': (r) => {
    r.settings.freeze = 2;
    r.sanity = Object.keys(afflictions).map((affliction, i) => ({ ...sanityDie(i), affliction }));
    r.settings.sanity = r.sanity.length;
  },
  'Fully Upgraded Deck': (r) => r.deck.forEach((c) => (c.up = true)),
  'Empty Inventory': (r) => {
    r.fractals = r.silver = r.luck = 0;
    r.utility = [];
    r.sanity = [];
    r.deck = [];
  },
};
export function fresh(name = 'Fresh Run') {
  const r = room(step(lobby({ party: starters }), { type: 'start' }));
  presets[name](r);
  return r;
}
export function launch(run, id) {
  const s = scenario(id);
  if (!s) throw Error('Unknown encounter');
  return s.open(room(run));
}
