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
import { actions, step, report, threshold, utility, resumeSave, destination } from '../challenge/run.mjs';
import { names, outcomes, owned, die, fillSlots } from '../challenge/dice.mjs';
import { faceRotation, faceTiles } from '../challenge/die-material.mjs';
import {
  richText,
  definitions,
  encounterPanel,
  settingsView,
  summary,
  talk,
  vendor,
  depart,
} from '../challenge/ui.mjs';
import { symbols } from '../challenge/atlas.mjs';
import {
  arc,
  composition,
  dialogueScale,
  parkOffset,
  rollPath,
  entrance,
  squash,
} from '../challenge/framing.mjs';
import { beginTransition, stagger, staggeredPop } from '../challenge/environment.mjs';
import { sphericalSweep } from '../challenge/sweep.mjs';
import { defaults as transition, changes, settings, ease, timing } from '../challenge/tuning.mjs';
import { hallwayModel } from '../isometric/hallway.mjs';
import { framing } from '../isometric/camera.mjs';
import { Vector3 } from '../isometric/three.mjs';
import { ExperimentSession, replayExperiment } from '../tools/playtest-experiments.mjs';

import { routeLobby as lobby, routes } from './challenge-fixture.mjs';
const party = ['Stasi', 'Ryan', 'Talia'];
const act = (r, type, value) => step(r, { type, value });
const start = (options = {}) => act(lobby({ party, ...options }), 'start');
// Fixed combat boundary for exploration tests. Exercise real placement,
// casting and reward resolution without depending on a shuffled opening.
function finish(state) {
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
const short = { seed: 'short', rooms: 4, combat: 0, rest: 0, mystery: 0, shop: 0, treasure: 0, threshold: 4 };
test('every physical face lands toward the camera and Sanity zero uses the blank tile', () => {
  const normals = [
    [0, 0, 1],
    [0, 0, -1],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
  ];
  for (const d of [die('utility', 'Hammer'), die('character', 'Hunter'), die('sanity', 'Sanity')]) {
    const tiles = faceTiles(d);
    const landed = new Set();
    for (const [face, value] of d.faces.entries()) {
      const rotation = faceRotation(d, { face, value });
      const side = normals.findIndex((n) => new Vector3(...n).applyQuaternion(rotation).z > 0.99999);
      assert.notEqual(side, -1);
      landed.add(side);
      assert.equal(symbols[tiles[side]], value === 0 ? null : value);
    }
    assert.equal(landed.size, 6);
  }
});
test('generated acts are reproducible, traversable and respect budgets', () => {
  const shapes = new Set();
  let branches = 0,
    loops = 0;
  for (let i = 0; i < 300; i++) {
    const s = configure({
      seed: 'layout-' + i,
      acts: [{}, { rooms: 60, hallucinations: 60 }, { rooms: 13, hallucinations: 0 }],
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
      assert.equal(rooms.filter((r) => r.hallucination).length, a.hallucinations);
      assert.equal(rooms.filter((r) => r.silverPile).length, a.combat);
      assert.equal(rooms.filter((r) => r.rest).length, a.rest);
      assert.ok(!rooms.some((r) => r.kind === 'rest' || (r.rest && ['boss', 'entrance'].includes(r.kind))));
      assert.equal(rooms.filter((r) => r.treasure).length, a.treasure);
      assert.ok(
        !rooms.some((r) => r.kind === 'treasure' || (r.treasure && ['boss', 'entrance'].includes(r.kind))),
      );
      for (const k of ['combat', 'mystery', 'shop', 'empty', 'boss', 'entrance']) {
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
    { hallucinations: 16 },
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
  for (const face of mundane) {
    const [purchased] = act(r, 'buy', face).utility;
    assert.equal(purchased.label, face);
    assert.deepEqual(definitions(r).get('stock-' + face).faces, purchased.faces);
    assert.deepEqual(purchased.faces.filter(Boolean), [face, face, face]);
    assert.equal(purchased.faces.filter((value) => value === null).length, 3);
  }
  for (const face of arcane) assert.throws(() => act(r, 'buy', face));
  assert.equal(r.fractals, 2);
  r = act(r, 'buy', 'Hammer');
  assert.equal(r.fractals, 1);
  r = act(resumeSave(structuredClone(r)), 'buy', 'Hammer');
  assert.equal(r.fractals, 0);
  assert.throws(() => act(r, 'buy', 'Hammer'));
  for (const name of party) r = act(r, 'select', name);
  // Preloaded test kits can also hit the capacity limit with fractals remaining.
  const full = lobby({ loadout: ['Hammer', 'Hammer', 'Hammer'] });
  assert.throws(() => act(full, 'buy', 'Heal'));
  assert.throws(() => act(r, 'select', 'Hunter'));
  assert.throws(() => act(r, 'buy', 'Fire'));
  assert.throws(() => act(act(r, 'select', 'Ryan'), 'start'));
  assert.throws(() => act(r, 'remove', 1));
  assert.equal(new Set(r.utility.map((d) => d.id)).size, 2);
  assert.deepEqual(owned(r), r.utility);
  const run = act(r, 'start');
  assert.equal(run.luck, 3);
  assert.equal(run.party.length, 3);
  assert.deepEqual(
    run.utility.map((d) => d.label),
    ['Hammer', 'Hammer'],
  );
  assert.deepEqual(
    owned(run).map((d) => d.family),
    [...Array(2).fill('utility'), ...Array(3).fill('character'), ...Array(4).fill('sanity')],
  );
  assert.deepEqual(
    names.map((n) => die('character', n, n).faces),
    [
      'Rope Boot',
      'Mask Ear',
      'Sneak Pick',
      'Hammer Heal',
      'Eye Ear',
      'Hammer Eye',
      'Boot Fire',
      'Rope Mask',
      'Sneak Heal',
      'Pick Fire',
    ].map((p) => [...p.split(' '), null, null, null, null]),
  );
  assert.throws(() => act(run, 'buy', 'Fire'));
  assert.equal(report(run).rooms.length, 1);
  assert.ok(report(run).doors.every((d) => d.name === 'Unknown room'));
});
test('lobby simulations credit the same Hallucinations as fully exploring each reached act', () => {
  const setup = {
    ...short,
    party,
    acts: [{ hallucinations: 1 }, { hallucinations: 2 }, { hallucinations: 4 }],
  };
  const before = act(lobby(setup), 'buy', 'Fire');
  let run = act(before, 'start');
  assert.throws(() => act(run, 'simulate', 'win'), /unavailable/);
  assert.throws(() => act(before, 'simulate', 'death-4'), /unavailable/);
  const check = (outcome) => {
    const next = act(before, 'simulate', outcome);
    assert.deepEqual(next, { ...before, fractals: run.fractals, utility: [] });
    assert.deepEqual(resumeSave(structuredClone(next)), next);
  };
  for (const path of ['eennn', 'nnwwn', 'nwwnn']) {
    for (const dir of path) {
      run = act(run, 'enter', dir);
      if (run.rooms[run.current].hallucination) run = act(run, 'hallucination');
    }
    assert.equal(run.pending.kind, 'boss');
    check('death-' + (run.act + 1));
    run = finish(run);
  }
  check('win');
  assert.equal(before.utility.length, 1);
  const empty = lobby({ hallucinations: 0, loadout: ['Fire'] });
  assert.deepEqual(act(empty, 'simulate', 'win'), { ...empty, utility: [] });
});
test('fixed short fixture completes three floors with persistent health and one boss per floor', () => {
  let r = start({ ...short, loadout: ['Fire', 'Hammer'] });
  r.utility[1].faces[5] = 'Hammer';
  const kit = structuredClone(r.utility);
  for (const path of ['eennn', 'nnwwn', 'nwwnn']) {
    for (const d of path) r = act(r, 'enter', d);
    assert.equal(r.pending.kind, 'boss');
    r = finish(r);
  }
  assert.equal(r.hp, 48);
  assert.equal(r.status, 'won');
  assert.equal(r.metrics.rooms, 12);
  assert.equal(r.metrics.bossAttempts, 3);
  const back = act(resumeSave(structuredClone(r)), 'lobby');
  assert.deepEqual(back.utility, kit);
  assert.equal(act(back, 'buy', 'Heal').utility[2].id, 'utility-2');
  assert.equal(act(start({ loadout: ['Heal'] }), 'abandon').utility.length, 0);
});
test('boss check failure closes the door, retries cost dice, revisits never reduce the threshold', () => {
  let r = start({ ...short, threshold: 6, sanity: 2, loadout: ['Boot'] });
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
    assert.equal(r.utility.length, left ? 1 : 0);
    if (left) r = act(r, 'continue');
  }
  assert.equal(r.status, 'sanity');
});
test('boss success commits to combat and HP loss ends the run', () => {
  let r = start({ ...short, threshold: 5, hp: 8, loadout: ['Heal'] });
  for (const d of 'eennn') r = act(r, 'enter', d);
  r = act(r, 'roll');
  r.pending.dice[0].value = 2;
  r = act(r, 'accept', 0);
  assert.equal(r.pending.kind, 'boss');
  for (let i = 0; i < 3 && r.status === 'playing'; i++) r = act(r, 'combat', 'end-turn');
  assert.equal(r.status, 'hp');
  assert.deepEqual(act(r, 'lobby').utility, []);
});
function mystery(event, options = {}) {
  const r = start({ loadout: ['Hammer', 'Fire', 'Heal'], autoSlot: false, freeze: 1, ...options });
  Object.assign(r.rooms[1], { kind: 'mystery', event });
  r.sanity.pop();
  r.hp = 25;
  r.deck[0].obstruction = 'curse';
  const state = act(r, 'enter', 'e');
  for (const d of state.pending.dice) d.value = null;
  return state;
}
test('Auto-slot fills all usable Campfire choices without committing any dice', () => {
  const r = start({ party: ['Talia', 'Hunter', 'Stasi'], loadout: ['Heal', 'Fire'] });
  Object.assign(r.rooms[1], { kind: 'mystery', event: 'campfire' });
  r.hp = 20;
  r.rolls = 86; // Sneak, Hammer, Heal and Fire
  const enter = () => act(r, 'enter', 'e');
  assert.deepEqual(enter().pending.slots, { '0/0': 'character-Hunter' });
  r.sanity.pop();
  r.deck[0].obstruction = 'curse';
  const check = enter();
  const slots = { '0/0': 'character-Hunter', '1/0': 'utility-1', '2/0': 'utility-0' };
  assert.deepEqual(check.pending.slots, slots);
  assert.deepEqual(check.utility, r.utility);
  assert.deepEqual(act(check, 'reroll').pending.slots, slots);
  assert.deepEqual(act(check, 'accept', 0).utility, r.utility);
  assert.deepEqual(act(check, 'accept', 1).utility, [r.utility[0]]);
  assert.deepEqual(act(check, 'accept', 2).utility, [r.utility[1]]);
  r.settings.autoSlot = false;
  assert.deepEqual(enter().pending.slots, {});
});

test('Auto-slot uses the topmost available match once and preserves existing placements', () => {
  const p = {
    dice: [
      { id: 'character-Hunter', value: 'Hammer' },
      { id: 'utility-0', value: 'Fire', index: 0 },
      { id: 'utility-1', value: 'Hammer', index: 1 },
    ],
    slots: { '3/0': 'utility-0' },
  };
  const choices = [
    { needs: ['Hammer'], blocked: 'HP full' },
    { needs: ['Hammer'] },
    { needs: ['Fire'] },
    { needs: ['Fire'] },
    { needs: ['Hammer'] },
    { needs: ['Hammer'] },
  ];
  fillSlots(p, choices);
  assert.deepEqual(p.slots, { '1/0': 'character-Hunter', '3/0': 'utility-0', '4/0': 'utility-1' });
});

test('Campfire offers three tool slots and one unconditional Sanity check', () => {
  let r = mystery('campfire');
  assert.deepEqual(
    outcomes(r.pending).map((o) => o.name),
    ['Repair shelter', 'Rekindle fire', 'Purify wounds', 'Rest in the dark'],
  );
  for (const row of [0, 1, 2]) assert.throws(() => act(r, 'accept', row));
  assert.equal(act(r, 'accept', 3).pending.target, 3);
  assert.throws(() => act(r, 'leave'));
  r = act(r, 'freeze', 0);
  assert.throws(() => act(r, 'freeze', 1));
  r.pending.dice.find((d) => d.id === 'utility-1').value = 'Fire';
  r = act(r, 'slot', '1/0/utility-1');
  const next = act(resumeSave(structuredClone(r)), 'reroll');
  assert.equal(next.luck, 2);
  assert.deepEqual(next.pending.dice[0], r.pending.dice[0]);
  assert.deepEqual(next.pending.slots, r.pending.slots);
  const fire = act(next, 'accept', 1);
  assert.equal(fire.hp, 25);
  assert.equal(fire.sanity.length, 4);
  assert.equal(fire.utility.length, 2);
  assert.deepEqual(act(next, 'accept', 3).utility, r.utility);
  r.pending.dice.find((d) => d.id === 'utility-0').value = 'Hammer';
  const repair = act(r, 'slot', '0/0/utility-0');
  assert.equal(act(repair, 'accept', 0).hp, 37);
  repair.hp = 46;
  assert.equal(act(repair, 'accept', 0).hp, 48);
  repair.hp = 48;
  assert.throws(() => act(repair, 'accept', 0));
  r.pending.dice[0].value = 'Heal';
  const healed = act(act(r, 'slot', '2/0/character-Talia'), 'accept', 2);
  assert.equal(healed.hp, 33);
  assert.equal(healed.deck[0].obstruction, undefined);
  assert.deepEqual(healed.utility, r.utility);
  r.hp = 48;
  r.sanity.push({});
  assert.throws(() => act(r, 'accept', 1));
  assert.equal(act(act(r, 'slot', '2/0/character-Talia'), 'accept', 2).deck[0].obstruction, undefined);
});
test('pickups pay the full seeded ranges once, with no dice, Luck or extra actions', () => {
  const silver = new Set(),
    fractals = new Set();
  for (let i = 0; i < 60; i++) {
    const r = start({ ...short, seed: 'pickup-' + i, loadout: i % 2 ? ['Hammer', 'Fire'] : [] });
    r.rooms[0].hallucination = r.rooms[0].silverPile = true;
    const first = act(r, 'silverPile');
    const second = act(first, 'hallucination');
    assert.equal(first.fractals, r.fractals);
    assert.equal(second.silver, first.silver);
    silver.add(first.silver - r.silver);
    fractals.add(second.fractals - first.fractals);
    assert.equal(first.pending, null);
    assert.equal(second.pending, null);
    assert.deepEqual(second.utility, r.utility);
    assert.equal(second.luck, r.luck);
    assert.equal(second.rolls, r.rolls);
    assert.deepEqual(second.metrics, r.metrics);
    assert.deepEqual(report(second).hud, report(r).hud);
    assert.deepEqual(second, act(act(r, 'hallucination'), 'silverPile'));
    const resumed = resumeSave(structuredClone(second));
    assert.throws(() => act(resumed, 'hallucination'));
    assert.throws(() => act(resumed, 'silverPile'));
  }
  assert.deepEqual([...silver].sort(), [12, 13, 14, 15, 16, 17, 18]);
  assert.deepEqual([...fractals].sort(), [1, 2, 3]);
});
test('rest sites are optional, reachable across rooms and independent of hallucinations and encounters', () => {
  let r = start({ ...short, rest: 4, combat: 4, hallucinations: 4 });
  r = act(r, 'enter', 'e');
  assert.equal(r.pending.type, 'fight');
  assert.throws(() => act(r, 'rest'));
  r = finish(r);
  r.hp -= 5;
  const preview = act(r, 'rest');
  assert.throws(() => act(preview, 'restore', 'sanity'));
  assert.deepEqual(act(preview, 'leave'), r);
  r = act(r, 'travel', 0);
  assert.equal(report(r).rooms[1].rest, true);
  const remote = act(r, 'rest', 1);
  assert.equal(remote.current, 1);
  assert.equal(remote.pending.source, 'bed');
  r = act(remote, 'restore', 'hp');
  assert.equal(r.hp, r.settings.hp);
  assert.equal(r.pending, null);
  assert.ok(r.rooms[1].hallucination);
  assert.throws(() => act(r, 'rest'));
  r = finish(act(r, 'enter', 'e'));
  r.sanity.pop();
  r = act(act(r, 'rest'), 'restore', 'sanity');
  assert.equal(r.sanity.length, r.settings.sanity);
  assert.equal(r.pending, null);
  assert.throws(() => act(r, 'rest'));
});
test('panels use real card anchors for the Forge and treasure', () => {
  const r = start();
  const panels = [
    settingsView(r.settings),
    summary({ ...r, status: 'won' }),
    talk('Hunter'),
    vendor(r),
    depart(r),
  ];
  r.rooms[1].kind = 'shop';
  panels.push(encounterPanel(act(r, 'enter', 'e')));
  for (const type of ['rest', 'result']) {
    const panel = encounterPanel({
      ...r,
      pending: { type, source: 'bed', title: 'Done', message: 'Done', damage: 4 },
    });
    assert.doesNotMatch(panel, /<img|deck-card/);
    panels.push(panel);
  }
  const deck = encounterPanel({
    ...r,
    pending: {
      type: 'smith',
      source: 'forge',
      row: 0,
      dice: [{ id: 'character-Ryan', value: null }],
      slots: {},
      frozen: [],
    },
  });
  assert.equal(deck.match(/data-print=/g).length, 9);
  assert.equal(
    encounterPanel({ ...r, pending: { type: 'treasure', cards: ['jab'] } }).match(/data-print=/g).length,
    1,
  );
  for (const panel of panels) assert.doesNotMatch(panel, /<small|assets\/cards/);
});
test('rest migration preserves open and unseen sites without regranting used beds', () => {
  const r = start({ ...short, rest: 0 });
  r.version = 3;
  delete r.resources;
  r.visited = [0, 1, 2];
  r.current = 2;
  for (const id of [1, 2, 3]) r.rooms[id].kind = 'rest';
  r.pending = { type: 'rest' };
  const next = resumeSave(structuredClone(r));
  assert.equal(next.pending.source, 'bed');
  assert.deepEqual(next.resources, {});
  assert.equal(next.rooms[1].rest, undefined);
  assert.ok(next.rooms[2].rest && next.rooms[3].rest);
  assert.equal(act(next, 'leave').pending, null);
  r.pending = { type: 'result', title: 'Rested' };
  assert.equal(resumeSave(r).pending, null);
  assert.equal(r.rooms[2].rest, undefined);
});
test('forge and shop resolve only once', () => {
  for (const [kind, event, type, value] of [
    ['mystery', 'forge', 'card', 4],
    ['shop', null, 'continue'],
  ]) {
    let r = start({ autoSlot: false, loadout: ['Hammer'] });
    Object.assign(r.rooms[1], { kind, event });
    r.sanity.pop();
    r = act(r, 'enter', 'e');
    assert.throws(() => act(r, 'enter', 'w'));
    if (event) {
      assert.equal(r.rolls, 1);
      assert.throws(() => act(r, 'leave'));
      assert.throws(() => act(r, 'smith'));
      assert.throws(() => act(r, 'card', 4));
      r = act(act(r, 'slot', '0/0/utility-0'), 'accept', 0);
      assert.equal(actions(r).filter((a) => a.type === 'card').length, 9);
    }
    r = act(r, type, value);
    if (event) {
      assert.equal(r.rolls, 1);
      assert.equal(r.hp, 48);
      assert.equal(r.deck[3].up, true);
      assert.equal(r.utility.length, 0);
    }
    if (r.pending) r = act(r, 'continue');
    r = act(act(r, 'enter', 'w'), 'enter', 'e');
    assert.equal(r.pending, null);
    assert.equal(r.metrics.rooms, 1);
    assert.equal(r.deck.length, 9);
  }
});
test('direct CLI session rejects stale actions, supports replay and hides unrevealed encounters', () => {
  const session = new ExperimentSession('challenge', { unlocks: routes, party, seed: 'first-bell' }, 'test');
  assert.equal(session.act({ type: 'start' }, 1).error, 'stale-action');
  assert.equal(session.act({ type: 'start' }, 0).rooms.length, 1);
  assert.equal(session.inspect({ die: 'character-Ryan' }).faces[0], 'Rope');
  assert.equal(session.inspect({ door: 'e' }).room, undefined);
  assert.equal(session.act({ type: 'enter', value: 'e' }, 1).pending.type, 'fight');
  assert.ok(replayExperiment(JSON.parse(JSON.stringify(session.trace))).ok);
  assert.deepEqual(actions(act(session.run, 'abandon')), [{ type: 'lobby' }]);
});

test('direct CLI replays a guaranteed Campfire fallback without auto-spending tools', () => {
  const session = new ExperimentSession(
    'challenge',
    { unlocks: routes, party, seed: 'camp-check-26' },
    'fixture',
  );
  const send = (type, value) => session.act({ type, value }, session.serial);
  send('buy', 'Fire');
  send('start');
  const check = send('enter', 'n');
  assert.deepEqual(check.pending.slots, {});
  assert.equal(send('slot', '0/0/utility-0').error, 'unavailable-action');
  assert.equal(send('accept', 3).pending.target, 3);
  assert.ok(replayExperiment(JSON.parse(JSON.stringify(session.trace))).ok);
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
    r = finish(r);
  }
  assert.deepEqual(destination(r, { type: 'travel', value: 0 }).path, [
    { from: 2, dir: 's', to: 1 },
    { from: 1, dir: 'w', to: 0 },
  ]);
  r.rooms[0].hallucination = true;
  const hallucination = act(r, 'hallucination', 0);
  assert.equal(hallucination.current, 0);
  assert.equal(hallucination.pending, null);
  assert.ok(!hallucination.rooms[0].hallucination);
  assert.equal(act(hallucination, 'enter', 'e').current, 1);
  assert.equal(act(r, 'enter', '1/e').current, 14);
  assert.equal(act(r, 'travel', 0).visited.length, 3);
  assert.deepEqual(owned(act(r, 'abandon')), []);
});

test('version one save retains legacy coordinates, arcane faces until act change', () => {
  let r = start({ ...short, loadout: ['Eye', 'Eye', 'Angelic'], freeze: 1 });
  r.rooms[0].hallucination = { faces: ['Dexterity', 'Eye'], amount: 2 };
  r.pending = {
    type: 'check',
    source: 'hallucination',
    ...r.rooms[0].hallucination,
    dice: [...party, 'Eye', 'Eye'].map((label) => ({ label, value: null })),
    slots: {},
    frozen: [3],
  };
  r.version = 1;
  r.sanity = r.sanity.length;
  r.utility = r.utility.map((d) => d.label);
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
  assert.equal(restored.version, 16);
  assert.ok(validLayout(restored.rooms));
  assert.deepEqual(
    restored.rooms.map((d) => [d.x, d.y]),
    coords,
  );
  assert.equal(restored.pending, null);
  assert.equal(restored.rooms[0].hallucination, true);
  assert.deepEqual(resumeSave(structuredClone(restored)), restored);
  r = act(restored, 'hallucination');
  for (const dir of 'eennn') r = act(r, 'enter', dir);
  r = finish(r);
  assert.deepEqual(r.rooms, floor(r.settings, 1));
  assert.equal(r.utility[2].faces[0], 'Angelic');
});

test('Forge preserves placements until card commitment, melts cursed or upgraded copies and warns about death', () => {
  const r = mystery('forge');
  for (const d of r.pending.dice) if (d.index != null) d.value = d.label;
  const pick = act(act(r, 'slot', '0/0/utility-0'), 'accept', 0);
  assert.deepEqual(pick.utility, r.utility);
  assert.equal(act(pick, 'back').pending.dice[0].value, null);
  const upgraded = act(resumeSave(structuredClone(pick)), 'card', 2);
  assert.equal(upgraded.hp, 25);
  assert.equal(upgraded.deck[1].up, true);
  assert.equal(upgraded.utility.length, 2);
  r.deck[3].up = true;
  const fire = act(r, 'slot', '1/0/utility-1');
  const removal = act(fire, 'accept', 1);
  assert.deepEqual(act(removal, 'back'), fire);
  assert.deepEqual(removal.utility, r.utility);
  for (const id of [1, 4]) {
    const melted = act(removal, 'card', id);
    assert.equal(melted.silver, 0);
    assert.equal(melted.deck.length, 8);
    assert.ok(!melted.deck.some((c) => c.id === id));
    assert.deepEqual(melted.utility, [r.utility[0], r.utility[2]]);
  }
  r.deck[1].obstruction = 'curse';
  r.deck = r.deck.slice(0, 6);
  const limited = act(act(r, 'slot', '1/0/utility-1'), 'accept', 1);
  assert.throws(() => act(limited, 'card', 3));
  r.hp = 6;
  assert.match(encounterPanel(r), /Lethal/);
  const lost = act(r, 'accept', 3);
  assert.equal(lost.status, 'hp');
  assert.deepEqual(lost.utility, []);
  r.pending.dice[0].value = 'Rope';
  const safe = act(act(r, 'slot', '2/0/character-Ryan'), 'accept', 2);
  assert.equal(safe.hp, 6);
  assert.equal(safe.silver, 15);
  const bare = mystery('forge', { loadout: [] });
  assert.throws(() => act(bare, 'accept', 0));
  assert.throws(() => act(bare, 'accept', 1));
  assert.equal(act(bare, 'accept', 3).hp, 17);
});
test('Forge requires a slotted roll for both card actions and keeps the chosen price on reload', () => {
  const r = mystery('forge');
  assert.deepEqual(
    outcomes(r.pending).map((o) => [o.name, ...o.needs]),
    [
      ['Reforge a card', 'Hammer'],
      ['Melt a card', 'Fire'],
      ['Fish something shiny out', 'Rope'],
      ['Reach into the flames'],
    ],
  );
  for (const row of [0, 1]) assert.throws(() => act(r, 'accept', row));
  const hammer = r.pending.dice.find((d) => d.id === 'utility-0');
  hammer.value = 'Hammer';
  assert.throws(() => act(r, 'slot', '1/0/utility-0'));
  const placed = act(r, 'slot', '0/0/utility-0');
  assert.equal(report(placed).outcomes[0].consumes, 'utility-0');
  const pending = act(placed, 'accept', 0);
  const visible = report(pending).pending;
  assert.equal(visible.choice.effect.method, 'reforge');
  assert.ok(visible.cards.every((c) => c.name && c.id !== 1));
  assert.deepEqual(act(resumeSave(structuredClone(pending)), 'back'), placed);
});
test('Campfire rerolls loose dice with Luck even if a matching face is already showing', () => {
  const r = mystery('campfire', { loadout: ['Heal'] });
  const heal = r.pending.dice.find((d) => d.id === 'utility-0');
  heal.value = 'Heal';
  assert.equal(act(r, 'reroll').luck, 2);
  const placed = act(r, 'slot', '2/0/utility-0');
  assert.equal(act(placed, 'reroll').luck, 2);
  assert.throws(() => act(act(placed, 'freeze', 0), 'reroll'));
  delete r.deck[0].obstruction;
  assert.throws(() => act(r, 'slot', '2/0/utility-0'));
  assert.equal(act(r, 'reroll').luck, 2);
  r.luck = 0;
  assert.throws(() => act(r, 'reroll'));
  assert.deepEqual(act(r, 'accept', 3).utility, r.utility);
});
test('Rope and reaching pay equal Silver, only the chosen option costs its die or HP', () => {
  const r = mystery('forge', { loadout: ['Rope'] });
  assert.throws(() => act(r, 'accept', 2));
  r.pending.dice.find((d) => d.id === 'utility-0').value = 'Rope';
  const p = act(r, 'slot', '2/0/utility-0');
  const fish = act(p, 'accept', 2),
    reach = act(p, 'accept', 3);
  assert.deepEqual([fish.silver, fish.hp, fish.utility.length], [15, 25, 0]);
  assert.deepEqual([reach.silver, reach.hp, reach.utility.length], [15, 17, 1]);
  assert.equal(report(p).outcomes[3].needs.length, 0);
});
test('version 11 Forge introductions and old Fire picks preserve rolls and require confirmation', () => {
  const old = mystery('forge');
  old.version = 11;
  old.pending.type = 'forge';
  const opened = resumeSave(structuredClone(old));
  assert.equal(opened.pending.type, 'check');
  assert.deepEqual(opened.pending.dice, old.pending.dice);
  assert.equal(opened.rolls, old.rolls);
  old.pending.type = 'smith';
  old.pending.row = 1;
  const base = resumeSave(structuredClone(old));
  assert.equal(base.pending.type, 'check');
  assert.throws(() => act(base, 'accept', 1));
  old.pending.dice.find((d) => d.id === 'utility-1').value = 'Fire';
  old.pending.slots = { '1/0': 'utility-1' };
  const bonus = resumeSave(structuredClone(old));
  assert.equal(bonus.pending.type, 'check');
  assert.deepEqual(bonus.pending.slots, { '1/0': 'utility-1' });
  assert.equal(act(act(bonus, 'accept', 1), 'card', 4).silver, 0);
});
test('Forge saves remap old slots without silently changing an open offer', () => {
  for (const version of [12, 13]) {
    const r = mystery('forge');
    r.version = version;
    for (const d of r.pending.dice) d.value = d.index == null ? 'Rope' : d.label;
    r.pending.slots = { '0/0': 'utility-0', '2/0': 'utility-1', '4/0': 'character-Ryan' };
    for (const row of [0, 1, 2, 3]) {
      const loaded = resumeSave({
        ...structuredClone(r),
        pending: { ...structuredClone(r.pending), type: 'smith', row },
      });
      assert.deepEqual(loaded.pending.slots, {
        '0/0': 'utility-0',
        '1/0': 'utility-1',
        '2/0': 'character-Ryan',
      });
      assert.equal(loaded.pending.type, row === 0 ? 'smith' : 'check');
      assert.deepEqual(loaded.utility, r.utility);
      assert.deepEqual(loaded.pending.dice, r.pending.dice);
      assert.deepEqual(resumeSave(structuredClone(loaded)), loaded);
    }
  }
});
test('Campfire keeps placed dice across both older row layouts', () => {
  for (const version of [11, 12, 13, 14]) {
    const r = mystery('campfire');
    r.version = version;
    r.pending.dice.find((d) => d.id === 'utility-1').value = 'Fire';
    r.pending.dice[0].value = 'Heal';
    r.pending.slots =
      version === 11
        ? { '1/0': 'utility-1', '2/0': 'character-Talia' }
        : { '2/0': 'utility-1', '4/0': 'character-Talia' };
    const restored = resumeSave(structuredClone(r));
    assert.deepEqual(restored.pending.dice, r.pending.dice);
    assert.deepEqual(restored.pending.slots, { '1/0': 'utility-1', '2/0': 'character-Talia' });
    assert.deepEqual(resumeSave(structuredClone(restored)), restored);
    assert.equal(act(restored, 'accept', 1).hp, 25);
    assert.deepEqual(act(restored, 'accept', 3).utility, r.utility);
  }
});
test('version two Forge reopens safely and preserves inventory', () => {
  const r = start({ loadout: ['Heal', 'Fire', 'Eye'] });
  r.version = 2;
  delete r.fractals;
  r.pending = { type: 'check', source: 'forge', card: 'Gambit', frozen: [] };
  const resumed = resumeSave(r);
  assert.equal(resumed.fractals, 2);
  assert.equal(resumed.pending.type, 'check');
  assert.equal(resumed.utility.length, 3);
  assert.deepEqual(resumeSave(structuredClone(resumed)), resumed);
});
test('sanity limits and frozen faces constrain reroll availability', () => {
  let r = start({ sanity: 1, freeze: 1 });
  r.pending = { type: 'check', source: 'boss', frozen: [], slots: {}, target: 3 };
  assert.ok(report(r).outcomes[0].blocked);
  r = act(r, 'roll');
  assert.throws(() => act(r, 'reroll'));
  r.pending.target = 2;
  r.pending.dice[0].value = 0;
  const frozen = act(r, 'freeze', 0);
  assert.throws(() => act(frozen, 'reroll'));
  assert.equal(act(act(frozen, 'freeze', 0), 'reroll').luck, r.luck - 1);
  r.luck = 0;
  assert.equal(report(r).outcomes[0].blocked, 'No Luck left');
});

test('treasure shares rooms, survives walking away and can be taken exactly once', () => {
  let r = start({ ...short, treasure: 4, rest: 4, combat: 4, hallucinations: 4 });
  r = act(r, 'enter', 'e');
  assert.throws(() => act(r, 'treasure'));
  r = finish(r);
  assert.equal(r.pending, null);
  assert.ok(report(r).rooms[1].treasure);
  assert.deepEqual(act(act(r, 'treasure'), 'leave'), r);
  r = act(act(r, 'travel', 0), 'treasure', 1);
  assert.equal(r.current, 1);
  r = act(r, 'card', r.pending.cards[0]);
  assert.equal(r.pending, null);
  assert.ok(r.rooms[1].hallucination && r.rooms[1].rest);
  assert.throws(() => act(r, 'treasure'));
});

test('combat pays no Silver and card prices use the full seeded range and survive reloads', () => {
  const costs = new Set();
  for (let i = 0; i < 180; i++) {
    let r = start({ ...short, seed: 'test-silver-' + i });
    const dir = Object.keys(r.rooms[0].exits)[0],
      next = r.rooms[0].exits[dir];
    r.rooms[next].kind = 'combat';
    const fight = act(r, 'enter', dir);
    const win = finish(fight);
    assert.equal(win.silver, 0);
    assert.ok(!('silver' in fight.pending));
    assert.deepEqual(finish(resumeSave(structuredClone(fight))), win);
    fight.hp = 1;
    assert.equal(finish(fight).silver, 0);
    r.rooms[next].kind = 'shop';
    const store = act(r, 'enter', dir);
    assert.deepEqual(resumeSave(structuredClone(store)), store);
    for (const { cost } of store.pending.offers) {
      assert.ok(cost >= 50 && cost <= 75);
      costs.add(cost);
    }
    assert.throws(() => act(store, 'buy', 'Fire'));
    assert.throws(() => act(store, 'buyCard', 'Defend'));
  }
  assert.equal(costs.size, 26);
});

test('shop purchases enforce funds, stock, capacity, and unique utility IDs after spending', () => {
  let r = start({ loadout: ['Fire', 'Heal'] });
  r.utility.shift();
  r.rooms[1].kind = 'shop';
  r.silver = 200;
  r.deck[0].obstruction = 'curse';
  r.deck[3].up = true;
  r = act(r, 'enter', 'e');
  const cost = r.pending.offers[0].cost;
  r = act(r, 'buyCard', r.pending.offers[0].key);
  assert.equal(r.silver, 200 - cost);
  assert.equal(r.deck.length, 10);
  assert.throws(() => act(r, 'buyCard', r.pending.offers[0].key));
  assert.throws(() => act(r, 'buy', 'Eye'));
  const fractals = r.fractals;
  r = act(act(r, 'buy', 'Fire'), 'buy', 'Fire');
  assert.equal(r.fractals, fractals);
  assert.equal(r.silver, 200 - cost - 30);
  assert.deepEqual(definitions(r).get('stock-Fire').faces, r.utility[2].faces);
  assert.deepEqual(r.utility[2].faces.filter(Boolean), ['Fire', 'Fire', 'Fire']);
  assert.deepEqual(
    r.utility.map((d) => d.id),
    ['utility-1', 'utility-2', 'utility-3'],
  );
  assert.throws(() => act(r, 'buy', 'Hammer'));
  r = act(r, 'cleanse');
  assert.equal(r.silver, 200 - cost - 45);
  assert.deepEqual(r.deck[0], { id: 1, key: 'strike', up: false });
  assert.throws(() => act(r, 'cleanse'));
  assert.equal(act(act(act(r, 'continue'), 'abandon'), 'lobby').silver, 0);
});

test('version four saves convert unclaimed treasures, in-progress fights and shops', () => {
  const r = start({ ...short, loadout: ['Hammer', 'Fire'] });
  r.version = 4;
  r.utility.shift();
  delete r.nextUtility;
  delete r.silver;
  r.rooms[1].kind = r.rooms[2].kind = 'treasure';
  r.visited = [0, 1];
  r.current = 1;
  r.pending = { type: 'treasure' };
  const open = resumeSave(structuredClone(r));
  assert.ok(open.rooms[1].treasure && open.rooms[2].treasure);
  assert.equal(open.nextUtility, 2);
  assert.equal(open.silver, 0);
  r.pending = { type: 'shop' };
  const store = resumeSave(structuredClone(r));
  assert.ok(!store.rooms[1].treasure);
  assert.equal(store.pending.offers.length, 3);
  r.pending = { type: 'fight', kind: 'combat', damage: 4 };
  assert.equal(finish(resumeSave(r)).silver, 0);
});

test('older saves gain three symbol faces and preserve remaining Luck', () => {
  let r = start({ loadout: ['Hammer', 'Hammer'], luck: 6 });
  r.rooms[0].hallucination = { faces: ['Dexterity', 'Hammer'], amount: 2 };
  r.pending = {
    type: 'check',
    source: 'hallucination',
    ...r.rooms[0].hallucination,
    dice: r.utility.map((d) => ({ id: d.id, face: 0, value: d.label })),
    slots: { '1/0': 'utility-0' },
  };
  r.version = 5;
  r.luck = 4;
  for (const d of r.utility) d.faces = [d.label, null, null, null, null, null];
  Object.assign(r.pending.dice[1], { face: 2, value: null });
  const saved = resumeSave(structuredClone(r));
  assert.equal(saved.settings.luck, 3);
  assert.equal(saved.luck, 4);
  assert.deepEqual(
    saved.utility.map((d) => d.faces.filter(Boolean).length),
    [3, 3],
  );
  assert.equal(saved.pending, null);
  assert.equal(saved.rooms[0].hallucination, true);
  const custom = lobby({ luck: 8 });
  custom.version = 5;
  assert.equal(resumeSave(custom).settings.luck, 8);
  assert.equal(resumeSave(lobby({ luck: 6 })).settings.luck, 6);
});

test('pickup counts follow act overrides and require no dice', () => {
  const settings = configure({
    acts: [{ combat: 2 }, { combat: 0 }, { combat: 4, silverPiles: 7, hallucinations: 2 }],
  });
  for (const actIndex of [0, 1, 2]) {
    const rooms = floor(settings, actIndex);
    assert.equal(rooms.filter((room) => room.silverPile).length, [2, 0, 7][actIndex]);
    assert.equal(rooms.filter((room) => room.hallucination).length, [10, 10, 2][actIndex]);
    for (const room of rooms) {
      for (const key of ['hallucination', 'silverPile']) {
        const check = room[key];
        if (!check) continue;
        assert.ok(!['entrance', 'boss'].includes(room.kind));
        assert.equal(check, true);
      }
    }
  }
  assert.throws(() => configure({ silverPiles: 16 }));
  assert.equal(floor(configure({ silverPiles: 0 }), 0).filter((room) => room.silverPile).length, 0);
});

test('version six preserves currencies and inventory when reopening a crate', () => {
  const r = start({ loadout: ['Hammer', 'Fire'], freeze: 1 });
  r.version = 6;
  r.supplies = 1;
  r.gold = 71;
  delete r.silver;
  delete r.fractals;
  r.settings.crates = 3;
  delete r.settings.hallucinations;
  delete r.settings.silverPiles;
  r.rooms[0].crate = { faces: ['Hammer', 'Rope'], rewards: ['Reagent', 'Greenery'] };
  r.pending = {
    type: 'check',
    source: 'crate',
    ...r.rooms[0].crate,
    slots: { '1/0': 'utility-0' },
    frozen: [3],
    dice: [
      ...party.map((name) => ({ id: 'character-' + name, label: name, value: null, face: 3 })),
      { id: 'utility-0', label: 'Hammer', value: 'Hammer', face: 0, index: 0 },
      { id: 'utility-1', label: 'Fire', value: null, face: 1, index: 1 },
    ],
  };
  const loaded = resumeSave(r);
  assert.equal(loaded.silver, 71);
  assert.equal(loaded.fractals, 1);
  assert.equal(loaded.settings.hallucinations, 10);
  assert.equal(loaded.pending, null);
  assert.equal(loaded.utility.length, 2);
  assert.ok(!('gold' in loaded || 'supplies' in loaded));
  const result = act(loaded, 'hallucination');
  assert.ok(result.fractals >= 2 && result.fractals <= 4);
  assert.deepEqual(result.utility, loaded.utility);
  assert.equal(result.silver, 71);
  assert.deepEqual(resumeSave(structuredClone(result)), result);
});

test('version seven previews reopen and preserve usage', () => {
  const old = lobby({ party, loadout: ['Hammer'] });
  old.version = 7;
  old.utility[0].faces[5] = 'Hammer';
  assert.equal(resumeSave(structuredClone(old)).utility[0].faces.filter(Boolean).length, 3);
  for (const source of ['hallucination', 'silverPile']) {
    const r = act(old, 'start');
    r.metrics.utilitySpent = 2;
    delete r.metrics.utilityUsed;
    r.rooms[0][source] = { faces: ['Dexterity', 'Hammer'], amount: 2 };
    r.pending = { type: 'check', source, ...r.rooms[0][source], frozen: [], slots: {} };
    const resumed = resumeSave(r);
    assert.equal(resumed.metrics.utilityUsed, 2);
    assert.throws(() => act(resumed, 'leave'));
    assert.deepEqual(resumeSave(structuredClone(resumed)), resumed);
    assert.equal(act(resumed, source).metrics.utilityUsed, 2);
  }
});

test('rich text safely represents each HUD icon and symbolic die face', () => {
  for (const label of [
    'HP',
    'Luck',
    'Silver',
    'Fractal',
    'Fractals',
    'Reagent',
    'Greenery',
    'Indulgence',
    ...symbols.slice(8, 30),
  ]) {
    const icon = richText('Gain 1 [' + label + ']');
    assert.ok(icon.includes('aria-label="' + label + '"'));
    assert.match(icon, /role="img"/);
  }
  assert.equal(richText('<script>[unknown][constructor]'), '&lt;script>[unknown][constructor]');
});

test('legacy checks reopen once at no cost across save formats', () => {
  for (const version of [8, 9, 10])
    for (const source of ['forge', 'campfire', 'dummy']) {
      const r = start({ loadout: ['Hammer'] });
      r.version = version;
      const legacy = { faces: ['Strength', 'Hammer'], amount: 13 };
      r.pending = { type: 'check', source, ...legacy, dice: [], slots: { '4/0': 'utility-0' }, frozen: [] };
      const loaded = resumeSave(structuredClone(r));
      assert.equal(loaded.version, 16);
      assert.deepEqual(loaded.utility, r.utility);
      assert.deepEqual(loaded.deck, r.deck);
      assert.equal(loaded.luck, r.luck);
      assert.equal(loaded.pending.source, source);
      assert.deepEqual(loaded.pending.slots, source === 'forge' ? { '0/0': 'utility-0' } : {});
      assert.deepEqual(resumeSave(structuredClone(loaded)), loaded);
    }
});
test('unfinished checks return to the map without refunding claimed pickups or spending slotted dice', () => {
  for (const version of [8, 9, 10, 11, 12]) {
    for (const source of ['hallucination', 'silverPile']) {
      const r = start({ loadout: ['Fire'] });
      r.version = version;
      r.rooms[0][source] = { faces: ['Fire', 'Boot'], amount: 15 };
      r.pending = {
        type: 'check',
        source,
        ...r.rooms[0][source],
        slots: { '0/0': 'utility-0' },
        frozen: [],
        dice: [],
      };
      const saved = resumeSave(structuredClone(r));
      assert.equal(saved.pending, null);
      assert.equal(saved.rooms[0][source], true);
      assert.deepEqual(saved.utility, r.utility);
      assert.equal(saved.silver, r.silver);
      assert.equal(saved.fractals, r.fractals);
      assert.equal(saved.rolls, r.rolls);
      const paid = act(saved, source);
      assert.throws(() => act(resumeSave(paid), source));
    }
  }
});
test('dummy practice never spends a purchased Boot', () => {
  const r = start({ loadout: ['Boot'] });
  const p = act(r, 'dummy');
  p.pending.dice[0].value = 'Boot';
  const done = act(act(p, 'slot', '0/0/utility-0'), 'accept', 0);
  assert.deepEqual(done.utility, r.utility);
  assert.deepEqual(done.metrics, r.metrics);
});
test('a single stretch leads straight to zero height without a horizontal collapse', () => {
  assert.deepEqual(squash(0), [1, 1]);
  const [tall, narrow] = squash(0.6);
  assert.ok(tall > 1 && narrow < 1);
  assert.ok(Math.abs(tall * narrow ** 2 - 1) < 1e-8);
  for (let i = 1; i <= 100; i++) {
    const [previous] = squash((i - 1) / 100);
    const [height, width] = squash(i / 100);
    assert.ok(i <= 60 ? height > previous : height < previous);
    assert.ok(width > 0.9 && width < 1.13);
  }
  assert.equal(squash(1)[0], 0);
  assert.ok(squash(1)[1] >= 1);
  assert.ok(squash(0.99)[0] > 0.05);
});

test('randomized staggering stays within the same fixed window at every asset count', () => {
  assert.equal(stagger([1, 2], () => 0, { staggerPercent: 20 })[1].delay, 0.2);
  for (const count of [1, 2, 12, 400, 1200]) {
    const parts = Array.from({ length: count }, (_, i) => i);
    const order = stagger(parts, () => 0);
    assert.equal(order[0].delay, 0);
    assert.equal(order.at(-1).delay + order.at(-1).duration, 1);
    assert.equal(new Set(order.map((e) => e.delay)).size, count);
    assert.deepEqual(new Set(order.map((e) => e.part)), new Set(parts));
    if (count > 1)
      assert.notDeepEqual(
        order.map((e) => e.part),
        parts,
      );
  }
});

test('props finish before each room moves as one piece and the selected prop stays visible', () => {
  const room = {
    id: '0',
    rect: [0, 0, 1, 1],
    exits: { n: { offset: 0.5, to: '1' }, w: { offset: 0.5, to: '2' } },
  };
  const settings = { active: true, cleared: true, doors: [], open: ['n'], lost: true };
  const original = hallwayModel(room, 8, {}, settings);
  const model = hallwayModel(room, 8, {}, { ...settings, separate: true });
  const shell = model.getObjectByName('shell');
  const leaf = model.getObjectByName('0/n');
  for (const name of ['wall', 'floor', 'door', '0/n', '0/w']) {
    assert.equal(model.getObjectByName(name).parent, shell);
  }
  const treasure = model.getObjectByName('treasure');
  const other = hallwayModel(
    { ...room, id: '1', exits: { n: { offset: 0.5, to: 'bell' } } },
    8,
    {},
    { ...settings, separate: true },
  );
  const second = other.getObjectByName('shell');
  assert.equal(other.getObjectByName('portal').parent, second);
  const prop = other.getObjectByName('treasure');
  prop.scale.set(2, 1.2, 0.5);
  const marker = { node: { style: {} }, prop };
  const oldMarker = { node: { style: {} }, prop: original };
  const { apply: pop } = beginTransition(staggeredPop, {
    models: new Map([
      [0, { model }],
      [1, { model: other }],
    ]),
    subject: treasure,
    markers: [marker, oldMarker],
  });
  pop(0.24);
  assert.ok(prop.scale.y > 1.2);
  const [width, height] = marker.node.style.scale.split(' ').map(Number);
  assert.ok(Math.abs(prop.scale.y / 1.2 - height) < 1e-8);
  assert.equal(prop.scale.x, width * 2);
  pop(0.5);
  assert.ok(!prop.visible && prop.scale.y === 0);
  assert.equal(marker.node.style.scale.split(' ')[1], '0');
  assert.equal(oldMarker.node.style.scale.split(' ')[1], '0');
  assert.deepEqual(shell.scale.toArray(), [1, 1, 1]);
  assert.deepEqual(second.scale.toArray(), [1, 1, 1]);
  pop(0.62);
  assert.notEqual(shell.scale.y, second.scale.y);
  assert.ok(!prop.visible);
  pop(1);
  for (const part of [shell, second, prop])
    assert.ok(!part.visible && part.scale.y === 0 && part.scale.x > 0);
  assert.ok(treasure.visible && treasure.scale.y === 1);
  pop(0);
  assert.ok(shell.visible && second.visible && prop.visible);
  assert.deepEqual(prop.scale.toArray(), [2, 1.2, 0.5]);
  assert.equal(leaf.rotation.y, leaf.userData.openAngle);
  assert.ok(
    leaf
      .getWorldPosition(new Vector3())
      .distanceTo(original.getObjectByName('0/n').getWorldPosition(new Vector3())) < 1e-6,
  );
});

test('the sweep clips the same world on entry and return and can switch subjects next time', () => {
  const model = hallwayModel(
    { id: '0', rect: [0, 0, 1, 1], exits: { n: { offset: 0.5, to: 'bell' } } },
    8,
    {},
    { separate: true, active: true, cleared: true, doors: [], lost: true },
  );
  const shell = model.getObjectByName('shell');
  const chest = model.getObjectByName('treasure');
  const portal = model.getObjectByName('portal');
  const effect = sphericalSweep({});
  effect.prepare(model);
  function uniforms(mesh) {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    mesh.material.onBeforeCompile(shader);
    return shader.uniforms;
  }
  const floor = uniforms(model.getObjectByName('floor'));
  const loot = uniforms(chest.children.find((part) => part.material));
  const boss = uniforms(portal.children.find((part) => part.material));
  const node = { style: {} };
  const context = {
    models: new Map([[0, { model }]]),
    markers: [{ node }],
    hero: { position: new Vector3(1, 0, 2) },
    room: { center: model.position, width: 8, depth: 8 },
    tuning: transition,
  };
  const shot = beginTransition(effect, { ...context, subject: chest });
  shot.apply(0);
  const reach = floor.sweepRadius.value;
  assert.ok(reach >= Math.hypot(4, 4) + transition.sweepWidth);
  shot.apply(0.5);
  const halfway = floor.sweepRadius.value;
  assert.ok(halfway > 0 && halfway < reach);
  assert.equal(node.style.opacity, '0');
  assert.equal(floor.sweepActive.value, true);
  assert.equal(boss.sweepActive.value, true);
  assert.equal(loot.sweepActive.value, false);
  assert.deepEqual(floor.sweepCenter.value, chest.position.clone().lerp(context.hero.position, 0.5));
  assert.deepEqual(shell.scale.toArray(), [1, 1, 1]);
  shot.apply(1);
  assert.equal(floor.sweepRadius.value, 0);
  assert.ok(!shell.visible && chest.visible);
  shot.apply(0.5);
  assert.equal(floor.sweepRadius.value, halfway);
  assert.ok(shell.visible);
  shot.apply(0);
  shot.dispose();
  assert.ok(!floor.sweepActive.value && !boss.sweepActive.value);
  assert.equal(node.style.opacity, '');
  model.add(portal);
  const next = beginTransition(effect, { ...context, subject: portal });
  next.apply(1);
  assert.ok(!boss.sweepActive.value && loot.sweepActive.value);
  assert.ok(!chest.visible && portal.visible);
  next.dispose();
  assert.ok(shell.visible && chest.visible && !loot.sweepActive.value);
});

test('nearby pickups dissolve independently of a simultaneous room sweep', () => {
  const brush = sphericalSweep({});
  const model = hallwayModel(
    { id: '0', rect: [0, 0, 1, 1], exits: {} },
    8,
    {},
    { separate: true, active: true, cleared: true, doors: [], lost: true },
  );
  brush.prepare(model);
  const chest = model.getObjectByName('treasure'),
    floor = model.getObjectByName('floor');
  function uniforms(mesh) {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    mesh.material.onBeforeCompile(shader);
    return shader.uniforms;
  }
  const loot = uniforms(chest.children.find((c) => c.material));
  const tiles = uniforms(floor);
  const local = brush.sweep({
    parts: [chest],
    origin: new Vector3(1, 1, 2),
    radius: 1.5,
    tuning: { brushSize: 1.2, sweepWidth: 0.5 },
  });
  local.apply(0.5);
  const room = brush.sweep({ parts: [floor], origin: new Vector3(5, 0, 5), tuning: transition });
  room.apply(0.2);
  assert.equal(loot.sweepRadius.value, 1);
  assert.deepEqual(loot.sweepCenter.value, new Vector3(1, 1, 2));
  assert.equal(loot.sweepWidth.value, 0.5);
  assert.equal(tiles.sweepWidth.value, transition.sweepWidth);
  local.apply(1);
  assert.ok(!chest.visible && floor.visible);
  local.dispose();
  assert.ok(!loot.sweepActive.value && tiles.sweepActive.value);
  room.dispose();
});
test('a doorway reveal masks only the new room and holds the threshold fixed', () => {
  const build = () =>
    hallwayModel(
      { id: '0', rect: [0, 0, 1, 1], exits: {} },
      8,
      {},
      { separate: true, active: true, cleared: true, doors: [] },
    );
  const old = build();
  const arrival = build();
  arrival.position.set(8, 0, 0);
  const effect = sphericalSweep({});
  function floor(model) {
    effect.prepare(model);
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    model.getObjectByName('floor').material.onBeforeCompile(shader);
    return shader.uniforms;
  }
  const from = floor(old);
  const to = floor(arrival);
  const door = new Vector3(4, 0, 0);
  const wave = effect.sweep({
    parts: [arrival],
    origin: door,
    room: { center: arrival.position, width: 8, depth: 8 },
    tuning: transition,
  });
  wave.apply(1);
  assert.ok(old.visible && !arrival.visible);
  door.x = 6;
  wave.apply(0.5);
  assert.ok(arrival.visible && to.sweepActive.value && !from.sweepActive.value);
  assert.equal(to.sweepCenter.value.x, 4);
  assert.ok(to.sweepRadius.value > 0);
  wave.apply(0);
  wave.dispose();
  assert.ok(arrival.visible && !to.sweepActive.value);
});

test('camera-relative placement keeps the player left and the subject right on resize', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 800],
    [2560, 1080],
  ]) {
    const { offset, maxWidth, baseline } = composition(w, h);
    const visible = (2 * Math.tan((17 * Math.PI) / 180) * framing(1, w / h, 1).dist * w) / h;
    const x = 0.5 - offset / visible;
    assert.ok(x < 0.25 && x > 0.1);
    assert.ok(1 - x + maxWidth / (2 * visible) < 1);
    assert.ok(baseline > 0.5 && baseline < 0.75);
  }
});

