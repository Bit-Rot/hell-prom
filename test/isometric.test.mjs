import test from 'node:test';
import assert from 'node:assert/strict';
import { currentDialogue } from '../dialogue.mjs';
import { advanceRoom, roomDialogue } from '../isometric/dialogue.mjs';
import { framing, Lens } from '../isometric/camera.mjs';
import { begin, Expedition } from '../isometric/expedition.mjs';
import { layouts as exteriorWings, padding, mapExits, doorTarget as exteriorTarget } from '../isometric/exterior.mjs';
import { interiorWings } from '../isometric/interior-wings.mjs';
import { thresholds, wings } from '../isometric/content.mjs';
import { doorTarget, hallwayModel } from '../isometric/hallway.mjs';
import { roomModel, doorPoint, unit } from '../isometric/rooms.mjs';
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
      assert.deepEqual(
        room.objects.filter((o) => !o.pickup),
        JSON.parse(JSON.stringify(old[id].features))
      );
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

test('standard and interior layouts always use their authored positions', () => {
  for (const layouts of [wings, interiorWings]) {
    for (const [layout, wing] of Object.entries(layouts)) {
      for (const seed of ['first-bell', 'different']) {
        const game = begin({ layout, seed }, undefined, 0, false, layouts);
        assert.equal(game.plan, wing.plan);
        for (const [id, room] of Object.entries(game.school)) {
          assert.deepEqual(room.rect, wing.plan[id].rect);
        }
      }
    }
  }
});

test('exterior arrows point outward on each wall and follow shortcut unlocks', () => {
  for (const layout of Object.keys(exteriorWings)) {
    const game = begin({ layout }, undefined, 0, false, exteriorWings);
    game.w.visited = game.w.cleared = Object.keys(game.school).filter(id => id !== 'bell');
    assert.ok(!mapExits(game).some(d => d.shortcut));
    game.w.unlocked = ['drain', 'backstage'];
    const exits = mapExits(game);
    assert.equal(exits.filter(d => d.shortcut).length, 2);
    assert.deepEqual(exits.filter(d => !d.move), game.doors);
    assert.equal(game.doors.length, 1);
    for (const d of exits) {
      const room = game.school[d.from];
      const p = doorPoint(room, d);
      const { outward } = exteriorTarget(room, d.dir, p);
      const [dx, dz] = thresholds[d.dir[0]].delta;
      assert.ok(outward.sub(p).distanceTo({ x: dx, y: 0, z: dz }) < 1e-8);
      if (d.to === 'bell') continue;
      const back = exits.find(e => e.from === d.to && e.to === d.from);
      assert.deepEqual(d.move, { type: 'move', room: d.to, cell: thresholds[back.dir].cell });
    }
  }
});

test('return arrows use the existing travel cost without replaying entry or refreshing movement', () => {
  for (const [movement, cost] of [['free', 0], ['room', 1], ['interior', 3]]) {
    const g = begin({ layout: 'west', movement }, undefined, 0, false, exteriorWings);
    g.w.visited.push('hall');
    g.w.cleared.push('hall');
    const arrow = mapExits(g).find(d => d.id === 'lobby/e');
    const next = g.step(arrow.move);
    assert.equal(next.current, 'hall');
    assert.equal(next.run.pending, null);
    assert.equal(next.run.metrics.revisits, 1);
    assert.deepEqual(next.w.visited, g.w.visited);
    assert.equal(next.w.movement, g.w.movement - cost);
    if (cost) {
      g.w.movement = cost - 1;
      assert.throws(() => g.step(arrow.move), /Move closer/);
    }
  }
});

