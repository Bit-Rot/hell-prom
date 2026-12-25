import { encounters, boothServices } from './encounters.mjs?v=66';
import { inventoryFields, count, trinkets } from './inventory.mjs';
import { random } from './floor.mjs?v=61';
import { canAfflict } from './afflictions.mjs?v=70';

export const numeric = 'numeric-dice',
  inventory = 'isometric-inventory';
export const stats = ['Strength', 'Speed', 'Sanity', 'Intelligence'];
export const distributions = {
  Stasi: [4, 2, 1, 1],
  Mirlande: [1, 1, 4, 2],
  Hunter: [1, 3, 1, 3],
  Ryan: [3, 1, 3, 1],
  Talia: [2, 1, 1, 4],
  Holleigh: [3, 2, 2, 1],
  Wendy: [2, 1, 3, 2],
  Nidal: [2, 2, 1, 3],
  Shaun: [1, 4, 2, 1],
  Caleb: [1, 3, 2, 2],
};
const [strength, speed, sanity, intelligence] = stats;
// Index by encounter row so the original costs and rewards stay shared.
export const requirements = {
  forge: [
    [strength, 7],
    [sanity, 8],
    [speed, 5],
  ],
  campfire: [
    [strength, 5],
    [intelligence, 6],
    [sanity, 7],
  ],
  darkroom: [
    [sanity, 6],
    [intelligence, 7],
  ],
  detention: [
    [strength, 6],
    [speed, 5],
  ],
  blood: [
    [intelligence, 5],
    [sanity, 6],
  ],
  gym: [
    [strength, 5],
    [speed, 6],
    [intelligence, 8],
  ],
  dance: [
    [sanity, 5],
    [speed, 7],
    [intelligence, 6],
  ],
  kiln: [
    [strength, 5],
    [intelligence, 6],
  ],
  incinerator: [
    [strength, 6],
    [speed, 7],
  ],
  mascot: [
    [intelligence, 5],
    [sanity, 6],
  ],
  locker: [
    [strength, 7],
    [speed, 6],
  ],
  booth: [
    [sanity, 5],
    [speed, 5],
  ],
};
const fields = { risk: ['Fallback Sanity', 1, 30, 6] };
for (const [name, values] of Object.entries(distributions)) {
  stats.forEach((stat, i) => (fields[name + '-' + stat] = [name + ' · ' + stat, 1, 4, values[i]]));
}
for (const [key, rows] of Object.entries(requirements)) {
  rows.forEach(([stat, n]) => (fields[key + '-' + stat] = [key + ' · ' + stat, 1, 30, n]));
}
export const tuningFields = (mode) => (mode === numeric ? fields : mode === inventory ? inventoryFields : {});
export function tune(mode, s) {
  if (![numeric, inventory].includes(mode)) throw Error('Unknown experiment');
  for (const [k, [label, min, max, initial]] of Object.entries(tuningFields(mode))) {
    s[k] ??= initial;
    if (!Number.isInteger(s[k]) || s[k] < min || s[k] > max) throw Error('Invalid ' + label);
  }
  if (mode === numeric) {
    s.threshold ??= 12;
    for (const name of Object.keys(distributions)) {
      if (stats.reduce((sum, stat) => sum + s[name + '-' + stat], 0) !== 8)
        throw Error(name + ' needs eight points.');
    }
  } else {
    // The shared layout engine uses its original pile field and seed.
    for (const layer of [s, ...(s.acts ?? [])]) {
      if (layer.goldPiles != null) layer.silverPiles = layer.goldPiles;
      delete layer.goldPiles;
    }
    s.silverPiles ??= 5;
  }
  for (const layer of [s, ...(s.acts ?? [])]) {
    if ((layer.rooms ?? s.rooms ?? 15) < 6) throw Error('Choose at least six rooms.');
  }
}
export function totals(r, party = r.party) {
  return Object.fromEntries(
    stats.map((stat) => [stat, party.reduce((n, name) => n + r.settings[name + '-' + stat], 0)]),
  );
}
function poolSizes(r) {
  return { ...totals(r), Sanity: r.sanity.length };
}
export function attributeDice(r, rolling = false) {
  const p = r.pending;
  const sizes = poolSizes(r);
  // A saved attempt keeps its exact dice, even if Sanity changed while away.
  // A new throw always uses the current pool.
  if (p.checkAttribute && p.dice.length && !rolling) sizes[p.checkAttribute] = p.dice.length;
  return requirements[p.source]
    .filter(([stat]) => p.checkAttribute === undefined || p.checkAttribute === stat)
    .flatMap(([stat]) =>
      Array.from({ length: sizes[stat] }, (_, i) => ({
        id: stat + '-' + i,
        family: stat,
        label: stat + ' ' + (i + 1),
        attribute: stat,
        faces: [0, 0, 1, 1, 2, 2],
      })),
    );
}
export function rollAttributes(r, only) {
  const p = r.pending;
  const rand = random([r.settings.seed, numeric, r.act, r.current, p.source, r.rolls].join('/'));
  let rolled = false;
  const previous = new Map(p.dice?.map((d) => [d.id, d]));
  p.dice = attributeDice(r, true).map(({ id, attribute, label, faces }) => {
    if (only !== attribute && previous.has(id)) return previous.get(id);
    rolled = true;
    const face = rand(6);
    return { id, attribute, label, face, value: faces[face] };
  });
  if (rolled) r.rolls++;
  if (only) p.rolled = only;
  else delete p.rolled;
}
const option = (name, effect, item) => ({ name, effect, item, needs: [] });
const interactions = {
  locker: [option('Pry the door', { gold: 5 }), option('Unlock', { gold: 20, loot: ['Gem'] }, 'Key')],
  incinerator: [
    option('Reach in', { gold: 10, hp: -4 }),
    option('Rake the ashes', { loot: ['Heirloom', 'Gem'] }, 'Shovel'),
  ],
  kiln: [
    option('Chip it free', { gold: 5 }),
    option('Dig out a charm', { loot: ['Heirloom'], luck: 1 }, 'Shovel'),
    option('Wrap the shard', { loot: ['Heirloom'], hp: 8 }, 'Bandage'),
  ],
  mascot: [
    option('Search the suit', { gold: 10, hp: -4 }),
    option('Neutralize the venom', { loot: ['Heirloom', 'Trinket'] }, 'Antivenom'),
    option('Treat the burns', { loot: ['Heirloom'], hp: 12 }, 'Medicine'),
  ],
  booth: [
    ...boothServices,
    option('Consecrate', { sanity: 1, cleanse: true }, 'Holy Water'),
    option('Treat', { cleanse: true }, 'Medicine'),
  ],
  campfire: [
    option('Warm up', { hp: 8 }),
    option('Rekindle fire', { sanity: 1 }),
    option('Purify', { cleanse: true }),
  ],
  forge: [
    option('Reforge', { method: 'reforge', gold: -15 }),
    option('Melt', { method: 'melt', hp: -6 }),
    option('Reach into the flames', { gold: 15, hp: -8 }),
  ],
};
export function variantChecks(r, original, unavailable) {
  const { source, dice } = r.pending;
  if (r.bag) {
    const rows = interactions[source] ?? encounters[source];
    const choices = rows.map(({ name, effect, item }) => {
      const { silver, ...e } = effect;
      if (silver) e.gold = silver;
      if (source === 'dance' && e.target) {
        delete e.target;
        e.hp = -4;
      }
      if (source === 'detention' && e.afflict && !canAfflict(r)) {
        delete e.afflict;
        e.hp = -4;
      }
      if (e.loot?.includes('Trinket')) {
        const keys = Object.keys(trinkets);
        e.loot = [
          'Heirloom',
          keys[random([r.settings.seed, r.act, r.current, 'mascot'].join('/'))(keys.length)],
        ];
      }
      const blocked = item && !count(r, item) ? 'Missing ' + item : unavailable(r, e);
      return { ...option(name, e, item), blocked, used: blocked ? null : [] };
    });
    return { choices };
  }
  // Only newly opened sites have a checkAttribute field. Old saves with
  // multiple completed pools can still resolve their original rewards.
  const single = r.pending.checkAttribute !== undefined;
  const sizes = single ? poolSizes(r) : null;
  let rows = source === 'locker' ? original.slice(0, 2) : original;
  if (source === 'booth') rows = [...rows, ...boothServices];
  const choices = rows.map(({ name, effect }, i) => {
    const [attribute] = requirements[source][i] ?? [];
    const required = attribute ? r.settings[source + '-' + attribute] : 0;
    const pool = dice.filter((d) => d.attribute === attribute);
    const unrolled = single && attribute && !pool.length;
    const total = unrolled ? null : pool.reduce((n, d) => n + d.value, 0);
    if (effect.target) effect = { target: r.settings.risk };
    if (source === 'detention' && effect.afflict && !canAfflict(r)) effect = { hp: -4 };
    if (source === 'booth' && i === 1) name = 'Catch the bell';
    const impossible = (unrolled ? sizes[attribute] : pool.length) * 2 < required;
    const blocked = impossible ? 'Out of reach' : unavailable(r, effect);
    const used = !blocked && !unrolled && (!attribute || total >= required) ? [] : null;
    return {
      ...option(name, effect),
      attribute,
      required,
      total,
      impossible,
      blocked,
      used,
      ...(single && attribute
        ? { poolSize: unrolled ? sizes[attribute] : pool.length, selectable: !dice.length && !blocked }
        : {}),
    };
  });
  if (source === 'locker' && !single) {
    const lit = choices.filter((c) => c.used);
    return {
      choices: [
        {
          ...option('Collect', Object.assign({}, ...lit.map((c) => c.effect))),
          rewards: choices,
          used: lit.length ? [] : null,
        },
      ],
    };
  }
  return { choices };
}
