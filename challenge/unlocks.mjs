import { playableCharacters, pairUnlocks, playableIds } from '../roster.mjs';
import { cards, rarityPool } from '../content.mjs';
import { gameData } from '../game-data.mjs';

export const starters = ['Stasi', 'Mirlande', 'Hunter'];
const copies = { Holleigh: 'Stasi', Wendy: 'Mirlande', Nidal: 'Hunter', Shaun: 'Ryan', Caleb: 'Talia' };
const originals = Object.fromEntries(Object.entries(playableCharacters).map(([id, c]) => [c.name, id]));
export const classmates = [...starters, 'Ryan', 'Talia', ...Object.keys(copies)];
export const sourceId = (name) => originals[copies[name] ?? name];
const source = (name) => playableCharacters[sourceId(name)];
export const has = (r, key) => r.unlocks.includes(key);
export const available = (r, name) => starters.includes(name) || has(r, 'join-' + name);
export const capacity = (r) => 1 + [2, 3, 4].filter((n) => has(r, 'capacity-' + n)).length;
export const tier = (r, key) => (has(r, key + '-3') ? 3 : has(r, key + '-2') ? 2 : 1);
export const sanityLimit = (r) => 2 + [3, 4, 5].filter((n) => has(r, 'sanity-' + n)).length;

export const unlocks = [];
function add(group, id, title, description, requires = [], reward) {
  unlocks.push({ group, id, title, description, requires, reward });
}
add('Shop', 'shop', 'Traveling shop', 'The shop will appear during runs.');
add('Shop', 'shop-stock', 'Fourth card', 'The shop offers 4 cards instead of 3.', ['shop']);
add('Shop', 'shop-discount', 'Card discount', 'The shop offers one card on discount.', ['shop']);
add('Shop', 'shop-cleanse', 'Affliction removal', 'The shop offers affliction removal services.', ['shop']);
function sequence(group, key, first, last, title, description) {
  for (let i = first; i <= last; i++)
    add(group, key + '-' + i, title + ' ' + i, description(i), i === first ? [] : [key + '-' + (i - 1)]);
}
const ordinal = ['', 'first', 'second', 'third', 'fourth', 'fifth'];
sequence(
  'Magic Seeds',
  'plot',
  1,
  4,
  'Seed plot',
  (i) => 'Unlock a ' + ordinal[i] + ' plot to grow seeds in.',
);
sequence('Sanity Dice', 'sanity', 3, 5, 'Sanity die', (i) => 'Unlock a ' + ordinal[i] + ' Sanity die.');
sequence('Utility Dice', 'utility', 2, 3, 'Utility Tier', (i) => 'Unlock Tier ' + i + ' Utility Dice.');
sequence(
  'Utility Dice',
  'capacity',
  2,
  4,
  'Capacity',
  (i) => 'Increase Utility Die capacity from ' + (i - 1) + ' to ' + i + '.',
);
const needs = (name) => (starters.includes(name) ? [] : ['join-' + name]);
for (const name of classmates.slice(3)) add('Characters', 'join-' + name, name, 'Unlock ' + name + '.');
for (const name of classmates) {
  for (const i of [2, 3])
    add(
      'Character Dice',
      name + '-' + i,
      name + ' Tier ' + i,
      'Upgrade ' + name + '’s die to Tier ' + i + '.',
      i === 2 ? needs(name) : [name + '-2'],
    );
  source(name).unlocks.forEach((key, i) =>
    add(
      'Character cards',
      'card-' + name + '-' + key,
      name + ' ' + (i + 1),
      'Add ' + cards[key].name + ' to ' + name + '’s card pool.',
      needs(name),
      { key, owners: [name] },
    ),
  );
}
for (const pair of pairUnlocks) {
  const [left, right] = pair.ids.map((id) => classmates.filter((name) => sourceId(name) === id));
  for (const a of left)
    for (const b of right) {
      const owners = [a, b];
      pair.cards.forEach((key, i) =>
        add(
          'Glue cards',
          'pair-' + a + '-' + b + '-' + key,
          a + ' + ' + b + ' ' + (i + 1),
          'Add ' + cards[key].name + ' when both characters are in the party.',
          owners.flatMap(needs),
          { key, owners },
        ),
      );
    }
}
export const offered = (r) => unlocks.filter((u) => u.requires.every((id) => has(r, id)));
export function normalizeUnlocks(ids = []) {
  const r = { unlocks: [] };
  for (const u of unlocks)
    if (ids.includes(u.id) && u.requires.every((id) => has(r, id))) r.unlocks.push(u.id);
  return [...new Set(ids)].filter((id) => has(r, id));
}

// Match by actual classmate before mapping to shared artwork and card mechanics.
// Two copies can start together. Their shared reward cards appear only once.
const rewards = unlocks.filter((u) => u.reward);
export function content(r, party = r.party) {
  // Preserve the original starter order for seeded hands and replays.
  const team = party
    .slice()
    .sort((a, b) => playableIds.indexOf(sourceId(a)) - playableIds.indexOf(sourceId(b)))
    .map(source);
  const keys = new Set(team.flatMap((c) => c.base));
  const enabled = new Set(r.unlocks);
  for (const { id, reward } of rewards) {
    if (enabled.has(id) && reward.owners.every((n) => party.includes(n))) keys.add(reward.key);
  }
  return {
    starters: [...gameData.party.sharedDeck, ...team.map((c) => c.starter)],
    pool: rarityPool([...keys]),
  };
}
export function galleryKeys(r) {
  const { starters, pool } = content(
    r,
    classmates.filter((n) => available(r, n)),
  );
  return new Set([...starters, ...Object.values(pool).flat()]);
}
