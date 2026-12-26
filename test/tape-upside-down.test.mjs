import test from 'node:test';
import jsQR from 'jsqr';
import assert from 'node:assert/strict';
import { begin } from '../isometric/expedition.mjs';
import { floorLayout } from '../isometric/tape-layout.mjs';
import { musicPuzzle, startVisit, visitMap } from '../isometric/tape-upside-down.mjs';
import { mosaicFloor } from '../isometric/tape-mosaic.mjs';

test('only the five demonstrated flips from all on open the passage', () => {
  // Try every initial state and every five-click word.
  for (let initial = 0; initial < 8; initial++) for (let n = 0; n < 3 ** 5; n++) {
    const pattern = n.toString(3).padStart(5, '0');
    const puzzle = musicPuzzle();
    const lights = { bank0: initial & 1, bank1: initial & 2, bank2: initial & 4 };
    for (const [i, key] of [...pattern].entries()) {
      const id = 'bank' + key;
      lights[id] = !lights[id];
      assert.equal(puzzle.flip(id, lights), i === 4 && initial === 7 && pattern === '20212');
    }
  }
});

test('leaving breaks the sequence, restoring all lights allows another attempt', () => {
  const lights = { bank0: true, bank1: true, bank2: true };
  const puzzle = musicPuzzle();
  const flip = key => {
    const id = 'bank' + key;
    lights[id] = !lights[id];
    return puzzle.flip(id, lights);
  };
  assert.equal([2, 0].some(flip), false);
  puzzle.reset();
  assert.equal([2, 1, 2].some(flip), false);
  assert.equal([1, 0, 2, 2, 1, 1, 2, 2, 0, 2, 1, 2].some(flip), true);
});

test('a visit uses a fixed map without touching an active generated wing', () => {
  const game = begin({ layout: 'field', seed: 'mirror-run' }, undefined, 0, true, floorLayout('field'));
  const before = structuredClone(game.run);
  const visit = startVisit('rehearsal', { room: game.current, floorId: 'fixture' });
  const map = visitMap(game, visit);
  assert.equal(map.current, 'mosaic');
  assert.ok(map.portal && map.encounter.fixed && visit.lights.mosaic);
  assert.equal(Object.keys(map.school).length, 1);
  assert.deepEqual(map.doors, []);
  assert.ok(map.encounter.exits.n.locked);
  assert.deepEqual(map.features(map.current), []);
  map.apply({ type: 'move', room: 'mosaic', point: [.3, .8] });
  assert.deepEqual(map.travel, []);
  assert.deepEqual(map.w.point, [.3, .8]);
  visit.lights.mosaic = false;
  assert.deepEqual(game.run, before);
});

test('only the white projection tiles encode the payload, one quad per floor tile', () => {
  let glow;
  const cells = new Set();
  // Decode the tile data independently of the lens, actors and VHS effects.
  const size = 49 * 4;
  const image = new Uint8ClampedArray(size * size * 4).fill(255);
  mosaicFloor({
    glow: n => { glow = n; },
    box(x, y, z, w, h, d) {
      assert.equal(y + h / 2, 0);
      assert.equal(w, .5);
      assert.equal(d, .5);
      assert.ok(Number.isInteger(x * 2) && Number.isInteger(z * 2));
      const edge = Math.max(Math.abs(x), Math.abs(z)) * 2;
      if (edge > 14 || glow !== 12) assert.equal(glow, 11);
      else for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const pos = 4 * (((z * 2 + 24) * 4 + i) * size + (x * 2 + 24) * 4 + j);
        image.fill(0, pos, pos + 3);
      }
      cells.add([x,z].join());
    },
  });
  assert.equal(cells.size, 49 ** 2);
  assert.equal(jsQR(image, size, size)?.data, '#gb0ehiOYdf1?Qv&D6nKuFmumh9sM4pn');
});
