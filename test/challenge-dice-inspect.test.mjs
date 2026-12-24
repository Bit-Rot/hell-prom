import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../isometric/three.mjs';
import { die, sanityDie } from '../challenge/dice.mjs';
import { faceRotation, faceTiles, faceNet } from '../challenge/die-material.mjs';
import { symbols } from '../challenge/atlas.mjs';

test('The unfolded T matches the six physical sides facing the camera for every result', () => {
  const normals = [
    [0, 0, 1],
    [0, 0, -1],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
  ];
  const expected = [normals[3], normals[0], normals[2], normals[5], normals[1], normals[4]];
  for (const d of [sanityDie(0), die('utility', 'Hammer', 'test', 3), die('character', 'Hunter', 'test')]) {
    const preview = faceNet(d);
    assert.deepEqual(
      preview.map((i) => d.faces[i] || null),
      [3, 0, 2, 5, 1, 4].map((index) => symbols[faceTiles(d)[index]]),
    );
    for (const [face, value] of d.faces.entries()) {
      const net = faceNet(d, { face, value });
      const rotation = faceRotation(d, { face, value });
      assert.equal(net[1], face);
      assert.equal(new Set(net).size, 6);
      net.forEach((index, i) => {
        const actual = new T.Vector3(...expected[preview.indexOf(index)]).applyQuaternion(rotation);
        assert.ok(actual.distanceTo(new T.Vector3(...expected[i])) < 1e-6);
      });
    }
  }
});
