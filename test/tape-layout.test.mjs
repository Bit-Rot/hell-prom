import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, Expedition } from '../isometric/expedition.mjs';
import { furnish, island } from '../isometric/tape.mjs';
import { doorPoint, unit } from '../isometric/rooms.mjs';
import { floorLayout, lobbyLayout, syncExploration } from '../isometric/tape-layout.mjs';

function reachable(game) {
  const ids = new Set(['lobby']);
  for (const id of ids) for (const d of game.exits(id)) ids.add(d.to);
  return ids;
}

function checkDoors(game) {
  for (const r of Object.values(game.school)) {
    for (const [dir, d] of Object.entries(r.exits)) {
      const dest = game.school[d.to];
      const [back, other] = Object.entries(dest.exits).find(([, e]) => e.to === r.id);
      assert.equal(other.locked, d.locked);
      assert.equal(other.shortcut, d.shortcut);
      assert.ok(doorPoint(r, { dir, ...d }).distanceTo(doorPoint(dest, { dir: back, ...other })) < 1e-6);
    }
  }
}

test('only returning unlocks the hall and all eight classroom doors stay locked', () => {
  for (const open of [false, true]) {
    const g = begin({}, undefined, 0, false, lobbyLayout(open));
    checkDoors(g);
    assert.deepEqual(g.doors.map(d => d.id), ['lobby/e']);
    assert.deepEqual([...reachable(g)], open ? ['lobby', 'stairs', 'corridor', 'rehearsal', 'av'] : ['lobby', 'stairs']);
    assert.equal(Object.values(g.plan.corridor.exits).filter(e => e.locked).length, open ? 8 : 9);
    assert.ok(Object.values(g.school).every(r => r.kind === 'safe' && !r.objects.length));
    const stairs = g.step({ type: 'enter', door: 'lobby/e' });
    if (!open) {
      assert.throws(() => stairs.step({ type: 'enter', door: 'stairs/e' }));
      assert.throws(() => stairs.step({ type: 'boss' }));
      continue;
    }
    const hall = stairs.step({ type: 'enter', door: 'stairs/e' });
    assert.throws(() => hall.step({ type: 'enter', door: 'corridor/w3' }));
    assert.deepEqual(hall.doors.map(d => d.to), ['rehearsal', 'av']);
  }
});

test('an older lobby save seeds persistent rooms without revealing generated floors', () => {
  const lobby = () => begin({}, undefined, 0, true, lobbyLayout(true));
  const hub = { returns: 1 };
  const old = lobby().step({ type: 'enter', door: 'lobby/e' }).step({ type: 'enter', door: 'stairs/e' });
  old.reveal(['av']);
  syncExploration(old, hub);
  const saved = JSON.parse(JSON.stringify(hub));
  const floor = begin({}, undefined, 0, true, floorLayout('west'));
  syncExploration(floor, saved);
  assert.deepEqual(saved, hub);
  assert.deepEqual(floor.w.visited, ['lobby']);

  const back = lobby();
  syncExploration(back, saved);
  syncExploration(back, saved);
  assert.equal(back.current, 'lobby');
  assert.deepEqual(back.w.visited, ['lobby', 'stairs', 'corridor']);
  assert.deepEqual(back.w.cleared, back.w.visited);
  assert.deepEqual(back.w.scouted, ['av']);
  assert.ok(back.known('av') && !back.known('rehearsal'));
  assert.ok(!back.known('class-w3'));
  assert.equal(back.run.metrics.rooms, 0);
  assert.deepEqual(lobby().w.visited, ['lobby']);
});

test('lobby lockers fit between west doorframes and leave every entrance clear', () => {
  const hall = lobbyLayout(true).west.plan.corridor;
  const boxes = [];
  furnish(hall, { box: (...args) => boxes.push(args) }, hall.rect[2] * unit, hall.rect[3] * unit);
  const doors = Object.entries(hall.exits).filter(([dir]) => dir.startsWith('w'))
    .map(([dir, exit]) => doorPoint(hall, { dir, ...exit }).z).sort((a, b) => a - b);
  const center = (hall.rect[1] + hall.rect[3] / 2) * unit;
  const lockers = boxes.filter(([, y]) => y > 0.1);
  for (const [, , z, , , depth] of lockers) {
    assert.ok(doors.some((door, i) => center + z - depth / 2 > door + 0.89 &&
      center + z + depth / 2 < doors[i + 1] - 0.89));
  }
  for (let i = 1; i < doors.length; i++) {
    assert.ok(lockers.some(([, , z]) => center + z === (doors[i - 1] + doors[i]) / 2));
  }
});

