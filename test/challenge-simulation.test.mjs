import assert from 'node:assert/strict';
import test from 'node:test';
import { character, die } from '../challenge/dice.mjs';
import { affordable, cost, normalizeUnlocks, offered, unlocks } from '../challenge/unlocks.mjs';
import { cinderChance, matchingFaces, simulateCinder } from '../challenge/simulation.mjs';

test('the eleven priced unlocks use Fractals, Cinder and lifetime Essence independently', () => {
  const expected = {
    'plot-1': [5, 0, 0],
    shop: [8, 0, 0],
    'capacity-2': [10, 0, 0],
    'sanity-3': [20, 0, 0],
    'shop-discount': [10, 1, 0],
    'utility-2': [20, 2, 0],
    'shop-stock': [25, 3, 0],
    'plot-3': [35, 4, 0],
    'shop-cleanse': [30, 3, 1],
    'sanity-4': [60, 0, 1],
    'utility-3': [80, 8, 3],
  };
  for (const { id } of unlocks) {
    const [fractals, cinder, essence] = expected[id] ?? [0, 0, 0];
    assert.deepEqual(cost(id), { fractals, cinder, essence }, id);
    const funds = { fractals, cinder, lifetimeEssence: essence, bossEssence: 0 };
    assert.ok(affordable(funds, id));
    for (const key of ['fractals', 'cinder', 'lifetimeEssence']) {
      if (funds[key]) assert.ok(!affordable({ ...funds, [key]: funds[key] - 1, bossEssence: 9 }, id));
    }
  }
});

test('offers require prerequisites and lifetime Essence but preserve purchases from older profiles', () => {
  const visible = (r) => offered(r).some(({ id }) => id === 'utility-3');
  const r = { unlocks: [], lifetimeEssence: 3, fractals: 0, cinder: 0 };
  assert.ok(!visible(r));
  r.unlocks.push('utility-2');
  assert.ok(visible(r));
  r.lifetimeEssence = 2;
  assert.ok(!visible(r));
  const ids = ['utility-2', 'utility-3', 'shop', 'shop-cleanse', 'sanity-3', 'sanity-4'];
  const legacy = { unlocks: normalizeUnlocks(ids) };
  assert.deepEqual(legacy.unlocks, ids);
  for (const id of ids) assert.ok(offered(legacy).some((u) => u.id === id));
});

const utility = (label, level = 1) => die('utility', label, label + '-' + level, level);
const approx = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12);
function setup(party, dice, luck, ...rolls) {
  const r = { party, utility: dice, cinder: 0 };
  const random = (n) => {
    assert.equal(n, 6);
    assert.ok(rolls.length, 'unexpected roll');
    return rolls.shift();
  };
  return { r, context: { utility: [...dice], luck, random }, rolls };
}

test('physical face odds include heart upgrades, original tiers and each dual face just once', () => {
  const dice = [character('Stasi'), utility('Fire')];
  approx(cinderChance(dice, 'kiln'), 4 / 9);
  approx(cinderChance(dice, 'kiln', 1), 56 / 81);
  assert.equal(cinderChance(dice, 'mascot', 3), 0);
  assert.equal(cinderChance([], 'incinerator', 3), 0);
  assert.equal(matchingFaces(character('Caleb', { hearts: { Caleb: 4 } }), 'kiln'), 4);
  assert.equal(matchingFaces(utility('Hammer'), 'incinerator'), 2);
  assert.equal(matchingFaces(utility('Hammer', 2), 'incinerator'), 4);
  assert.equal(matchingFaces(utility('Hammer', 3), 'incinerator'), 5);
  assert.equal(matchingFaces(utility('Hammer', 3), 'kiln'), 5);
  assert.equal(matchingFaces({ faces: ['Fire/Pick', null, null, null, null, null] }, 'kiln'), 1);
});

test('sampled outcomes agree with the free roll and one shared reroll probabilities', () => {
  let free = 0,
    total = 0;
  for (let i = 0; i < 6 ** 4; i++) {
    const faces = [0, 1, 2, 3].map((j) => Math.floor(i / 6 ** j) % 6);
    const { r, context, rolls } = setup(['Stasi'], [utility('Pick')], 1, ...faces);
    simulateCinder(r, 'kiln', context);
    if (rolls.length === 2) free += r.cinder;
    total += r.cinder;
    assert.equal(context.luck, rolls.length / 2);
  }
  approx(free / 6 ** 4, 4 / 9);
  approx(total / 6 ** 4, 56 / 81);
});

test('only matching faces roll and only a committed success can consume one Utility Die', () => {
  const { r, context } = setup(['Talia'], [utility('Hammer')], 1, 1, 1);
  simulateCinder(r, 'kiln', context);
  assert.equal(context.luck, 1);
  simulateCinder(r, 'incinerator', context);
  assert.equal(context.luck, 0);
  assert.equal(r.cinder, 0);
  assert.deepEqual(context.utility, r.utility);
});

test('a matching reusable face beats any Utility Die and Kiln Luck carries into the next check', () => {
  const { r, context } = setup(['Shaun'], [utility('Hammer', 3)], 0, 1, 0, 1, 0);
  simulateCinder(r, 'kiln', context);
  assert.equal(r.cinder, 1);
  assert.equal(context.luck, 1);
  assert.deepEqual(context.utility, r.utility);
  simulateCinder(r, 'incinerator', context);
  assert.equal(r.cinder, 2);
  assert.equal(context.luck, 0);
  assert.deepEqual(context.utility, []);
  simulateCinder(r, 'incinerator', context);
  assert.equal(r.cinder, 2);
  assert.equal(r.utility.length, 1);
});

test('a party is optional and the cheapest successful physical die is spent first', () => {
  const dice = [utility('Heal', 3), utility('Mask', 2), utility('Eye')];
  const { r, context } = setup([], dice, 2, 0, 0, 0, 0, 0, 1, 1, 0);
  for (let i = 1; i <= 3; i++) {
    simulateCinder(r, 'mascot', context);
    assert.equal(r.cinder, i);
    assert.deepEqual(context.utility, dice.slice(0, 3 - i));
  }
  assert.equal(context.luck, 0);
});

test('other features never pay and equal reusable hits favor Luck without spending a die', () => {
  const { r, context } = setup(['Stasi', 'Shaun'], [utility('Pick')], 1, 1, 1, 0);
  for (const feature of ['locker', 'detention', 'forge']) simulateCinder(r, feature, context);
  assert.equal(r.cinder, 0);
  assert.equal(context.luck, 1);
  simulateCinder(r, 'kiln', context);
  assert.equal(r.cinder, 1);
  assert.equal(context.luck, 2);
  assert.deepEqual(context.utility, r.utility);
});