test('combat keeps the belfry below the HUD and stacked choices', () => {
  for (const [w, h] of [
    [320, 568],
    [620, 700],
    [568, 320],
    [844, 390],
    [1280, 800],
    [1920, 1080],
  ]) {
    const { baseline, maxHeight, scale } = composition(w, h, true);
    const span = 2 * Math.tan((17 * Math.PI) / 180) * framing(1, w / h, 1).dist;
    const top = (baseline - maxHeight / span) * h;
    assert.ok(top >= Math.min(64, h * 0.2));
    assert.ok(baseline < 0.6);
    assert.ok(2.15 * scale < maxHeight);
  }
});

test('room starts 15% into the camera and dice launch with the choices on a 50% longer timeline', () => {
  const starts = timing(transition);
  assert.equal(starts.room, transition.cameraMs * 0.15);
  assert.equal(entrance(starts.room).camera, 0.15);
  assert.equal(entrance(starts.room).room, 0);
  assert.ok(entrance(starts.room + 1).room > 0);
  assert.equal(entrance(starts.subjects).room, 0.8);
  assert.equal(starts.dice, starts.dialogue);
  const end = starts.dialogue + transition.dialogueMs;
  assert.equal(end, 1108 * 1.5);
  assert.equal(transition.returnMs, 440 * 1.5);
  for (let ms = 0; ms < end; ms++) {
    const { camera, room, subjects, dialogue } = entrance(ms);
    if (room < 0.8) assert.equal(subjects, 0);
    if (dialogue > 0) assert.ok(camera === 1 && room === 1 && subjects === 1);
    assert.ok(dialogue < 1);
  }
  assert.deepEqual(entrance(end), { camera: 1, room: 1, subjects: 1, dialogue: 1 });
});

