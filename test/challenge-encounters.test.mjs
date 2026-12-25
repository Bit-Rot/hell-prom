import test from 'node:test';
import assert from 'node:assert/strict';
import { lobby, step, actions, report, restart, resumeSave, cinderSite } from '../challenge/run.mjs';
import { classmates, starters } from '../challenge/unlocks.mjs';
import { character, die, fillSlots, roll, pool } from '../challenge/dice.mjs';
import { features, mysteries, encounters, cinderSites } from '../challenge/encounters.mjs';
import { distances } from '../challenge/floor.mjs';
import { afflictions, afflict, purify } from '../challenge/afflictions.mjs';
import { beginFight, preview } from '../challenge/combat.mjs';
import { encounterPanel } from '../challenge/ui.mjs';
import { describe } from '../challenge/card-ui.mjs';
const act = (r, type, value) => step(r, { type, value });
const load = (r) => resumeSave(JSON.parse(JSON.stringify(r)));
const run = (options = {}) => act(lobby({ party: starters, ...options }), 'start');
const can = (r, type, value) => actions(r).some((a) => a.type === type && a.value === value);
function event(name) {
  const r = run();
  r.hp = 32;
  r.silver = 30;
  Object.assign(r.rooms[1], { kind: 'mystery', event: name });
  return act(r, 'enter', 'e');
}
function check(name, row) {
  const r = features[name] ? run() : event(name);
  if (features[name]) {
    r.rooms[0][name] = true;
    r.pending = { type: 'check', source: name, frozen: [], slots: {} };
  }
  r.silver = 30;
  r.hp = 32;
  const { needs } = encounters[name][row];
  r.settings.autoSlot = false;
  r.pending.slots = {};
  r.utility = needs.map((label, i) => die('utility', label, 'utility-' + i));
  r.nextUtility = needs.length;
  r.pending.dice = pool(r).map(({ faces, family, ...d }) => ({ ...d, face: 0, value: faces[0] }));
  if ((name === 'gym' && row === 0) || (name === 'booth' && row === 0)) r.sanity[0].affliction = 'wrath';
  if ((name === 'dance' && row === 0) || (name === 'booth' && row === 1)) r.sanity.pop();
  return needs.reduce(
    (s, _, i) =>
      act(s, 'slot', (name === 'locker' && row === 2 ? i + '/0' : row + '/' + i) + '/utility-' + i),
    r,
  );
}

test('every mystery and feature outcome commits exact costs once, including after reload', () => {
  let mysteriesTested = 0;
  for (const [name, choices] of Object.entries(encounters))
    for (const [row, { needs, effect }] of choices.entries()) {
      const r = check(name, row);
      if (mysteries[name]) mysteriesTested++;
      assert.ok(can(r, 'accept', row), name + ' ' + row);
      let next = act(load(r), 'accept', row);
      if (effect.method) {
        assert.equal(next.silver, r.silver);
        assert.deepEqual(next.utility, r.utility);
        assert.deepEqual(act(next, 'back'), r);
        next = act(load(next), 'card', r.deck[0].id);
        if (effect.count === 2) {
          assert.deepEqual(next.deck, r.deck);
          assert.throws(() => act(next, 'card', r.deck[0].id));
          assert.deepEqual(act(next, 'back'), r);
          next = act(load(next), 'card', r.deck[1].id);
        }
        if (effect.method === 'melt') assert.equal(next.deck.length, r.deck.length - 1);
        else assert.equal(next.deck.filter((c) => c.up).length, effect.count ?? 1);
      }
      if (next.pending?.type === 'purify') {
        assert.deepEqual(act(next, 'back'), r);
        next = act(load(next), 'purify', 'sanity-0');
        assert.ok(!next.sanity[0].affliction);
      }
      if (effect.afflict) assert.equal(next.sanity.filter((d) => d.affliction).length, 1);
      if (effect.target) assert.equal(next.pending.source, name);
      else assert.equal(next.pending, null);
      if (features[name]) assert.ok(!can(next, name));
      assert.equal(next.hp, r.hp + (effect.hp ?? 0));
      assert.equal(next.silver, r.silver + (effect.silver ?? 0));
      assert.equal(next.luck, r.luck + (effect.luck ?? 0));
      assert.equal(next.cinder, effect.cinder ?? 0);
      assert.equal(next.metrics.utilityUsed, needs.length);
      assert.equal(next.utility.length, 0);
      assert.equal(next.sanity.length, Math.min(r.settings.sanity, r.sanity.length + (effect.sanity ?? 0)));
    }
  assert.equal(mysteriesTested, 19);
});
test('recovery checks still resolve at full HP and Sanity with no Afflictions', () => {
  for (const [name, choices] of Object.entries(encounters)) {
    for (const [row, { needs, effect }] of choices.entries()) {
      if (!(effect.hp > 0 || effect.sanity || effect.cleanse)) continue;
      const r = check(name, row);
      r.hp = r.settings.hp;
      r.sanity = run().sanity;
      const done = act(load(r), 'accept', row);
      assert.equal(done.pending, null, name);
      assert.equal(done.hp, r.hp + Math.min(0, effect.hp ?? 0));
      assert.deepEqual(done.sanity, r.sanity);
      assert.equal(done.metrics.utilityUsed, needs.length);
      assert.equal(done.silver, r.silver + (effect.silver ?? 0));
      assert.equal(done.luck, r.luck + (effect.luck ?? 0));
      if (features[name]) assert.ok(!can(done, name));
      if (effect.silver < 0) assert.ok(!can({ ...r, silver: 0 }, 'accept', row));
      if (effect.luck < 0) assert.ok(!can({ ...r, luck: 0 }, 'accept', row));
    }
  }
});

