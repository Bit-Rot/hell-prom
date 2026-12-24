import { lobby, step } from '../challenge/run.mjs';
import { classmates, unlocks } from '../challenge/unlocks.mjs';

// Original encounter routes use four Sanity dice, a three-die kit and a fully stocked shop.
export const routes = [
  'join-Ryan',
  'join-Talia',
  'sanity-3',
  'sanity-4',
  'capacity-2',
  'capacity-3',
  'shop',
  'shop-stock',
  'shop-cleanse',
];
export const routeLobby = (options) => lobby({ unlocks: routes, ...options });
export const allHearts = Object.fromEntries(classmates.map((n) => [n, 8]));
export const catalogue = unlocks.filter((u) => u.reward || u.id.startsWith('join-')).map((u) => u.id);

const act = (r, type, value) => step(r, { type, value });
// Fixed combat boundary for exploration tests. Exercise real placement,
// casting and reward resolution without depending on a shuffled opening.
export function finish(state) {
  const r = structuredClone(state);
  const b = r.pending.combat.battle;
  // This exploration fixture always resumes at the final enemy.
  for (const e of b.enemies) e.hp = e.id === 0 ? 1 : 0;
  b.target = 0;
  b.hand[0] = { ...r.deck[0], statuses: [], sockets: [[]], progress: [0] };
  const placed = act(r, 'combat', 'place:10:1:0');
  const won = act(placed, 'combat', 'play:1');
  return won.pending?.type === 'reward' ? act(won, 'skip') : won;
}
export const short = {
  seed: 'short',
  rooms: 4,
  combat: 0,
  rest: 0,
  mystery: 0,
  shop: 0,
  treasure: 0,
  threshold: 4,
};
