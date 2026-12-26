import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../isometric/three.mjs';
import { framedModel, inspectionMotion } from '../isometric/tape-inspect.mjs';

test('inspection recentres oversized objects and fits every yaw without enlarging small props', () => {
  const camera = new T.PerspectiveCamera(44, 1, 0.1, 12);
  camera.position.set(0, 0.83, 3.32);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  for (const size of [0.1, 100]) {
    const mesh = new T.Mesh(new T.BoxGeometry(2 * size, size, 0.25 * size));
    mesh.position.set(5, -3, 10);
    const model = framedModel(mesh, camera);
    if (size < 1) assert.equal(model.scale.x, 1);
    const points = mesh.geometry.attributes.position;
    const point = new T.Vector3();
    for (let i = 0; i < 72; i++) {
      model.rotation.y = i * Math.PI / 36;
      model.updateMatrixWorld();
      for (let j = 0; j < points.count; j++) {
        point.fromBufferAttribute(points, j).applyMatrix4(mesh.matrixWorld).project(camera);
        assert.ok(Math.abs(point.x) < 0.9 && Math.abs(point.y) < 0.9 && Math.abs(point.z) < 1);
      }
    }
  }
});

test('idle motion pauses on grab, drag is direct, and grabbing during a glide is continuous', () => {
  const m = inspectionMotion(0, false);
  const start = m.pose(1);
  for (const k of ['x', 'y', 'yaw']) assert.notEqual(start[k], m.pose(0)[k]);
  m.grab(1, 10, 1000);
  assert.deepEqual(m.pose(4), start);
  m.move(110, 4050, 400);
  const held = m.pose(4.05);
  assert.equal(held.x, start.x);
  assert.equal(held.y, start.y);
  assert.ok(Math.abs(held.yaw - start.yaw - Math.PI / 2) < 1e-9);
  m.release(4.05, 4050);
  assert.deepEqual(m.pose(4.05), held);
  const moving = m.pose(4.1);
  m.grab(4.1, 110, 4100);
  assert.deepEqual(m.pose(6), moving);
});

test('flicks coast briefly in either direction, with no spin after a pause or cancellation', () => {
  function flick(direction, delay = 0, cancel = false) {
    const m = inspectionMotion(0, false);
    m.grab(0, 0, 0);
    m.move(direction * 100, 20, 400);
    m.release(0.02, 20 + delay, cancel);
    return t => m.pose(0.02 + t).yaw - m.pose(0.02).yaw;
  }
  const rest = flick(0);
  for (const direction of [-1, 1]) {
    const coast = flick(direction);
    const travel = t => direction * (coast(t) - rest(t));
    assert.ok(travel(0.08) > 0.04 && travel(0.08) < travel(0.25));
    assert.ok(travel(1) < 0.17 && travel(0.25) > 0.95 * travel(1));
    assert.ok(Math.abs(flick(direction, 300)(1) - rest(1)) < 0.001);
    assert.ok(Math.abs(flick(direction, 0, true)(1) - rest(1)) < 1e-9);
  }
});

test('reduced motion retains manual rotation without sway or glide', () => {
  const m = inspectionMotion(0, true);
  assert.deepEqual(m.pose(0), m.pose(1));
  m.grab(1, 0, 1000);
  m.move(100, 1020, 400);
  const held = m.pose(1.02);
  m.release(1.02, 1020);
  assert.deepEqual(m.pose(5), held);
});
