import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { box, panel, stats } from '../.agents/skills/primitive-design/scripts/primitives.mjs';
import { sheet, project } from '../.agents/skills/projection-artwork/scripts/guides.mjs';
import { bake } from '../.agents/skills/texture-projection/scripts/project.mjs';
import { checkGutter, inspect } from '../.agents/skills/projection-validation/scripts/check.mjs';
import { inventory } from '../.agents/skills/scene-decomposition/scripts/inventory.mjs';
import { parts, placements } from '../isometric/ward-data.mjs';
import { wardModel } from '../isometric/ward.mjs';
import { layouts, acceptsRoom, exteriorDistance, mapDistance } from '../isometric/exterior.mjs';
import { begin } from '../isometric/expedition.mjs';

test('isolated guide round-trip on a new prop preserves seams and detects missing artwork', () => {
  const faces = box(2, 0.6, 1.5);
  const { frames } = sheet(640, 480, [{ id: 'seat', faces, rect: [20, 10, 600, 460] }]);
  const raw = bake(faces, [640, 480], frames.seat);
  assert.equal(stats(faces).triangles, 6);
  assert.equal(raw.position.length / 3, 7);
  assert.equal(inspect(raw, { solid: true, alpha: () => 1 }).triangles, 6);
  const [u, v] = project(faces[0][0], frames.seat);
  assert.deepEqual(raw.uv.slice(0, 2), [u / 640, v / 480]);
  assert.throws(
    () => inspect(raw, { solid: true, alpha: (u, v) => (Math.hypot(u - 0.5, v - 0.5) < 0.14 ? 0 : 1) }),
    /transparent/
  );
  assert.throws(() => bake(faces, [10, 10], frames.seat), /Outside/);
  assert.throws(() => bake(faces, [640], frames.seat), /size/);
  for (const steps of [-1, 0, 0.5]) assert.throws(() => inspect(raw, { steps }), /positive/);
  for (const invalid of [NaN, undefined, -1, 255])
    assert.throws(() => inspect(raw, { alpha: () => invalid }), /alpha/);
  assert.throws(() => inspect(raw, { solid: true }), /alpha/);
  const upright = panel(2, 1, 'x');
  const card = bake(upright, [640, 480], frames.seat);
  assert.equal(inspect(card, { alpha: () => 0 }).triangles, 2);
  assert.throws(() => inspect({ ...card, uv: card.uv.map(() => 0) }), /Degenerate/);
  assert.throws(() => inventory([{ group: 'seat', name: 'cloth', map: 'cotton' }], []), /Unused/);
});

test('the exterior art covers all approved concept layouts and preserves feature and movement rules', () => {
  for (const [layout, wing] of Object.entries(layouts)) {
    for (const id of Object.keys(wing.plan))
      assert.equal(acceptsRoom(layout, id), layout === (['art','council'].includes(id) ? 'east' : ['pool','gym'].includes(id) ? 'field' : 'west'));
  }
  assert.equal(exteriorDistance(31, 1.6, 0), 31);
  assert.equal(exteriorDistance(94, 1.6, -1), 141);
  assert.equal(mapDistance(94, 1.6, -1), 211.5);
  const g = begin({ layout: 'west' }, undefined, 0, false, layouts);
  assert.deepEqual(g.school.nurse.rect.slice(2), [1, 2.5]);
  assert.deepEqual(
    g
      .exits('nurse')
      .map((e) => e.dir)
      .sort(),
    ['e', 's']
  );
  assert.deepEqual(g.features('nurse').find((f) => f.id === 'medicine').at, [3, 1]);
});

test('cutouts have transparent gutters on every side, including the atlas interior', () => {
  const check = (x, y) =>
    checkGutter(
      [32, 32],
      [4, 4, 28, 28],
      (u, v) => Number(Math.floor(u * 32) === x && Math.floor(v * 32) === y),
      3
    );
  check(7, 7);
  check(28, 12);
  for (const point of [
    [6, 15],
    [12, 4],
    [25, 9],
    [17, 27],
  ])
    assert.throws(() => check(...point), /gutter/);
  assert.throws(() => checkGutter([12, 9], [3, 0, 13, 4], () => 0), /bounds/);
  const terrain = parts.filter((p) => p.group === 'Terrain');
  for (const p of terrain) assert.equal(p.index.length, 6, p.name);
  assert.ok(terrain.filter((p) => p.map === 'drops').length >= 2);
});

test('the shallows cover the full party formation even along the irregular bank', () => {
  const water = parts.find((p) => p.name === 'Shallows');
  const contains = (x, z) => {
    const points = water.index.map((i) => [water.position[3 * i], water.position[3 * i + 2]]);
    const side = ([a, b], [c, d]) => (x - a) * (d - b) - (z - b) * (c - a);
    for (let i = 0; i < points.length; i += 3) {
      const [a, b, c] = points.slice(i, i + 3);
      const cross = [side(a, b), side(b, c), side(c, a)];
      if (Math.max(...cross) <= 1e-6 || Math.min(...cross) >= -1e-6) return true;
    }
    return false;
  };
  for (let i = 0; i <= 40; i++)
    for (let j = 0; j <= 90; j++) assert.ok(contains(-3.15 + (6.87 * i) / 40, -9 + (18 * j) / 90));
});

test('the room batches the exact same faces as its inspector, with no placeholder material', () => {
  const { maps } = inventory(parts, placements);
  const textures = new Map(
    maps.map((key) => {
      const data = readFileSync(new URL('../assets/isometric/ward/' + key + '.webp', import.meta.url));
      assert.equal(data.subarray(8, 12).toString(), 'WEBP');
      return [key, { name: key }];
    })
  );
  const play = wardModel(textures, { features: [{ id: 'medicine' }] });
  const study = wardModel(textures, { inspect: true });
  assert.ok(play.userData.anchors.has('medicine'));
  assert.equal(study.userData.anchors.size, 0);
  assert.equal(play.children.length, maps.length + 1);
  for (const part of parts) inspect(part);
  const group = study.children.filter((m) => m.userData.id === 'South bed');
  assert.equal(group.find((m) => m.userData.label === 'Mattress').userData.triangles, 6);
  assert.equal(group.find((m) => m.userData.label === 'Headboard').userData.triangles, 2);
  for (const mesh of play.children) {
    const pieces = study.children.filter((m) => m.material.map === mesh.material.map);
    assert.ok(pieces.length);
    for (const attr of ['uv', 'position']) {
      assert.deepEqual(
        [...mesh.geometry.attributes[attr].array],
        pieces.flatMap((m) => [...m.geometry.attributes[attr].array])
      );
    }
    let first = 0;
    const indices = pieces.flatMap((m) => {
      const tri = [...m.geometry.index.array].map((i) => first + i);
      first += m.geometry.attributes.position.count;
      return tri;
    });
    assert.deepEqual([...mesh.geometry.index.array], indices);
  }
});