test('overhead light meshes are absent throughout the lobby and retained in the run', () => {
  function overhead(room) {
    const width = room.rect[2] * unit, depth = room.rect[3] * unit;
    const boxes = [];
    const parts = { box: (...args) => boxes.push(args), glow() {}, tri() {} };
    furnish(room, parts, width, depth);
    island(room, parts, width, depth, room.decor === 'rehearsal' ? 4 : 2.65);
    return boxes.filter(([, y]) => y > 2.75);
  }
  const g = begin({}, undefined, 0, false, lobbyLayout(true));
  for (const room of Object.values(g.school)) assert.deepEqual(overhead(room), [], room.name);
  const run = begin({ layout: 'west' }, undefined, 0, false, floorLayout('west'));
  assert.ok(overhead(run.school.lobby).length > 0);
});

for (const [layout, oldSeed] of [['west', 'first-bell'], ['field', 'second-bell'], ['east', 'third-bell']]) {
  test(layout + ' keeps the original room content, connects every room and replays each seed', () => {
    const original = begin({ layout, seed: oldSeed }), maps = new Set();
    const fixed = r => r.objects.filter(o => !o.pickup);
    for (let i = 0; i < 64; i++) {
      const g = begin({ layout, seed: 'trial-' + i }, undefined, 0, false, floorLayout(layout));
      maps.add(Object.keys(g.plan).join());
      checkDoors(g);
      assert.equal(reachable(g).size, layout === 'east' ? 15 : 16);
      assert.deepEqual(new Expedition(structuredClone(g.run), g.profile, floorLayout(layout)).plan, g.plan);
      for (const [id, room] of Object.entries(original.school)) {
        assert.equal(g.school[id].kind, room.kind);
        assert.deepEqual(g.school[id].rect.slice(2), room.rect.slice(2));
        assert.deepEqual(fixed(g.school[id]), fixed(room));
      }
    }
    assert.ok(maps.size > 32);
  });

  test(layout + ' boss loss ends the run and only the final victory ends it', () => {
    const g = begin({ layout }, undefined, 0, true, floorLayout(layout));
    const approach = Object.values(g.plan.bell.exits).find(d => d.to !== 'landing').to;
    g.w.visited.push(approach);
    g.w.cleared.push(approach);
    g.w.room = approach;
    const door = g.doors.find(d => d.to === 'bell');
    assert.ok(!g.doors.some(d => d.to === 'landing'));
    const fight = g.step({ type: 'enter', door: door.id });
    fight.run.hp = fight.damage('boss');
    assert.equal(fight.step({ type: 'resolve-boss' }).run.status, 'dead');
    fight.run.hp += 7;
    fight.run.supplies = 5;
    const result = fight.step({ type: 'resolve-boss' });
    if (layout === 'east') {
      assert.equal(result.run.status, 'cleared');
      assert.equal(result.plan.landing, undefined);
      return;
    }
    assert.equal(result.run.status, 'playing');
    assert.equal(result.run.hp, 7);
    assert.equal(result.run.supplies, 5);
    assert.equal(result.current, 'bell');
    assert.equal(result.fighting, false);
    const landing = result.step({ type: 'enter', door: result.doors.find(d => d.to === 'landing').id });
    assert.equal(landing.current, 'landing');
    assert.equal(landing.run.pending, null);
    const back = landing.step({ type: 'move', room: approach });
    assert.equal(back.current, approach);
    assert.equal(back.step({ type: 'move', room: 'landing' }).current, 'landing');
    assert.equal(back.doors.some(d => d.to === 'bell'), false);
  });
}
