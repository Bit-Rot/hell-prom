import test from 'node:test';
import assert from 'node:assert/strict';
import {
  floor,
  configure,
  distances,
  doorway,
  route,
  validLayout,
  mundane,
  arcane,
  emptyCount,
  rules,
} from '../challenge/floor.mjs';
import {
  actions,
  step,
  lobby,
  report,
  threshold,
  utility,
  resumeSave,
  destination,
} from '../challenge/run.mjs';
import { names, cast, outcomes, owned } from '../challenge/dice.mjs';
import { ExperimentSession, replayExperiment } from '../tools/playtest-experiments.mjs';

const party = ['Holleigh', 'Ryan', 'Talia'];
const act = (r, type, value) => step(r, { type, value });
const start = (options = {}) => act(lobby({ party, ...options }), 'start');
const short = { seed: 'short', rooms: 4, combat: 0, rest: 0, mystery: 0, shop: 0, treasure: 0, threshold: 4 };
test('generated acts are reproducible, traversable and respect budgets', () => {
  const shapes = new Set();
  let branches = 0,
    loops = 0;
  for (let i = 0; i < 300; i++) {
    const s = configure({
      seed: 'layout-' + i,
      acts: [{}, { rooms: 60, crates: 60 }, { rooms: 13, crates: 0 }],
    });
    for (let act = 0; act < 3; act++) {
      const a = rules(s, act),
        rooms = floor(s, act);
      assert.deepEqual(floor(s, act), rooms);
      assert.equal(rooms.length, a.rooms + 2);
      const paths = distances(rooms);
      assert.ok(validLayout(rooms));
      if (rooms.some((r) => Object.keys(r.exits).some((d) => d.length > 1))) branches++;
      if (rooms.reduce((n, r) => n + Object.keys(r.exits).length, 0) >= rooms.length * 2) loops++;
      const cells = new Set();
      for (const { x, y, w, h } of rooms) {
        shapes.add(w + 'x' + h);
        for (let i = x; i < x + w; i++)
          for (let j = y; j < y + h; j++) {
            assert.ok(!cells.has(i + ',' + j));
            cells.add(i + ',' + j);
          }
      }
      assert.equal(Object.keys(paths).length, rooms.length);
      assert.equal(new Set(rooms.map((r) => [r.x, r.y].join(','))).size, rooms.length);
      assert.equal(rooms.filter((r) => r.crate).length, a.crates);
      for (const k of ['combat', 'mystery', 'rest', 'shop', 'treasure', 'empty', 'boss', 'entrance']) {
        assert.equal(rooms.filter((r) => r.kind === k).length, k === 'empty' ? emptyCount(a) : (a[k] ?? 1));
      }
      for (const r of rooms) {
        if (r.kind === 'boss') {
          assert.ok(paths[r.id] >= 5);
          assert.deepEqual(Object.keys(r.exits), ['s']);
        }
        for (const [d, id] of Object.entries(r.exits)) {
          const b = rooms[id];
          const opposite = Object.keys(b.exits).find((k) => b.exits[k] === r.id);
          assert.deepEqual(doorway(r, d), doorway(b, opposite));
          assert.ok([0.25, 0.5, 0.75].includes(r.offsets[d]));
          assert.ok(Object.values(b.exits).includes(r.id));
        }
      }
    }
  }
  assert.deepEqual([...shapes].sort(), ['1x1', '1x2', '2x1', '2x2']);
  assert.ok(branches > 100 && loops > 100);
  assert.notDeepEqual(floor(configure(), 0), floor(configure(), 1));
});
test('reject invalid budgets and impossible end states', () => {
  for (const patch of [
    { rooms: 3 },
    { rooms: 14, combat: 15 },
    { crates: 16 },
    { threshold: 50 },
    { freeze: 4 },
    { luck: -1 },
    { acts: [{}, {}, { rest: 16 }] },
  ])
    assert.throws(() => configure(patch));
});
test('vendor purchases are final, distinct and capped; characters can be deselected', () => {
  let r = lobby();
  assert.equal(names.length, 10);
  assert.equal(utility.length, 15);
  assert.equal(mundane.length, 10);
  for (const face of mundane) assert.equal(act(r, 'buy', face).utility[0].label, face);
  for (const face of arcane) assert.throws(() => act(r, 'buy', face));
  for (const name of party) r = act(act(r, 'select', name), 'buy', 'Hammer');
  assert.throws(() => act(r, 'select', 'Hunter'));
  assert.throws(() => act(r, 'buy', 'Fire'));
  assert.throws(() => act(act(r, 'select', 'Ryan'), 'start'));
  assert.throws(() => act(r, 'remove', 1));
  assert.equal(new Set(r.utility.map((d) => d.id)).size, 3);
  assert.deepEqual(owned(r), r.utility);
  const run = act(r, 'start');
  assert.equal(run.party.length, 3);
  assert.deepEqual(
    run.utility.map((d) => d.label),
    ['Hammer', 'Hammer', 'Hammer'],
  );
  assert.deepEqual(
    owned(run).map((d) => d.family),
    [...Array(3).fill('utility'), ...Array(3).fill('character'), ...Array(4).fill('sanity')],
  );
  assert.equal(cast.Hunter[0], 'Constitution');
  assert.throws(() => act(run, 'buy', 'Fire'));
  assert.equal(report(run).rooms.length, 1);
  assert.ok(report(run).doors.every((d) => d.name === 'Unknown room'));
});
test('fixed short fixture completes three floors with persistent health and one boss per floor', () => {
  let r = start(short);
  for (const path of ['eennn', 'nnwwn', 'nwwnn']) {
    for (const d of path) r = act(r, 'enter', d);
    assert.equal(r.pending.kind, 'boss');
    r = act(r, 'fight');
  }
  assert.equal(r.hp, 18);
  assert.equal(r.status, 'won');
  assert.equal(r.metrics.rooms, 12);
  assert.equal(r.metrics.bossAttempts, 3);
  assert.deepEqual(act(r, 'lobby'), lobby(short));
});
test('boss check failure closes the door, retries cost dice, revisits never reduce the threshold', () => {
  let r = start({ ...short, threshold: 6, sanity: 2 });
  for (const d of 'eenn') r = act(r, 'enter', d);
  assert.equal(threshold(r), 2);
  r = act(act(r, 'travel', 0), 'travel', 4);
  assert.equal(threshold(r), 2);
  for (const left of [1, 0]) {
    r = act(act(r, 'enter', 'n'), 'roll');
    r.pending.dice.forEach((d) => (d.value = 0));
    assert.throws(() => act(r, 'leave'));
    r = act(r, 'accept', 1);
    assert.equal(r.current, 4);
    assert.equal(r.sanity.length, left);
    if (left) r = act(r, 'continue');
  }
  assert.equal(r.status, 'sanity');
});
test('boss success commits to combat and HP loss ends the run', () => {
  let r = start({ ...short, threshold: 5, hp: 8 });
  for (const d of 'eennn') r = act(r, 'enter', d);
  r = act(r, 'roll');
  r.pending.dice[0].value = 2;
  r = act(r, 'accept', 0);
  assert.equal(r.pending.kind, 'boss');
  assert.equal(act(r, 'fight').status, 'hp');
});
test('skill checks persist, spend Luck, enforce freeze limit and consume matched dice only', () => {
  let r = start({ loadout: ['Fire', 'Heal', 'Angelic'], freeze: 1, luck: 1 });
  for (const dir of 'en') r = act(act(r, 'enter', dir), 'fight');
  r = act(r, 'enter', 'e');
  r = act(act(r, 'attempt'), 'roll');
  assert.equal(r.pending.dice.length, 6);
  for (const [i, d] of r.pending.dice.entries())
    assert.ok(d.value === null || d.value === (i < 3 ? cast[party[i]][0] : d.label));
  r.pending.dice[3].value = 'Fire';
  r = act(r, 'freeze', 3);
  assert.throws(() => act(r, 'freeze', 1));
  assert.deepEqual(act(JSON.parse(JSON.stringify(r)), 'reroll'), act(r, 'reroll'));
  r = act(r, 'reroll');
  assert.equal(r.pending.dice[3].value, 'Fire');
  assert.equal(r.luck, 0);
  assert.throws(() => act(r, 'reroll'));
  assert.throws(() => act(r, 'roll'));
  r.pending.dice[4].value = 'Heal';
  r.pending.dice[5].value = 'Angelic';
  assert.deepEqual(outcomes(r.pending)[0].used, [3, 4, 5]);
  r.sanity.pop();
  const both = act(r, 'accept', 0);
  assert.equal(both.hp, 48);
  assert.equal(both.sanity.length, 4);
  assert.deepEqual(both.utility, []);
  const lower = act(r, 'accept', 1);
  assert.deepEqual(
    lower.utility.map((d) => d.label),
    ['Angelic'],
  );
  assert.equal(act(lower, 'restore', 'hp').hp, 48);
  const fail = act(act(r, 'accept', 2), 'roll');
  assert.equal(fail.pending.target, 3);
  assert.equal(fail.pending.dice.length, 3);
  assert.equal(fail.utility.length, 3);
});
test('optional crate needs distinct dice, survives walking away, and resolves once', () => {
  let r = start({ loadout: ['Hammer', 'Hammer'] });
  r.rooms[0].crate = { faces: ['Hammer', 'Hammer'], rewards: ['Reagent', 'Indulgence'] };
  r = act(act(r, 'crate'), 'leave');
  r = act(act(r, 'crate'), 'roll');
  r.pending.dice[3].value = 'Hammer';
  r.pending.dice[4].value = null;
  assert.throws(() => act(r, 'accept', 0));
  const lost = act(r, 'accept', 2);
  assert.equal(lost.utility.length, 2);
  r = act(act(r, 'accept', 1), 'continue');
  assert.equal(r.utility.length, 1);
  assert.equal(r.utility[0].id, 'utility-1');
  assert.throws(() => act(r, 'crate'));
});
test('forge, treasure, shop and rest resolve only once and leave the deck untouched', () => {
  for (const [kind, event, type, value] of [
    ['mystery', 'forge', 'card', 'Defend'],
    ['treasure', null, 'leave'],
    ['shop', null, 'continue'],
    ['rest', null, 'restore', 'sanity'],
  ]) {
    let r = start({ loadout: ['Hammer'] });
    Object.assign(r.rooms[1], { kind, event });
    r.sanity.pop();
    r = act(r, 'enter', 'e');
    assert.throws(() => act(r, 'enter', 'w'));
    r = act(r, type, value);
    if (event) {
      r = act(r, 'roll');
      r.pending.dice[3].value = 'Hammer';
      assert.match(act(r, 'accept', 1).pending.message, /Curse Defend/);
      r = act(r, 'accept', 0);
      assert.match(r.pending.message, /Upgrade Defend/);
      assert.equal(r.utility.length, 0);
    }
    if (kind === 'rest') assert.equal(r.sanity.length, 4);
    if (r.pending) r = act(r, 'continue');
    r = act(act(r, 'enter', 'w'), 'enter', 'e');
    assert.equal(r.pending, null);
    assert.equal(r.metrics.rooms, 1);
    assert.equal(r.deck, undefined);
  }
});
test('direct CLI session rejects stale actions, supports replay and hides unrevealed encounters', () => {
  const session = new ExperimentSession('challenge', { party, seed: 'first-bell' }, 'test');
  assert.equal(session.act({ type: 'start' }, 1).error, 'stale-action');
  assert.equal(session.act({ type: 'start' }, 0).rooms.length, 1);
  assert.equal(session.inspect({ die: 'character-Ryan' }).faces[0], 'Constitution');
  assert.equal(session.inspect({ door: 'e' }).room, undefined);
  assert.equal(session.act({ type: 'enter', value: 'e' }, 1).pending.type, 'fight');
  assert.ok(replayExperiment(JSON.parse(JSON.stringify(session.trace))).ok);
  assert.deepEqual(actions(act(session.run, 'abandon')), [{ type: 'lobby' }]);
});