test('HUD dice rise once then accelerate away, auto-slotted dice overlap travel and landing', () => {
  const y = (i) => parkOffset(i / 100, 190, 28);
  assert.equal(y(0), 0);
  assert.equal(y(42), 28);
  assert.ok(Math.abs(y(100) + 190) < 1e-10);
  for (let i = 1; i <= 100; i++) {
    assert.ok(i <= 42 ? y(i) > y(i - 1) : y(i) < y(i - 1));
    if (i > 43) assert.ok(y(i) - y(i - 1) < y(i - 1) - y(i - 2));
    const a = rollPath((i - 1) / 100, true),
      b = rollPath(i / 100, true);
    assert.ok(b.travel > a.travel || b.slot > a.slot);
    assert.equal(rollPath(i / 100, false).slot, 0);
  }
  assert.deepEqual(rollPath(1, true), { roll: 1, travel: 1, slot: 1 });
});

test('the player and object bend in opposite camera-relative directions on the ground', () => {
  const toward = new Vector3(1, 0, 1).normalize();
  const left = new Vector3(-3, 0, 3);
  const right = new Vector3(3, 0, -3);
  const position = new Vector3();
  for (const [from, to, bend] of [
    [right, left, 1.65],
    [left, right, -1.55],
  ]) {
    assert.deepEqual(arc(position, from, to, toward, bend, 0), from);
    assert.deepEqual(arc(position, from, to, toward, bend, 1), to);
    for (const t of [0.25, 0.5, 0.75]) {
      arc(position, from, to, toward, bend, t);
      assert.equal(position.y, 0);
      assert.ok(Math.abs(position.dot(toward) - bend * (t === 0.5 ? 1 : 0.75)) < 1e-8);
    }
  }
});