test('physical Hammer/Fire cannot supply two sockets, matching can reassign a flexible die', () => {
  const r = check('gym', 2);
  const p = r.pending;
  p.dice.find((d) => d.index === 0).value = 'Hammer/Fire';
  p.dice.find((d) => d.index === 1).value = 'Hammer';
  r.utility[0] = die('utility', 'Hammer', 'utility-0', 3);
  r.utility[1] = die('utility', 'Hammer', 'utility-1');
  const pair = p.dice.filter((d) => d.index != null);
  p.dice = pair;
  p.slots = {};
  r.party = [];
  fillSlots(p, encounters.gym);
  assert.deepEqual(p.slots, { '2/0': 'utility-1', '2/1': 'utility-0' });
  assert.equal(act(r, 'accept', 2).pending.type, 'smith');
  const partial = act(r, 'unslot', 'utility-1');
  assert.throws(() => act(partial, 'accept', 2));
  partial.pending.dice[1].value = null;
  assert.deepEqual(act(partial, 'reroll').pending.dice[0], p.dice[0]);
  r.silver = 14;
  assert.ok(!can(r, 'accept', 2));
});
test('zero Luck, fatal costs and no clean dice leave a valid mandatory choice', () => {
  const r = event('detention');
  for (const d of r.sanity) d.affliction = 'envy';
  assert.equal(act(r, 'accept', 2).hp, r.hp - 4);
  const dark = event('darkroom');
  dark.hp = 3;
  dark.luck = 0;
  assert.throws(() => act(dark, 'accept', 2));
  assert.equal(act(dark, 'accept', 3).status, 'hp');
  assert.doesNotMatch(encounterPanel(dark), /Lethal/);
  const dance = event('dance');
  dance.sanity.pop();
  const doomed = act(dance, 'accept', 3);
  assert.equal(act(doomed, 'accept', 1).status, 'sanity');
});
test('Cinder remains available at full stats and survives death. Reopening never refreshes the dice', () => {
  for (const name of cinderSites)
    for (const i of [0, 1]) {
      const r = check(name, i);
      r.hp = r.settings.hp;
      const left = act(r, 'leave');
      const again = act(load(left), name);
      assert.deepEqual(again.pending.dice, r.pending.dice);
      assert.equal(again.rolls, r.rolls);
      const won = act(again, 'accept', i);
      assert.equal(act(act(won, 'abandon'), 'lobby').cinder, 1);
      assert.ok(!can(won, name));
      left.utility = [];
      const spent = act(load(left), name);
      assert.ok(!spent.pending.dice.some((d) => d.index != null));
      assert.deepEqual(spent.pending.slots, {});
      assert.throws(() => act(spent, 'accept', i));
      assert.equal(act(spent, 'finishAttempt').cinder, 0);
    }
});
test('Booth payment is exclusive with a free attempt and targets the selected die', () => {
  const r = run();
  r.rooms[0].booth = true;
  r.silver = 15;
  for (const row of [0, 1]) {
    const paid = act(act(r, 'booth'), 'service', row);
    assert.equal(paid.silver, 0);
    assert.deepEqual(paid.sanity, r.sanity);
    assert.equal(paid.pending, null);
    assert.ok(!can(paid, 'booth'));
    assert.ok(!can(act({ ...r, silver: 14 }, 'booth'), 'service', row));
  }
  r.sanity[0].affliction = 'sloth';
  r.sanity[1].affliction = 'wrath';
  const booth = act(r, 'booth');
  assert.deepEqual(
    report(booth).pending.services.map((s) => s.available),
    [true, true],
  );
  const pick = act(booth, 'service', 0);
  assert.deepEqual(act(pick, 'back'), booth);
  const done = act(pick, 'purify', 'sanity-1');
  assert.equal(done.silver, 0);
  assert.equal(done.sanity[0].affliction, 'sloth');
  assert.ok(!done.sanity[1].affliction);
  assert.ok(!can(done, 'booth'));
  const returned = act(act(act(booth, 'roll'), 'leave'), 'booth');
  assert.ok(!can(returned, 'service', 0));
  r.sanity.pop();
  assert.equal(act(act(r, 'booth'), 'service', 1).sanity.length, 2);
});
test('shop cleansing charges once and leaves the other die afflicted', () => {
  const entry = run();
  entry.unlocks.push('shop', 'shop-cleanse');
  entry.rooms[1].kind = 'shop';
  const r = act(entry, 'enter', 'e');
  r.silver = 30;
  r.sanity[0].affliction = 'lust';
  r.sanity[1].affliction = 'wrath';
  assert.equal(report(r).afflictions[1].name, 'Wrath');
  const next = act(r, 'cleanse', 'sanity-1');
  assert.equal(next.silver, 15);
  assert.equal(next.sanity[0].affliction, 'lust');
  assert.ok(!next.sanity[1].affliction);
  assert.ok(!can(next, 'cleanse', 'sanity-1'));
  assert.ok(can(next, 'cleanse', 'sanity-0'));
});
test('all 120 trios have a matching symbol and one deterministic opportunity per floor', () => {
  let count = 0;
  for (let i = 0; i < 8; i++)
    for (let j = i + 1; j < 9; j++)
      for (let k = j + 1; k < 10; k++) {
        const party = [classmates[i], classmates[j], classmates[k]];
        const r = run({ party, unlocks: party.map((n) => 'join-' + n), seed: 'opportunity' + count++ });
        const site = cinderSite(r);
        const rooms = r.rooms.filter((d) => cinderSites.some((key) => d[key]));
        assert.equal(rooms.length, 1);
        assert.ok(rooms[0][site]);
        assert.ok(distances(r.rooms)[rooms[0].id] <= 3);
        assert.ok(
          encounters[site].some((o) => party.some((n) => character(n, r).faces.includes(o.needs[0]))),
        );
        assert.equal(r.rooms.filter((d) => d.locker || d.booth).length, 1);
        assert.equal(new Set(r.rooms.filter((d) => d.event).map((d) => d.event)).size, 3);
        assert.ok(!report(r).rooms.some((d) => d.feature));
      }
  assert.equal(count, 120);
});
test('version 17 imports retain purchases and pending rolls, reset clears new progress', () => {
  const r = event('forge');
  r.version = 17;
  r.unlocks = ['shop', 'shop-stock'];
  delete r.cinder;
  const migrated = load(r);
  assert.deepEqual(migrated.pending, r.pending);
  assert.equal(migrated.cinder, 0);
  assert.deepEqual(restart(migrated).unlocks, r.unlocks);
  const funded = { ...lobby(), fractals: 30, cinder: 2 };
  const bought = act(funded, 'unlock', 'utility-2');
  assert.deepEqual([bought.fractals, bought.cinder], [10, 0]);
  assert.throws(() => act(bought, 'unlock', 'utility-2'));
  assert.throws(() => act({ ...funded, cinder: 1 }, 'unlock', 'utility-2'));
  assert.equal(lobby().cinder, 0);
});