test('exterior dioramas keep local doors, leave a ten-unit base gap and jitter sideways per seed', () => {
  for (const layout of Object.keys(interiorWings)) {
    const game = begin({ layout }, undefined, 0, false, exteriorWings);
    const original = paintedGame(layout);
    const base = exteriorWings[layout].plan;
    assert.equal(padding, 10);
    const resumed = new Expedition(structuredClone(game.run), game.profile, exteriorWings);
    assert.deepEqual(resumed.plan, game.plan);
    const alternate = begin({ layout, seed: 'different' }, undefined, 0, false, exteriorWings);
    const offsets = [];
    const rooms = Object.values(game.school);
    assert.ok(game.directFeatures);
    assert.deepEqual(game.doors.map(d => d.id), original.doors.map(d => d.id));
    for (const [index, room] of rooms.entries()) {
      const [x, z, w, d] = room.rect;
      const [x0, z0] = base[room.id].rect;
      const dx = (x - x0) * unit;
      const dz = (z - z0) * unit;
      assert.ok(Math.abs(dx + dz) < 1e-8);
      assert.ok(Math.hypot(dx, dz) <= padding / 2);
      offsets.push(dx);
      assert.notDeepEqual(alternate.plan[room.id].rect, room.rect);
      assert.deepEqual([w, d], original.plan[room.id].rect.slice(2).map(n => n + (n - 1) * 0.5));
      // Even two maximal opposing shifts cannot close the gap on both axes.
      for (const other of rooms.slice(index + 1)) {
        const [a, b, width, depth] = base[other.id].rect;
        const separation = Math.max(a - x0 - w, x0 - a - width, b - z0 - d, z0 - b - depth);
        assert.ok(separation * unit > padding * Math.SQRT1_2, layout + ' ' + room.id + ' / ' + other.id);
      }
      for (const [dir, exit] of Object.entries(room.exits)) {
        const other = game.school[exit.to];
        const back = thresholds[dir].opposite;
        const start = doorPoint(base[room.id], { dir, ...exit });
        const end = doorPoint(base[exit.to], { dir: back, ...other.exits[back] });
        const [east, south] = thresholds[dir[0]].delta;
        assert.ok(Math.abs((end.x - start.x) * east + (end.z - start.z) * south - padding) < 1e-8);
        assert.ok(doorPoint(room, { dir, ...exit }).sub(start).distanceTo({ x: dx, y: 0, z: dz }) < 1e-8);
        assert.equal(doorPoint(original.school[room.id], {dir, ...original.school[room.id].exits[dir]})
          .distanceTo(doorPoint(original.school[exit.to], {dir:back, ...original.school[exit.to].exits[back]})), 0);
      }
    }
    assert.ok(Math.min(...offsets) < 0 && Math.max(...offsets) > 0);
    for (const door of game.doors) {
      const action = { type: 'enter', door: door.id };
      assert.deepEqual(game.step(action).run, original.step(action).run);
    }
  }
});

function paintedGame(layout) {
  return begin({ layout }, undefined, 0, false, interiorWings);
}

test('direct props give one reward and never accept a character instead of a tool', () => {
  for (const [layout, room, feature, item, effects] of [
    ['west', 'nurse', 'medicine', null, {item:'aid', amount:1}],
    ['west', 'english', 'journal', null, {item:'brass', amount:1}],
    ['west', 'security', 'cameras', 'fuse', {adjacent:true}],
    ['field', 'gym', 'bleachers', 'toolkit', {supplies:4}],
    ['field', 'pool', 'drain', 'fuse', {shortcut:true}],
  ]) {
    const game = begin({ layout, characters: 'traits' }, undefined, 0, false, interiorWings);
    const prop = g => g.features(room).find(f => f.id === feature);
    assert.equal(prop(begin({ layout })).options.length, 2, 'the original experiment retains its choices');
    assert.ok(game.directFeatures);
    assert.equal(prop(game).options.length, 1);
    assert.deepEqual(prop(game).options[0].effects, effects);
    game.w.room = room;
    game.w.cleared.push(room);
    game.w.visited.push(room);
    game.run.hp -= 10;
    const action = { type: 'interact', room, feature, choice: 0, item };
    assert.throws(() => game.step({ ...action, choice: 1 }));
    if (item) {
      assert.throws(() => game.step(action), /Missing tool/);
      game.run.inventory[item] = 2;
      assert.throws(() => game.step({ ...action, item: undefined }), /Missing tool/);
    }
    const next = game.step(action);
    if (item) assert.equal(next.run.inventory[item], 1);
    if (effects.item) assert.equal(next.run.inventory[effects.item], 1);
    assert.equal(next.run.hp, game.run.hp);
    assert.equal(next.run.supplies, effects.supplies ?? 0);
    if (effects.adjacent) assert.deepEqual(next.w.scouted, game.exits(room).map(d => d.to));
    if (effects.shortcut) assert.ok(next.exits(room).some(d => d.shortcut === 'drain'));
    assert.equal(prop(next), undefined);
    assert.throws(() => next.step(action));
  }
});

