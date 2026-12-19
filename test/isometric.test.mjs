import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, Expedition } from '../isometric/expedition.mjs';
import { roomModel, doorPoint } from '../isometric/rooms.mjs';
import { createExpedition, applyAction } from '../experiments/engine.mjs';
import { ExperimentSession, replayExperiment } from '../tools/playtest-experiments.mjs';
import { makeSchool } from '../experiments/school.mjs';

test('the floor CLI follows the standalone model without revealing unseen rooms', () => {
  const session = new ExperimentSession('floor', {}, 'fixture');
  assert.doesNotMatch(JSON.stringify(session.state()), /Nurse|Cafeteria|Hallway/);
  assert.equal(session.act({ type: 'move', room: 'lobby', point: [0.25, 0.75] }, 0).point[0], 0.25);
  assert.equal(session.act({ type: 'scout', door: 'lobby/e' }, 1).rooms.length, 2);
  assert.ok(replayExperiment(JSON.parse(JSON.stringify(session.trace))).ok);
});

test('the standalone school retains all authored footprints, thresholds and seeded entrances', () => {
  for (const layout of ['west', 'east', 'field']) {
    const { school } = begin({ layout });
    const old = makeSchool(layout, 'first-bell', 0, false, false, true);
    assert.deepEqual(Object.keys(school), Object.keys(old));
    for (const [id, room] of Object.entries(school)) {
      assert.deepEqual(room.rect, old[id].rect);
      assert.equal(room.kind, old[id].entrance);
      assert.deepEqual(room.objects, JSON.parse(JSON.stringify(old[id].features)));
      assert.deepEqual(room.exits, JSON.parse(JSON.stringify(old[id].exits)));
      for (const [dir, d] of Object.entries(room.exits)) {
        const other = school[d.to];
        const [reverse, exit] = Object.entries(other.exits).find(([, e]) => e.to === id);
        assert.ok(doorPoint(room, { dir, ...d }).equals(doorPoint(other, { dir: reverse, ...exit })));
      }
    }
  }
});

test('the shell uses untextured one-sided geometry with inward normals', () => {
  const room = roomModel(begin().school.lobby, true, true, []);
  assert.equal(room.material.map, null);
  assert.equal(room.material.side, 0);
  const { position, normal } = room.geometry.attributes;
  // Two plinths, then the six inward faces of the shell.
  for (let i = 72; i < 108; i++) {
    assert.ok(
      position.getX(i) * normal.getX(i) +
        (position.getY(i) - 1.325) * normal.getY(i) +
        position.getZ(i) * normal.getZ(i) <
        0
    );
  }
});

function compare(settings, actions) {
  let game = begin(settings),
    old = createExpedition('floor', settings);
  for (const action of actions) {
    old = applyAction(old.run, old.profile, action);
    game = game.step(action);
    const { run } = game;
    for (const key of [
      'status',
      'act',
      'hp',
      'supplies',
      'inventory',
      'relics',
      'curses',
      'draft',
      'pending',
      'metrics',
    ])
      assert.deepEqual(run[key], old.run[key], JSON.stringify(action) + ' ' + key);
    assert.deepEqual(game.profile, old.profile);
    const { point, ...wing } = run.wing;
    assert.deepEqual(wing, old.run.wing);
    game = new Expedition(JSON.parse(JSON.stringify(run)), game.profile);
  }
  return game;
}
const enter = (door) => [
  { type: 'enter', door },
  { type: 'resolve', choice: 0 },
];
const boss = (door) => [{ type: 'enter', door }, { type: 'resolve-boss' }];

test('scouting, consumables, free travel, locks and fights match the earlier expedition', () => {
  compare({ equipment: 'purchase', loadout: ['seal', 'spool'] }, [
    { type: 'scout', door: 'lobby/e' },
    ...enter('lobby/s'),
    { type: 'interact', feature: 'bench', choice: 0 },
    ...enter('lobby/e'),
    { type: 'interact', feature: 'fund', choice: 0, item: 'seal' },
    ...enter('hall/s'),
    ...enter('hall/ne'),
    { type: 'interact', feature: 'backstage', choice: 0, item: 'scrap' },
    { type: 'interact', feature: 'rift', choice: 0, item: 'spool' },
    ...boss('auditorium/e'),
  ]);
});
test('paid movement, mysteries, healing and extra wings keep their rules', () => {
  compare({ movement: 'interior' }, [
    ...enter('lobby/e'),
    { type: 'move', room: 'hall', cell: [1, 1] },
    { type: 'interact', feature: 'lost', choice: 0 },
    { type: 'rest' },
    ...enter('hall/ne'),
  ]);
  compare({ movement: 'room', knowledge: 'adjacent' }, [
    ...enter('lobby/n'),
    ...enter('lobby/e'),
    ...enter('hall/e'),
  ]);
  const game = compare({ length: 'three', modifiers: 'draft' }, [
    ...enter('lobby/e'),
    ...enter('hall/ne'),
    ...boss('auditorium/e'),
  ]);
  assert.equal(game.step({ type: 'next-act', curse: game.run.draft[0] }).w.layout, 'east');
});
test('door travel follows cleared rooms and leaves the original save unchanged', () => {
  let game = begin();
  for (const a of [...enter('lobby/e'), ...enter('hall/s')]) game = game.step(a);
  const next = game.step({ type: 'enter', door: 'lobby/n' });
  assert.deepEqual(
    next.travel.map((s) => s.room),
    ['hall', 'lobby', 'nurse']
  );
  assert.equal(game.w.room, 'cafe');
  assert.equal(next.w.room, 'nurse');
  assert.throws(() => next.step({ type: 'enter', door: 'lobby/s' }));
});