function sanity(kinds) {
  const r = run({ freeze: 2, sanity: kinds.length });
  r.pending = { source: 'boss', type: 'check', frozen: [], slots: {}, target: 1 };
  r.silver = 15;
  kinds.forEach((k, i) => (r.sanity[i].affliction = k));
  roll(r);
  return r;
}
test('a saved boss preview with only Pride can still resolve a failed check', () => {
  const r = sanity(['pride', 'pride']);
  delete r.pending.dice;
  const check = act(load(r), 'roll');
  assert.deepEqual(check.pending.dice, []);
  assert.ok(!can(check, 'accept', 0));
  assert.equal(act(check, 'accept', 1).sanity.length, 1);
});
test('Pride is excluded and lost first, Lust and Gluttony cannot be frozen', () => {
  const r = sanity(['pride', 'lust', 'gluttony']);
  assert.deepEqual(
    r.pending.dice.map((d) => d.id),
    ['sanity-1', 'sanity-2'],
  );
  r.pending.target = 2;
  r.pending.dice.forEach((d) => (d.value = 0));
  assert.ok(!actions(r).some((a) => a.type === 'freeze'));
  const rerolled = act(load(r), 'reroll');
  assert.deepEqual(rerolled.pending.dice[0], r.pending.dice[0]);
  const lost = act(r, 'accept', 1);
  assert.deepEqual(
    lost.sanity.map((d) => d.id),
    ['sanity-1', 'sanity-2'],
  );
  const room = act(lost, 'continue');
  room.rooms[0].rest = true;
  const restored = act(act(room, 'rest'), 'restore', 'sanity');
  assert.equal(new Set(restored.sanity.map((d) => d.id)).size, 3);
});
test('Wrath, Greed, Envy and Sloth fire only on commitment. Envy restores the original physical face', () => {
  const r = sanity(['wrath', 'greed', 'envy', 'sloth', 'lust']);
  r.pending.dice[2].face = 4;
  r.pending.dice[2].value = 2;
  r.pending.target = 20;
  const next = act(load(r), 'accept', 1);
  assert.equal(next.hp, r.hp - 2);
  assert.equal(next.silver, 5);
  assert.equal(next.sanity[2].faces[4], 0);
  assert.deepEqual(next.sanity[2].blanked, [4]);
  assert.ok(!next.sanity[3].affliction);
  assert.equal(next.deck.at(-1).key, 'lethargy');
  purify(next.sanity[2]);
  assert.deepEqual(next.sanity[2].faces, r.sanity[2].faces);
  const fatal = sanity(['wrath']);
  fatal.hp = 2;
  fatal.pending.dice[0].value = 2;
  assert.equal(act(fatal, 'accept', 0).status, 'hp');
});
test('Lethargy accepts one die and removes only its own copy from the run', () => {
  const r = sanity(['sloth', 'lust']);
  r.pending.target = 10;
  const next = act(r, 'accept', 1);
  const card = next.deck.at(-1);
  assert.equal(preview(card).name, 'Lethargy');
  assert.equal(describe(card).slots[0].label, 'Any');
  beginFight(next, 'combat');
  const b = next.pending.combat.battle;
  b.hand[0] = { ...card, statuses: [], sockets: [[]], progress: [0] };
  b.draw = b.draw.filter((c) => c.id !== card.id);
  const done = act(
    act(next, 'combat', 'place:' + b.dice[0].id + ':' + card.id + ':0'),
    'combat',
    'play:' + card.id,
  );
  assert.ok(!done.deck.some((c) => c.id === card.id));
  assert.equal(done.deck.length, r.deck.length);
});
test('random afflictions respect freeze settings and always leave a usable die', () => {
  const r = run();
  const seen = new Set();
  for (let i = 0; i < 150; i++) {
    const fresh = structuredClone(r);
    fresh.settings.seed = String(i);
    afflict(fresh);
    afflict(fresh);
    for (const d of fresh.sanity) seen.add(d.affliction);
    assert.ok(fresh.sanity.some((d) => d.affliction !== 'pride'));
  }
  assert.deepEqual(
    [...seen].sort(),
    Object.keys(afflictions)
      .filter((k) => k !== 'gluttony')
      .sort(),
  );
});