test('a direct pickup pays for travel once, without a separate move prompt', () => {
  for (const movement of ['room', 'interior']) {
    const game = begin({movement}, undefined, 0, false, interiorWings);
    game.w.cleared.push('nurse');
    game.w.visited.push('nurse');
    const feature = game.features('nurse').find(f => f.id === 'medicine');
    const action = { type:'interact', room:'nurse', feature:'medicine', choice:0 };
    const {cost} = game.route('nurse', feature.at);
    game.w.movement = cost - 1;
    assert.throws(() => game.step(action), /Move closer/);
    assert.equal(game.w.room, 'lobby');
    assert.equal(game.run.inventory.aid, undefined);
    game.w.movement = cost;
    const next = game.step(action);
    assert.equal(next.w.movement, 0);
    assert.equal(next.w.room, 'nurse');
    assert.equal(next.run.inventory.aid, 1);
  }
});

test('painted wings preserve connections, align both sides and put the static boss gate on the north wall', () => {
  for (const layout of Object.keys(wings)) {
    const game = paintedGame(layout);
    const cells = new Set();
    for (const room of Object.values(game.school)) {
      const [x, z, width, depth] = room.rect;
      for (let i = x; i < x + width; i++) for (let j = z; j < z + depth; j++) {
        assert.ok(!cells.has(i + '/' + j));
        cells.add(i + '/' + j);
      }
      const links = site => Object.values(site.exits).map(d => [d.to, d.shortcut]).sort();
      assert.deepEqual(links(room), links(wings[layout].plan[room.id]));
      for (const [dir, d] of Object.entries(room.exits)) {
        const other = game.school[d.to], reverse = thresholds[dir].opposite;
        const back = other.exits[reverse];
        assert.equal(back.to, room.id);
        assert.ok(doorPoint(room, { dir, ...d }).equals(doorPoint(other, { dir: reverse, ...back })));
      }
    }
    const source = layout === 'field' ? 'gym' : 'auditorium';
    assert.equal(game.school[source].exits.n.to, 'bell');
    game.w.visited.push(source);
    game.w.cleared.push(source);
    game.w.room = source;
    const boss = game.step({ type: 'enter', door: source + '/n' });
    assert.equal(boss.current, 'bell');
    assert.equal(boss.run.pending.type, 'boss');
    if (source === 'gym') continue;
    assert.ok(!game.exits(source).some(d => d.shortcut === 'backstage'));
    game.run.inventory.scrap = 1;
    const unlocked = game.step({ type: 'interact', room: source, feature: 'backstage', choice: 0, item: 'scrap' });
    const passage = unlocked.exits(source).find(d => d.shortcut === 'backstage');
    assert.equal(passage.dir[0], 'e');
    assert.equal(unlocked.step({ type: 'enter', door: passage.id }).current, layout === 'west' ? 'library' : 'science');
  }
});

