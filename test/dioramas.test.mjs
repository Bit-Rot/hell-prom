import { registerGrid, boxLandmarks } from '../.agents/skills/texture-projection/scripts/register.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutout } from '../.agents/skills/texture-projection/scripts/cutout.mjs';
import { inventory } from '../.agents/skills/scene-decomposition/scripts/inventory.mjs';
import { inspect } from '../.agents/skills/projection-validation/scripts/check.mjs';
import { rooms } from '../isometric/diorama-data.mjs';
import { projectedModel } from '../isometric/projected.mjs';
import { exteriorDistance, roomScale, layouts, dioramas, mapModel } from '../isometric/exterior.mjs';

test('interlocking crops keep one scale across bands, mirrored UVs and folds', () => {
  const crop = [12, 10, 112, 110],
    point = (u, v, d) => [u, v, d];
  const bands = [
    [12, 10, 82, 60],
    [32, 60, 112, 110],
  ];
  for (const mirror of [false, true]) {
    const { faces, uv } = cutout(crop, point, {
      bands,
      mirror,
      profile: [
        [0, 0],
        [0.5, 0.3],
        [1, 0],
      ],
    });
    assert.equal(faces.length, 4);
    faces.forEach((face, i) =>
      face.forEach(([u, v, d], j) => {
        assert.ok(Math.abs(uv[i][j][0] - (12 + 100 * (mirror ? 1 - u : u))) < 1e-7);
        assert.equal(uv[i][j][1], 10 + 100 * v);
        assert.ok(Math.abs(d - 0.6 * Math.min(u, 1 - u)) < 1e-7);
      })
    );
  }
  assert.throws(() => cutout(crop, point, { bands: bands.slice(0, 1) }), /adjacent/);
  assert.throws(
    () =>
      cutout(crop, point, {
        profile: [
          [0, 0],
          [0, 0.3],
          [1, 0],
        ],
      }),
    /profile/
  );
});

test('registration tolerates a drifting gutter and rejects ambiguous atlases', () => {
  const sheet = {
    size: [80, 40],
    alpha: (u, v) => Number(v > 0.1 && v < 0.88 && ((u > 0.05 && u < 0.54) || (u > 0.68 && u < 0.93))),
  };
  const crops = registerGrid(sheet, 2, 1, 3);
  assert.deepEqual(crops, [
    [1, 1, 46, 38],
    [51, 1, 77, 38],
  ]);
  assert.equal(boxLandmarks(sheet, crops[0]).length, 7);
  assert.throws(() => registerGrid(sheet, 2, 0), /Invalid grid/);
  assert.throws(() => registerGrid({ ...sheet, alpha: () => 1 }, 2, 1), /gutter/);
  assert.throws(() => registerGrid({ ...sheet, alpha: () => 0 }, 1, 1), /Empty/);
});

test('exterior game omits crossing meshes while preserving scenery and the inspector', () => {
  for (const [id, source] of Object.entries(rooms)) {
    const model = mapModel(source);
    const rearExits = Object.keys(layouts[dioramas[id].layout].plan[id].exits).filter(dir => /^[nw]/.test(dir));
    const removed = source.placements.filter(p => !model.placements.includes(p));
    assert.equal(removed.length, rearExits.length + Number(id === 'gym'), id);
    for (const p of removed) assert.match(p.id, /door$|gate$|arch$|^School bell$/i);
    for (const [anchor] of Object.values(source.pins))
      assert.ok(model.placements.some(p => p.id === anchor), anchor);
  }
  assert.ok(mapModel(rooms.auditorium).placements.some(p => p.id === 'Arcade 1'));
  assert.ok(rooms.auditorium.placements.some(p => p.id === 'Bell Door'));
});

test('all 19 room types have a study and optional pickups have separate positions', () => {
  const ids = new Set(Object.values(layouts).flatMap((wing) => Object.keys(wing.plan)));
  assert.equal(ids.size, 19);
  assert.deepEqual(new Set([...Object.keys(rooms), 'nurse']), ids);
  for (const [id, room] of Object.entries(rooms)) {
    const opts = room.placements.filter((p) => p.pickup);
    for (const a of opts) {
      assert.ok(room.pins[a.pickup], id + ' ' + a.pickup);
      for (const b of opts) {
        if (a === b) continue;
        assert.ok(
          Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) > 1.05,
          id + ' overlap ' + a.id + ' ' + b.id
        );
      }
    }
  }
});

for (const [id, model] of Object.entries(rooms)) {
  test(id + ' keeps feature anchors, game and viewer projections in sync', () => {
    const { layout } = dioramas[id];
    const { maps } = inventory(model.parts, model.placements);
    const textures = new Map(
      maps.map((map) => {
        const file = readFileSync(
          new URL('../assets/isometric/' + model.folder + '/' + map + '.webp', import.meta.url)
        );
        assert.equal(file.subarray(8, 12).toString(), 'WEBP');
        return [map, { name: map }];
      })
    );
    const names = new Set(model.parts.map((p) => p.name));
    for (const part of model.parts) {
      assert.ok(inspect(part).triangles <= 8, part.name);
      if (part.rim) assert.ok(names.has(part.rim.top));
    }
    const features = Object.keys(model.pins).map((id) => ({ id }));
    const game = projectedModel(model, textures, { features });
    const view = projectedModel(model, textures, { features, inspect: true });
    for (const { id: feature } of layouts[layout].plan[id].features)
      assert.ok(game.userData.anchors.has(feature));
    const count = (obj) => obj.children.reduce((a, m) => a + m.geometry.index.count / 3, 0);
    assert.equal(count(game), count(view));
    assert.ok(count(game) <= 400);
    assert.ok(game.children.length <= maps.length + 2);
    for (const { id: key } of features)
      assert.deepEqual(game.userData.anchors.get(key), view.userData.anchors.get(key));
    const spent = projectedModel(model, textures);
    assert.equal(spent.userData.anchors.size, 0);
    if (model.placements.some((p) => p.pickup)) assert.ok(count(spent) < count(game));
    else assert.equal(count(spent), count(game));
    for (const a of game.children) {
      const pieces = view.children.filter(
        (b) => b.material.map === a.material.map && !!b.userData.fits === a.name.startsWith('rim/')
      );
      for (const attr of ['position', 'uv'])
        assert.deepEqual(
          [...a.geometry.attributes[attr].array],
          pieces.flatMap((b) => [...b.geometry.attributes[attr].array])
        );
    }
    const scale = roomScale(layout, id);
    assert.ok(exteriorDistance(31, 1.6, 0, scale) > 31);
    for (const zoom of [-1, 1])
      assert.equal(exteriorDistance(31, 1.6, zoom, scale), exteriorDistance(31, 1.6, zoom));
  });
}
