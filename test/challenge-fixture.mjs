import { lobby } from '../challenge/run.mjs';
import { unlocks } from '../challenge/unlocks.mjs';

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
export const catalogue = unlocks.filter((u) => u.reward || u.id.startsWith('join-')).map((u) => u.id);