test('dialogue launches quickly, overshoots once and settles at full size', () => {
  assert.equal(dialogueScale(0), 0);
  assert.ok(dialogueScale(0.1) > 0.29);
  assert.equal(dialogueScale(0.68), 1.12);
  for (let i = 1; i <= 100; i++) {
    const delta = dialogueScale(i / 100) - dialogueScale((i - 1) / 100);
    assert.ok(i <= 68 ? delta > 0 : delta < 0);
  }
  assert.equal(dialogueScale(1), 1);
});

test('practice without matching dice disables both skill options and leaves the run unchanged', () => {
  const r = start({ autoSlot: false });
  assert.ok(r.rooms[0].dummy);
  assert.equal(r.rooms.filter((room) => room.dummy).length, 1);
  assert.ok(!floor(r.settings, 1).some((room) => room.dummy));
  const saved = structuredClone(r);
  delete saved.rooms[0].dummy;
  assert.deepEqual(resumeSave(saved), r);
  const check = act(r, 'dummy');
  assert.deepEqual(
    outcomes(check.pending).map(({ needs }) => needs),
    [['Boot'], ['Demonic'], []],
  );
  assert.deepEqual(check.pending.dice, []);
  assert.deepEqual(
    report(check)
      .outcomes.slice(0, 2)
      .map((o) => o.blocked),
    ['Missing required faces', 'Missing required faces'],
  );
  assert.throws(() => act(check, 'accept', 0));
  assert.throws(() => act(check, 'accept', 1));
  assert.throws(() => act(check, 'reroll'));
  assert.deepEqual(act(check, 'accept', 2), r);
  const legacy = structuredClone(check);
  legacy.version = 10;
  for (const [i, label] of ['Dexterity', 'Demonic'].entries()) {
    const id = 'practice-' + label.toLowerCase();
    legacy.pending.dice.push({ id, label, value: label, face: 0 });
    legacy.pending.slots[i + '/0'] = id;
    assert.deepEqual(resumeSave(structuredClone(legacy)), { ...check, legacyRun: true, unlocks: [] });
  }
  const next = finish(act(r, 'enter', 'e'));
  assert.equal(act(next, 'dummy', 0).current, 0);
});