test('painted Hallways fit each footprint and keep a single projection across each rope', () => {
  for (const layout of ['west', 'east', 'field']) {
    const { hall } = paintedGame(layout).school;
    const options = { active: true, cleared: true, doors: [], lost: true };
    const painted = hallwayModel(hall, unit, {}, options);
    const floor = painted.getObjectByName('floor').geometry;
    floor.computeBoundingBox();
    assert.equal(floor.boundingBox.max.x - floor.boundingBox.min.x, hall.rect[2] * unit);
    assert.equal(floor.boundingBox.max.z - floor.boundingBox.min.z, hall.rect[3] * unit);
    const doors = Object.keys(hall.exits).filter((dir) => 'nw'.includes(dir[0]));
    const geometry = (name) => painted.getObjectByName(name).geometry;
    const triangles = (name) => geometry(name).index.count / 3;
    assert.equal(triangles('door'), doors.length * 2);
    assert.equal(triangles('wall'), ((hall.rect[2] + hall.rect[3]) * unit / 4) * 2);
    assert.equal(triangles('floor'), 2);
    assert.equal(painted.getObjectByName('tower'), undefined);
    assert.equal(painted.getObjectByName('tongue'), undefined);
    for (const part of ['lockers', 'chest']) {
      // An open box with seven shared corners and one four-corner cutout.
      assert.equal(triangles(part), 8);
      assert.equal(geometry(part).attributes.position.count, 11);
    }
    let total = 0;
    for (const { geometry: g } of painted.children) {
      assert.ok(g.index.array.every((i) => i < g.attributes.position.count));
      total += g.index.count / 3;
    }
    assert.equal(total, { west: 84, east: 80, field: 76 }[layout]);
    const bell = painted.getObjectByName('bell');
    assert.equal(bell.material.alphaTest, 0.5);
    const { position, uv } = bell.geometry.attributes;
    assert.equal(triangles('bell'), hall.rect[2] * unit / 4 * 2);
    assert.equal(position.count, hall.rect[2] * unit);
    // Opposite corners of both parallelograms must have the same midpoint.
    for (let i = 0; i < position.count; i += 4) {
      for (const attr of [position, uv]) {
        for (let j = 0; j < attr.itemSize; j++) {
          const at = (n) => attr.getComponent(i + n, j);
          assert.ok(Math.abs(at(0) + at(2) - at(1) - at(3)) < 1e-5);
        }
      }
    }
    const searched = hallwayModel(hall, unit, {}, { ...options, lost: false });
    assert.equal(searched.getObjectByName('chest'), undefined);
  }
});

test('upper exits hinge into the room on two triangles and lower exits point out of it', () => {
  for (const layout of ['west', 'east', 'field']) {
    const game = paintedGame(layout);
    for (const room of Object.values(game.school)) {
      const doors = Object.entries(room.exits).map(([dir, exit]) => ({ dir, ...exit }));
      const model = hallwayModel(room, unit, {}, { active: true, cleared: true, doors });
      for (const door of doors) {
        const { dir } = door;
        const p = doorPoint(room, door);
        const { outward, corners } = doorTarget(room, dir, p);
        const leaf = model.getObjectByName(room.id + '/' + dir);
        if ('se'.includes(dir[0])) {
          assert.equal(leaf, undefined);
          assert.deepEqual(outward.sub(p).toArray(), dir[0] === 's' ? [0, 0, 1] : [1, 0, 0]);
          continue;
        }
        assert.equal(corners.length, 4);
        if (door.to === 'bell') {
          assert.equal(leaf, undefined);
          assert.equal(model.getObjectByName('tower').geometry.index.count, 15);
          assert.equal(model.getObjectByName('tongue').geometry.index.count, 6);
          continue;
        }
        assert.equal(leaf.rotation.y, 0);
        assert.equal(leaf.geometry.index.count, 6);
        assert.equal(leaf.geometry.attributes.position.count, 4);
        const axis = dir[0] === 'w' ? 'x' : 'z';
        const tip = p.clone().fromBufferAttribute(leaf.geometry.attributes.position, 1);
        const closed = leaf.localToWorld(tip.clone());
        leaf.rotation.y = leaf.userData.openAngle;
        assert.ok(leaf.localToWorld(tip)[axis] > closed[axis] + 1);
        // Even when the shared wall is cut away to see the next room,
        // restoring this connection must keep the swung panel.
        const rebuilt = hallwayModel(room, unit, {}, {
          active: false, cleared: true, doors: [], open: [dir], focus: game.school[door.to].rect,
        });
        assert.equal(rebuilt.getObjectByName(leaf.name).rotation.y, leaf.rotation.y);
      }
    }
  }
});

