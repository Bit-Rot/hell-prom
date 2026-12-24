import { allHearts } from './challenge-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { actions, step, restart, resumeSave, lobby } from '../challenge/run.mjs';
import {
  offered,
  unlocks,
  starters,
  classmates,
  galleryKeys,
  capacity,
  content,
} from '../challenge/unlocks.mjs';
import { character, matches, owned, pairs, utilityDie } from '../challenge/dice.mjs';
import { faceTiles } from '../challenge/die-material.mjs';
import { symbols } from '../challenge/atlas.mjs';
import { definitions, progression, depart, encounterPanel, settingsView } from '../challenge/ui.mjs';
import { playableCharacters, pairUnlocks } from '../roster.mjs';
import { sourceId } from '../challenge/unlocks.mjs';

const act = (r, type, value) => step(r, { type, value });
const funded = (r) => ({ ...r, fractals: 305, cinder: 21, lifetimeEssence: 3 });
const grant = (r, ...ids) => ids.reduce((s, id) => act(s, 'unlock', id), r);
const start = (...ids) => act(grant(funded(lobby({ party: starters })), ...ids), 'start');
const roundTrip = (r) => resumeSave(JSON.parse(JSON.stringify(r)));
const all = unlocks.map((u) => u.id);
test('new saves hide locked features, enforce prices and prerequisites and retain unlocks', () => {
  const r = lobby();
  assert.equal(capacity(r), 1);
  assert.equal(r.settings.sanity, 2);
  assert.deepEqual(
    actions(r)
      .filter((a) => a.type === 'select')
      .map((a) => a.value),
    starters,
  );
  assert.doesNotMatch(depart(r), /Ryan|Holleigh/);
  assert.doesNotMatch(settingsView(r.settings, r), /name="shop"/);
  assert.throws(() => act(r, 'select', 'Ryan'));
  assert.throws(() => act(act(r, 'buy', 'Hammer'), 'buy', 'Fire'));
  assert.throws(() => act(r, 'plant', 0));
  for (const id of [
    'shop-stock',
    'shop-cleanse',
    'plot-2',
    'Ryan-2',
    'Stasi-3',
    'capacity-3',
    'utility-3',
    'sanity-5',
  ]) {
    assert.throws(() => grant(r, id));
    assert.ok(!offered(r).some((u) => u.id === id));
  }
  assert.throws(() => grant(r, 'shop'));
  const shop = grant(funded(r), 'shop');
  assert.match(progression(shop, false, 'All'), /Traveling shop/);
  assert.doesNotMatch(progression(shop, true, 'All'), /Traveling shop/);
  assert.match(progression(shop, true, 'All'), /Affliction removal/);
  assert.throws(() => grant(shop, 'shop'));
  assert.equal(new Set(all).size, 140);
  const full = grant(funded(r), ...all);
  assert.equal(full.cinder, 0);
  assert.equal(full.lifetimeEssence, 3);
  assert.equal(full.fractals, 2);
  assert.equal(capacity(full), 4);
  assert.equal(full.plots.length, 4);
  assert.equal(full.settings.sanity, 5);
  assert.equal(actions(full).filter((a) => a.type === 'unlock').length, 0);
  assert.equal(galleryKeys(full).size, 73);
  assert.equal(galleryKeys({ ...full, hearts: allHearts }).size, 93);
  assert.deepEqual(roundTrip(full), full);
  assert.deepEqual(restart(full).unlocks, full.unlocks);
  assert.deepEqual(lobby(), r);
});
test('all party compositions can start, including paired copies with distinct card unlocks', () => {
  const copies = { Holleigh: 'Stasi', Wendy: 'Mirlande', Nidal: 'Hunter', Shaun: 'Ryan', Caleb: 'Talia' };
  for (const [copy, name] of Object.entries(copies)) assert.equal(sourceId(copy), sourceId(name));
  const full = lobby({ unlocks: all });
  let trios = 0;
  for (let i = 0; i < 8; i++)
    for (let j = i + 1; j < 9; j++)
      for (let k = j + 1; k < 10; k++) {
        const party = [classmates[i], classmates[j], classmates[k]];
        const run = act({ ...full, party }, 'start');
        const ids = party.map(sourceId);
        const expected = ids.map((id) => playableCharacters[id].starter).sort();
        assert.deepEqual(
          run.deck
            .slice(-3)
            .map((c) => c.key)
            .sort(),
          expected,
        );
        const keys = Object.values(content(run).pool).flat();
        assert.equal(new Set(keys).size, keys.length);
        for (const pair of pairUnlocks)
          if (pair.ids.every((id) => ids.includes(id)))
            for (const key of pair.cards) assert.ok(keys.includes(key));
        trios++;
      }
  assert.equal(trios, 120);
  const rewards = unlocks.filter((u) => u.reward);
  assert.equal(rewards.filter((u) => u.reward.owners.length === 1).length, 0);
  for (const {
    id,
    reward: { key, owners },
  } of rewards) {
    const joined = grant(lobby(), ...owners.filter((n) => !starters.includes(n)).map((n) => 'join-' + n));
    const contains = (state, party) => Object.values(content(state, party).pool).flat().includes(key);
    assert.equal(contains(joined, owners), false);
    const learned = grant(joined, id);
    assert.equal(contains(learned, owners), true);
    for (const n of owners)
      assert.equal(
        contains(
          learned,
          owners.filter((o) => o !== n),
        ),
        false,
      );
    const alternate = owners.map((n) => copies[n] ?? Object.keys(copies).find((c) => copies[c] === n));
    assert.equal(contains(learned, alternate), false);
  }
});
test('Fractals persist without double-credit after every ending and on a new seed', () => {
  const run = start('join-Ryan', 'plot-1');
  run.fractals = 37;
  run.silver = 55;
  run.utility = [utilityDie(run, 'Rope', 'utility-0')];
  for (const status of ['hp', 'sanity', 'won', 'abandoned']) {
    const back = act(roundTrip({ ...run, status }), 'lobby');
    assert.equal(back.fractals, 37);
    assert.equal(back.silver, 0);
    assert.equal(back.utility.length, status === 'won' ? 1 : 0);
    assert.deepEqual(back.unlocks, run.unlocks);
    assert.equal(restart(back, { ...back.settings, seed: 'next' }).fractals, 37);
    assert.deepEqual(roundTrip(back), back);
  }
  assert.equal(act(act(run, 'abandon'), 'lobby').fractals, 37);
  const legacy = { ...run, version: 15 };
  delete legacy.plots;
  delete legacy.unlocks;
  legacy.settings.sanity = 4;
  const back = act(act(roundTrip(legacy), 'abandon'), 'lobby');
  assert.equal(back.settings.sanity, 2);
  assert.equal(back.fractals, 37);
});
test('shop upgrades independently control stock, purchase price and curse removal', () => {
  assert.equal(
    start().rooms.some((room) => room.kind === 'shop'),
    false,
  );
  function visit(...ids) {
    const r = start('shop', ...ids);
    assert.ok(r.rooms.some((room) => room.kind === 'shop'));
    r.silver = 200;
    r.deck[0].obstruction = 'curse';
    r.rooms[1].kind = 'shop';
    return act(r, 'enter', 'e');
  }
  const basic = visit();
  assert.equal(basic.pending.offers.length, 3);
  assert.ok(basic.pending.offers.every((o) => o.cost >= 50 && !o.original));
  assert.doesNotMatch(encounterPanel(basic), /Remove an Affliction/);
  assert.throws(() => act(basic, 'cleanse'));
  const upgraded = visit('utility-2', 'utility-3');
  assert.equal(
    new Set(upgraded.pending.diceStock.map((label) => utilityDie(upgraded, label, 'd').faces[0])).size,
    3,
  );
  const store = roundTrip(visit('shop-stock', 'shop-discount', 'shop-cleanse'));
  assert.equal(store.pending.offers.length, 4);
  const sales = store.pending.offers.filter((o) => o.original);
  assert.equal(sales.length, 1);
  const sale = sales[0];
  assert.equal(sale.cost, Math.floor(sale.original / 2));
  assert.equal(act(store, 'buyCard', sale.key).silver, 200 - sale.cost);
  assert.match(encounterPanel(store), /Remove an Affliction/);
  assert.ok(!act(store, 'cleanse').deck[0].obstruction);
});
test('lobby tiers add stock and charge for the selected die without upgrading other copies', () => {
  const buys = (r) =>
    actions(r)
      .filter((a) => a.type === 'buy')
      .map((a) => a.value);
  let r = grant(funded(lobby()), 'capacity-2', 'capacity-3');
  r.fractals = 109;
  assert.equal(buys(r).length, 10);
  assert.throws(() => act(r, 'buy', '2:Hammer'));
  r = grant(r, 'utility-2');
  assert.equal(buys(r).length, 20);
  assert.throws(() => act(r, 'buy', '3:Hammer'));
  r = grant(r, 'utility-3');
  assert.equal(new Set(buys(r)).size, 25);
  for (const [balance, count] of [
    [0, 0],
    [1, 10],
    [2, 10],
    [3, 20],
    [4, 20],
    [5, 25],
  ]) {
    assert.equal(buys({ ...r, fractals: balance }).length, count);
  }
  assert.throws(() => act({ ...r, fractals: 4 }, 'buy', '3:Hammer'));
  assert.throws(() => act(r, 'buy', '3:Fire'));
  for (const [value, balance] of [
    ['3:Hammer', 4],
    ['2:Hammer', 1],
    ['Hammer', 0],
  ]) {
    const preview = definitions(r).get('stock-' + value);
    r = roundTrip(act(r, 'buy', value));
    assert.equal(r.fractals, balance);
    assert.deepEqual(r.utility.at(-1).faces, preview.faces);
  }
  assert.deepEqual(
    r.utility.map((d) => d.faces.filter(Boolean).length),
    [5, 4, 2],
  );
  assert.equal(r.utility[0].faces[0], 'Hammer/Fire');
  assert.deepEqual(buys({ ...r, fractals: 99 }), []);
});