test('practice rolls the owned die, including blanks, independently of other encounters', () => {
  // Before replacement, legacy parties can still finish independent practice.
  function legacyPractice(autoSlot = true) {
    const r = start({ seed: 'practice0', loadout: ['Fire'], autoSlot });
    r.version = 9;
    r.party = ['Holleigh', 'Wendy', 'Ryan'];
    delete r.deck;
    return resumeSave(r);
  }
  const r = legacyPractice();
  const check = act(r, 'dummy');
  assert.deepEqual(
    check.pending.dice.map((d) => d.id),
    ['character-Holleigh'],
  );
  assert.deepEqual(check.pending.slots, { '0/0': 'character-Holleigh' });
  assert.throws(() => act(check, 'accept', 1));
  const manual = act(legacyPractice(false), 'dummy');
  assert.deepEqual(manual.pending.slots, {});
  assert.throws(() => act(manual, 'slot', '1/0/character-Holleigh'));
  assert.deepEqual(act(manual, 'slot', '0/0/character-Holleigh').pending, check.pending);
  const again = act(act(check, 'accept', 0), 'dummy');
  assert.equal(again.pending.dice[0].value, null);
  assert.equal(report(again).outcomes[0].blocked, 'Missing required faces');
  assert.throws(() => act(again, 'accept', 0));
  assert.deepEqual(resumeSave(structuredClone(again)), again);
  assert.deepEqual(act(again, 'accept', 2), { ...r, practiceRolls: 2 });
});