test('all supported room budgets, shortest explored routes and mandatory stops', () => {
  for (let rooms = 4; rooms <= 60; rooms++) {
    const r = start({ ...short, rooms, seed: 'budget-' + rooms });
    assert.ok(validLayout(r.rooms));
  }
  let r = start();
  assert.throws(() => route(r, 3));
  for (const dir of 'en') {
    r = act(r, 'enter', dir);
    assert.throws(() => act(r, 'travel', 0));
    r = act(r, 'fight');
  }
  assert.deepEqual(destination(r, { type: 'travel', value: 0 }).path, [
    { from: 2, dir: 's', to: 1 },
    { from: 1, dir: 'w', to: 0 },
  ]);
  r.rooms[0].crate = { faces: ['Eye', 'Heal'], rewards: ['Greenery', 'Reagent'] };
  const crate = act(r, 'crate', 0);
  assert.equal(crate.current, 0);
  assert.equal(crate.pending.source, 'crate');
  assert.throws(() => act(crate, 'enter', 'n'));
  assert.equal(act(r, 'enter', '1/e').current, 14);
  assert.equal(act(r, 'travel', 0).visited.length, 3);
  assert.deepEqual(owned(act(r, 'abandon')), []);
});

test('version one save retains legacy coordinates, frozen results and arcane faces until act change', () => {
  let r = start({ ...short, loadout: ['Eye', 'Eye', 'Angelic'], freeze: 1 });
  r.rooms[0].crate = { faces: ['Eye', 'Heal'], rewards: ['Greenery', 'Reagent'] };
  r = act(act(act(r, 'crate'), 'roll'), 'freeze', 3);
  r.version = 1;
  r.sanity = r.sanity.length;
  r.utility = r.utility.map((d) => d.label);
  r.pending.dice.forEach((d) => delete d.id);
  const coords = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, -1],
    [2, -2],
    [2, -3],
  ];
  r.rooms.forEach((room, i) => {
    [room.x, room.y] = coords[i];
    delete room.w;
    delete room.h;
    delete room.offsets;
  });
  const restored = resumeSave(structuredClone(r));
  assert.equal(restored.version, 2);
  assert.ok(validLayout(restored.rooms));
  assert.deepEqual(
    restored.rooms.map((d) => [d.x, d.y]),
    coords,
  );
  assert.equal(restored.pending.dice[3].id, restored.utility[0].id);
  assert.deepEqual(act(restored, 'reroll').pending.dice[3], restored.pending.dice[3]);
  assert.deepEqual(resumeSave(structuredClone(restored)), restored);
  r = act(act(restored, 'accept', 2), 'continue');
  for (const dir of 'eennn') r = act(r, 'enter', dir);
  r = act(r, 'fight');
  assert.deepEqual(r.rooms, floor(r.settings, 1));
  assert.equal(r.utility[2].faces[0], 'Angelic');
});