test('a dual die renders both symbols, slots into either choice and spends once', () => {
  const r = start('utility-2', 'utility-3');
  assert.equal(utilityDie(lobby(), 'Hammer', 'a').faces.filter(Boolean).length, 2);
  assert.deepEqual(
    utilityDie(grant(funded(lobby()), 'utility-2'), 'Hammer', 'b').faces.filter(Boolean),
    Array(4).fill('Hammer'),
  );
  for (const pair of pairs) {
    const d = utilityDie(r, pair.split('/')[0], 'utility-0');
    assert.equal(faceTiles(d).filter((i) => symbols[i] === pair).length, 5);
    assert.ok(pair.split('/').every((need) => matches(pair, need)));
  }
  r.settings.autoSlot = false;
  r.utility = [utilityDie(r, 'Hammer', 'utility-0')];
  r.rooms[1].kind = 'mystery';
  r.rooms[1].event = 'forge';
  const check = roundTrip(act(r, 'enter', 'e'));
  for (const row of [0, 1]) {
    const slotted = act(check, 'slot', row + '/0/utility-0');
    const select = act(slotted, 'accept', row);
    const card = actions(select).find((a) => a.type === 'card');
    const done = step(select, card);
    assert.equal(done.utility.length, 0);
    assert.equal(done.metrics.utilityUsed, 1);
  }
});
test('all ten Character Dice add two repeats and then two Arcane faces', () => {
  const arcane = [
    'Enchantment',
    'Angelic',
    'Demonic',
    'Enchantment',
    'Divination',
    'Illusion',
    'Illusion',
    'Divination',
    'Angelic',
    'Demonic',
  ];
  for (const [i, name] of classmates.entries()) {
    const r = starters.includes(name) ? lobby() : grant(lobby(), 'join-' + name);
    const [a, b] = character(name, r).faces;
    const second = { ...r, hearts: { [name]: 4 } },
      third = { ...r, hearts: { [name]: 9 } };
    assert.deepEqual(character(name, second).faces, [a, b, a, b, null, null]);
    assert.deepEqual(character(name, third).faces, [a, b, a, b, arcane[i], arcane[i]]);
  }
  const run = start();
  run.hearts.Stasi = 9;
  assert.deepEqual(owned(run)[0], character('Stasi', run));
});
test('plots grow only on first visits and respect inventory limits', () => {
  let r = grant(funded(lobby({ party: starters })), 'plot-1', 'plot-2');
  r = act(act(r, 'plant', 0), 'plant', 1);
  r = act(r, 'start');
  for (const room of r.rooms)
    if (room.id && room.kind !== 'boss') {
      room.kind = 'empty';
      delete room.event;
    }
  r = act(r, 'enter', 'e');
  r = act(act(r, 'travel', 0), 'travel', 1);
  assert.equal(r.plots[0].age, 1);
  assert.throws(() => act(r, 'harvest', 0));
  r = act(act(r, 'abandon'), 'lobby');
  r = act(r, 'simulate', 'death-1');
  r = act(roundTrip(r), 'harvest', 0);
  assert.equal(r.plots[0], null);
  assert.equal(r.utility.length, 1);
  assert.throws(() => act(r, 'harvest', 1));
});