test('transition tuning ignores bad inputs and only exports deviations from defaults', () => {
  assert.equal(changes(settings(null)), '');
  assert.deepEqual(settings({ popMs: -200, moveEase: 'junk', apex: 100, noise: 'unknown' }), transition);
  const edited = settings({ sweepWidth: 3.5, moveEase: 'Ease in', playerArc: 1.65, diceDelay: 100 });
  assert.equal(
    changes(edited),
    'Environment Transition\nBrush edge width  2 → 3.5\nTravel easing  Smooth → Ease in\nDelay from dialogue start  0 ms → 100 ms',
  );
  assert.equal(changes(settings({ ...edited, sweepWidth: 2, moveEase: 'Smooth', diceDelay: 0 })), '');
});

test('level and room previews keep encounter timing and validate their own choices', () => {
  const p = settings({ roomReveal: 'Doorway', levelInMs: 950, levelOutMs: 400 });
  assert.equal(p.roomReveal, 'Doorway');
  assert.equal(p.levelInMs, 950);
  assert.equal(p.levelOutMs, 400);
  assert.deepEqual(timing(p), timing(transition));
  assert.equal(settings({ roomReveal: 'Room center' }).roomReveal, 'Room center');
  assert.equal(settings({ roomReveal: 'Smooth' }).roomReveal, 'Off');
  assert.deepEqual(settings({ levelInMs: 0, levelOutMs: -4, moveEase: 'Doorway' }), transition);
});

test('tuned timing, easing and bounce drive the actual transition', () => {
  const p = settings({
    popMs: 1000,
    popStart: 0,
    cameraMs: 800,
    moveStart: 40,
    moveMs: 800,
    dialogueMs: 200,
    diceDelay: 100,
    moveEase: 'Linear',
    cameraEase: 'Ease out',
    dialogueEase: 'Linear',
    apex: 50,
    overshoot: 20,
    stretch: 40,
    peak: 50,
    riseEase: 'Linear',
    fallEase: 'Linear',
  });
  assert.deepEqual(entrance(800, p), { camera: 1, room: 0.8, subjects: 0.5, dialogue: 0 });
  assert.equal(entrance(1300, p).dialogue, 0.5);
  assert.equal(timing(p).dice, 1300);
  assert.equal(timing({ ...p, moveMs: 100 }).dice, 1100);
  assert.equal(ease(p.cameraEase, 0.5), 0.75);
  assert.equal(ease(p.moveEase, 0.5), 0.5);
  assert.equal(dialogueScale(0.25, p), 0.6);
  assert.equal(squash(0.25, p)[0], 1.2);
  assert.equal(squash(0.75, p)[0], 0.7);
});
