import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { begin, Expedition } from '../isometric/expedition.mjs';
import { wings } from '../isometric/content.mjs';
import { furnishingPlan } from '../isometric/furnishings.mjs';
import { interiorWings, paintedRoom } from '../isometric/interior.mjs';
import { props } from '../isometric/prop-data.mjs';
import { unit } from '../isometric/rooms.mjs';

test('the shipped projections retain the indexed boxes and planes from the prop study', () => {
  let triangles = 0;
  for (const parts of Object.values(props)) {
    for (const { map, index, uv, position } of parts) {
      const file = readFileSync(new URL('../assets/isometric/props/' + map + '.webp', import.meta.url));
      assert.equal(file.toString('ascii', 8, 12), 'WEBP');
      const vertices = position.length / 3;
      assert.ok(vertices === 7 || vertices === 4, map);
      assert.equal(uv.length, vertices * 2);
      assert.equal(index.length, vertices === 7 ? 18 : 6);
      assert.ok(index.every((i) => i >= 0 && i < vertices));
      triangles += index.length / 3;
    }
  }
  assert.equal(triangles, 280);
});

test('every room feature has a painted target across all three wings and optional equipment modes', () => {
  const seen = new Set();
  for (const layout of Object.keys(wings)) {
    for (const overrides of [
      {},
      { equipment: 'purchase', scoutingRewards: 'frequent' },
      { contents: 'single', knowledge: 'full', equipment: 'purchase' },
    ]) {
      const { run, profile } = begin({ layout, ...overrides });
      if (overrides.equipment) run.curses.push('lockdown');
      const game = new Expedition(run, profile, interiorWings);
      for (const room of Object.values(game.school)) {
        const features = game.features(room.id);
        const plan = furnishingPlan(room, unit, features);
        const model = paintedRoom(room, unit, { active: true, cleared: true, doors: [], features }, plan, {}, new Map());
        // Board repetition is in the material, independent of room size.
        const floor = model.getObjectByName('floor').geometry;
        assert.equal(floor.index.count, 6);
        assert.equal(floor.attributes.position.count, 4);
        for (const { key } of plan.pieces) {
          seen.add(key);
          for (const part of props[key]) assert.ok(model.getObjectByName(part.map));
        }
        for (const feature of features) {
          const anchor = model.userData.anchors.get(feature.id);
          const name = layout + '/' + room.id + '/' + feature.id;
          assert.ok(game.directFeatures, name);
          assert.equal(feature.options.filter(o => game.available(o)).length, 1, name);
          assert.ok(anchor, name);
          assert.ok(Math.abs(anchor.x) < room.rect[2] * unit / 2, name);
          assert.ok(Math.abs(anchor.z) < room.rect[3] * unit / 2, name);
          assert.ok(anchor.y > 0, name);
        }
      }
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(props)));
});

test('searching a desk keeps the furniture and collecting a journal removes its model', () => {
  const game = begin({ layout: 'west' });
  const plan = () => furnishingPlan(game.school.english, unit, game.features('english'));
  assert.ok(plan().pieces.some(p => p.key === 'abandoned-journal'));
  game.w.resolved.english = ['drawer', 'journal'];
  const remaining = plan().pieces;
  assert.equal(remaining.filter(p => p.key === 'student-desk').length, 4);
  assert.ok(!remaining.some(p => p.key === 'abandoned-journal'));
});

test('the Auditorium gateway and surrounding props sit directly on the floor', () => {
  for (const layout of ['west', 'east']) {
    const game = begin({layout}, undefined, 0, false, interiorWings);
    const room = game.school.auditorium;
    const features = game.features(room.id);
    const plan = furnishingPlan(room, unit, features);
    assert.ok(!plan.pieces.some(p => p.key === 'stage-riser'));
    assert.equal(plan.pieces.find(p => p.feature === 'case').y, 0);
    assert.ok(plan.pieces.filter(p => p.key === 'velvet-curtain').every(p => p.y === 0));
    const model = paintedRoom(room, unit, {active:true, cleared:true, doors:[], features}, plan, {}, new Map());
    for (const name of ['tower', 'tongue']) {
      const geo = model.getObjectByName(name).geometry;
      geo.computeBoundingBox();
      assert.ok(geo.boundingBox.min.y >= 0 && geo.boundingBox.min.y < 0.03);
    }
  }
});