function compare(settings, actions) {
  settings = { ...settings, scoutingRewards: 'off' };
  let game = begin(settings),
    old = createExpedition('floor', settings);
  for (const action of actions) {
    old = applyAction(old.run, old.profile, action);
    game = game.step(action);
    if (action.type === 'enter' && !game.run.pending)
      old = applyAction(old.run, old.profile, { type: 'resolve', choice: 0 });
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
const safe = (door) => [{ type: 'enter', door }];
const enter = (door) => [
  { type: 'enter', door },
  { type: 'resolve', choice: 0 },
];
const boss = (door) => [{ type: 'enter', door }, { type: 'resolve-boss' }];

test('scouting, consumables, free travel, locks and fights match the earlier expedition', () => {
  compare({ equipment: 'purchase', loadout: ['seal', 'spool'] }, [
    { type: 'scout', door: 'lobby/e' },
    ...safe('lobby/s'),
    { type: 'interact', feature: 'bench', choice: 0 },
    ...safe('lobby/e'),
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
    ...safe('lobby/e'),
    { type: 'move', room: 'hall', cell: [1, 1] },
    { type: 'interact', feature: 'lost', choice: 0 },
    { type: 'rest' },
    ...enter('hall/ne'),
  ]);
  compare({ movement: 'room', knowledge: 'adjacent' }, [...enter('lobby/n'), ...safe('lobby/e'), ...enter('hall/e')]);
  const game = compare({ length: 'three', modifiers: 'draft' }, [
    ...safe('lobby/e'),
    ...enter('hall/ne'),
    ...boss('auditorium/e'),
  ]);
  assert.equal(game.step({ type: 'next-act', curse: game.run.draft[0] }).w.layout, 'east');
});
test('door travel follows cleared rooms and leaves the original save unchanged', () => {
  let game = begin();
  for (const a of [...safe('lobby/e'), ...enter('hall/s')]) game = game.step(a);
  const next = game.step({ type: 'enter', door: 'lobby/n' });
  assert.deepEqual(
    next.travel.map((s) => s.room),
    ['hall', 'lobby', 'nurse']
  );
  assert.equal(game.w.room, 'cafe');
  assert.equal(next.w.room, 'nurse');
  assert.throws(() => next.step({ type: 'enter', door: 'lobby/s' }));
});

test('safe rooms open immediately, and a supply cache replaces the single encounter reward', () => {
  const game = begin({ contents: 'single' }).step(safe('lobby/e')[0]);
  assert.equal(game.run.pending, null);
  assert.ok(game.w.cleared.includes('hall'));
  assert.equal(game.run.supplies, 0);
  const collect = { type: 'interact', feature: 'supplyCache', choice: 0 };
  const collected = game.step(collect);
  assert.equal(collected.run.supplies, 1);
  assert.throws(() => collected.step(collect));

  const old = structuredClone(game.run);
  delete old.manualPickups;
  old.supplies = 1;
  assert.throws(() => new Expedition(structuredClone(old), game.profile).step(collect));
  old.pending = { type: 'entrance', room: 'hall' };
  old.wing.cleared = ['lobby'];
  old.supplies = 0;
  const resumed = new Expedition(old, game.profile);
  assert.equal(resumed.run.pending, null);
  assert.equal(resumed.step(collect).run.supplies, 1);
});

test('Science Lab keeps its event and leaves two scouting charges to collect separately', () => {
  let game = begin();
  for (const a of [
    ...safe('lobby/e'),
    ...enter('hall/e'),
    ...enter('library/e'),
    { type: 'enter', door: 'english/s' },
  ])
    game = game.step(a);
  const before = game.w.charges;
  assert.equal(game.choices().length, 3);
  game = game.step({ type: 'resolve', choice: 0 });
  assert.equal(game.w.charges, before);
  const collect = { type: 'interact', feature: 'scoutCache', choice: 0 };
  game = new Expedition(structuredClone(game.run), game.profile).step(collect);
  assert.equal(game.w.charges, before + 2);
  assert.throws(() => game.step(collect));
});

function entrance(id, settings = {}) {
  const game = begin({ layout: id === 'pool' ? 'field' : 'west', ...settings });
  game.w.room = id;
  game.w.visited.push(id);
  game.run.pending = { type: 'entrance', room: id };
  return new Expedition(game.run, game.profile);
}

test('all five room conversations lead to distinct responses and the original rewards', () => {
  for (const id of ['nurse', 'library', 'music', 'science', 'pool']) {
    const game = entrance(id, { party: ['candice', 'brock'], characters: 'traits' });
    assert.deepEqual(game.s.party, ['max', 'felix', 'riley']);
    game.run.hp -= 10;
    const options = game.choices();
    const replies = new Set();
    for (const [index, option] of options.entries()) {
      let story = roomDialogue(game);
      const speakers = new Set();
      for (let i = 0; i < 4; i++) {
        const view = currentDialogue(story);
        speakers.add(view.speaker);
        assert.equal(view.choices.length, 0);
        assert.equal(advanceRoom(story, 'dialogue-skip'), false);
        assert.equal(advanceRoom(story, 'dialogue-advance'), true);
      }
      assert.deepEqual(speakers, new Set(game.s.party));
      story = roomDialogue(game, story.dialogue);
      const view = currentDialogue(story);
      assert.deepEqual(
        view.choices.map((o) => o.reward),
        options
      );
      assert.equal(advanceRoom(story, 'dialogue-advance'), false);
      assert.equal(advanceRoom(story, 'dialogue-choose', String(index)), true);
      story = roomDialogue(game, story.dialogue);
      replies.add(currentDialogue(story).text);
      assert.equal(advanceRoom(story, 'dialogue-choose', '0'), false);
      assert.equal(advanceRoom(story, 'dialogue-advance'), true);
      const action = advanceRoom(story, 'dialogue-advance');
      assert.equal(story.dialogue, null);
      assert.deepEqual(action, { type: 'resolve', choice: index }, option.label);
      const next = game.step(action);
      assert.equal(roomDialogue(next), null);
      assert.throws(() => next.step(action));
    }
    assert.equal(replies.size, options.length);
  }
});

test('a saved response requiring an absent character reopens the pending reward choice', () => {
  const game = entrance('science', { characters: 'specific' });
  const legacy = structuredClone(game.run);
  legacy.settings.party.unshift('brock', 'candice');
  const story = roomDialogue(new Expedition(legacy, game.profile));
  for (let i = 0; i < 4; i++) advanceRoom(story, 'dialogue-advance');
  assert.equal(advanceRoom(story, 'dialogue-choose', '2'), true);
  const resumed = roomDialogue(game, story.dialogue);
  assert.equal(currentDialogue(resumed).beat, 'reward');
  assert.equal(advanceRoom(resumed, 'dialogue-choose', '2'), false);
  assert.equal(advanceRoom(resumed, 'dialogue-choose', '0'), true);
  advanceRoom(resumed, 'dialogue-advance');
  const action = advanceRoom(resumed, 'dialogue-advance');
  assert.equal(game.step(action).run.inventory.fuse, 1);
});

test('entrance dialogue respects combat, character requirements and scouting settings', () => {
  for (const id of ['hall', 'cafe', 'auditorium', 'bell']) assert.equal(roomDialogue(entrance(id)), null);
  const music = entrance('music', { scoutingRewards: 'off' });
  assert.equal(roomDialogue(music), null);
  assert.ok(music.features('music').some((f) => f.id === 'find'));
  for (const characters of ['specific', 'off']) {
    const lab = roomDialogue(entrance('science', { characters }));
    for (let i = 0; i < 4; i++) advanceRoom(lab, 'dialogue-advance');
    assert.equal(currentDialogue(lab).choices.length, characters === 'off' ? 2 : 3);
    assert.equal(advanceRoom(lab, 'dialogue-choose', '2'), false);
    assert.equal(advanceRoom(lab, 'dialogue-choose', '1'), true);
  }
});

test('camera curve connects the high, exploration and combat views with eased motion', () => {
  for (const aspect of [16 / 9, 320 / 568]) {
    const view = (z) => framing(z, aspect, 3);
    assert.deepEqual(
      [-1, 0, 1].map((z) => view(z).pitch),
      [55, 45, 23]
    );
    for (let i = -10; i < 10; i++) {
      const a = view(i / 10),
        b = view((i + 1) / 10);
      assert.ok(a.dist > b.dist && a.pitch > b.pitch);
    }
  }
  const lens = new Lens();
  lens.set(1, 0, true);
  lens.tick(20);
  assert.ok(lens.value > 0 && lens.value < 0.1);
  lens.tick(100);
  assert.ok(lens.value > 0.3 && lens.value < 0.6);
  assert.equal(lens.tick(900), false);
  assert.equal(lens.value, 1);
  lens.set(-1, 900, false);
  assert.equal(lens.value, -1);
});
