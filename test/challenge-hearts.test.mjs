import test from 'node:test';
import assert from 'node:assert/strict';
import { actions, step, restart, resumeSave, lobby, recipients } from '../challenge/run.mjs';
import {
  starters,
  classmates,
  content,
  soloCards,
  cardHearts,
  normalStarter,
} from '../challenge/unlocks.mjs';
import { character } from '../challenge/dice.mjs';
import { bonds } from '../challenge/bonds.mjs';
import { finish, short } from './challenge-fixture.mjs';

const act = (r, type, value) => step(r, { type, value });
const load = (r) => resumeSave(JSON.parse(JSON.stringify(r)));
const begin = (opts = {}) => act(lobby({ party: starters, ...opts }), 'start');
const cardsFor = (r, name) => Object.values(content(r, [name]).pool).flat();
test('Act II gives a single collectable gift on every path to the boss', () => {
  for (let i = 0; i < 32; i++) {
    const r = begin(short);
    assert.equal(
      r.rooms.some((d) => d.gift),
      false,
    );
    const boss = [...'eennn'].reduce((s, dir) => act(s, 'enter', dir), r);
    boss.settings = lobby({ seed: 'gifts-' + i }).settings;
    const next = finish(boss);
    assert.equal(next.bossEssence, 1);
    assert.equal(next.rooms.filter((d) => d.gift).length, 1);
    const seen = new Set([0]);
    for (const id of seen) {
      const room = next.rooms[id];
      assert.notEqual(room.kind, 'boss');
      for (const to of Object.values(room.exits)) if (!next.rooms[to].gift) seen.add(to);
    }
  }
});
test('Only active teammates can receive a banked gift, up to ten, even after save and reload', () => {
  const initial = lobby({ party: starters, unlocks: ['join-Ryan'] });
  const bank = load(act(act(initial, 'simulate', 'death-2'), 'bank'));
  assert.equal(bank.gifts, 1);
  assert.throws(() => act(bank, 'give', 'Stasi'));
  assert.throws(() => act(bank, 'exchangeGift'));
  const r = act(bank, 'start');
  assert.deepEqual(recipients(r), starters);
  assert.throws(() => act(r, 'give', 'Ryan'));
  assert.deepEqual(recipients(act(r, 'enter', 'e')), []);
  r.hearts.Stasi = 9;
  r.gifts = 2;
  const done = load(act(r, 'give', 'Stasi'));
  assert.equal(done.hearts.Stasi, 10);
  assert.equal(done.gifts, 1);
  assert.throws(() => act(done, 'give', 'Stasi'));
  const home = act(act(done, 'abandon'), 'lobby');
  assert.deepEqual(home.hearts, { Stasi: 10 });
  const trade = act(act(home, 'unlock', 'exchange'), 'exchangeGift');
  assert.equal(trade.gifts, 0);
  assert.equal(trade.fractals, home.fractals + 5);
  assert.throws(() => act(trade, 'exchangeGift'));
  assert.equal(trade.bossEssence, 1);
  assert.equal(trade.lifetimeEssence, 1);
});
test('Simulations allow one immediate choice for a full party, banking otherwise', () => {
  for (const [outcome, gifts, bosses] of [
    ['death-1', 0, 0],
    ['death-2', 1, 1],
    ['death-3', 1, 2],
    ['win', 1, 3],
  ]) {
    const s = load(act(lobby({ party: starters }), 'simulate', outcome));
    assert.deepEqual([s.gifts, s.bossEssence, s.lifetimeEssence], [gifts, bosses, bosses]);
    if (gifts) {
      const given = act(s, 'give', 'Hunter');
      assert.equal(given.hearts.Hunter, 1);
      assert.equal(given.gifts, 0);
      assert.throws(() => act(given, 'bank'));
    }
  }
  const maxed = lobby({ party: starters });
  maxed.hearts = Object.fromEntries(starters.map((n) => [n, 10]));
  const sim = act(maxed, 'simulate', 'win');
  assert.equal(sim.gifts, 1);
  assert.ok(!actions(sim).some((a) => a.type === 'give' || a.type === 'bank'));
  assert.deepEqual(recipients(act(lobby(), 'simulate', 'win')), []);
});
test('Each classmate earns four cards, four die faces and a choice of starter independently', () => {
  for (const name of classmates) {
    const unlocks = starters.includes(name) ? [] : ['join-' + name];
    const r = begin({ party: [name, ...starters.filter((n) => n !== name).slice(0, 2)], unlocks });
    r.gifts = 10;
    let run = r;
    for (let rank = 0; rank <= 10; rank++) {
      if (rank) run = act(run, 'give', name);
      const rewards = cardsFor(run, name);
      soloCards(name).forEach((key, i) => assert.equal(rewards.includes(key), rank >= cardHearts[i]));
      assert.equal(
        character(name, run).faces.filter(Boolean).length,
        2 + [2, 4, 7, 9].filter((t) => rank >= t).length,
      );
      assert.deepEqual(run.deck, r.deck);
      const home = restart(run);
      if (rank < 5) assert.throws(() => act(home, 'starter', name));
      else {
        const chosen = load(act(home, 'starter', name));
        assert.equal(content(chosen, [name]).starters.at(-1), bonds[name].starter);
        assert.equal(content(act(chosen, 'starter', name), [name]).starters.at(-1), normalStarter(name));
      }
    }
    for (const other of classmates.filter((n) => n !== name)) {
      assert.ok(!cardsFor(run, other).some((key) => soloCards(other).includes(key)));
    }
  }
});
test('Version 16 retains purchased perks and utility tiers without awarding hearts', () => {
  const r = lobby({
    party: starters,
    unlocks: ['join-Holleigh', 'utility-2', 'utility-3', 'capacity-2', 'capacity-3'],
    loadout: ['Fire', 'Hammer', 'Fire'],
  });
  r.version = 16;
  r.utility[0].faces = ['Fire', null, 'Fire', null, null, 'Fire'];
  r.utility[1].faces = Array(6).fill('Hammer');
  r.utility[2].faces = Array(6).fill('Hammer/Fire');
  const keys = soloCards('Stasi');
  r.unlocks.push('Stasi-2', 'card-Stasi-' + keys[3]);
  const migrated = load(r);
  assert.deepEqual(migrated.hearts, {});
  assert.equal(character('Stasi', migrated).faces.filter(Boolean).length, 4);
  assert.equal(character('Holleigh', migrated).faces.filter(Boolean).length, 2);
  assert.deepEqual(
    migrated.utility.map((d) => d.faces.filter(Boolean).length),
    [2, 4, 5],
  );
  assert.deepEqual(
    cardsFor(migrated, 'Stasi').filter((k) => keys.includes(k)),
    [keys[3]],
  );
  assert.ok(!cardsFor(migrated, 'Holleigh').includes(keys[3]));
  assert.throws(() => act(migrated, 'starter', 'Stasi'));
  assert.deepEqual(restart(load(migrated)).legacyRewards, migrated.legacyRewards);
});
