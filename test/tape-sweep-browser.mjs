// Fixed map fixtures only. Step the deck so even a slow GPU sees the moving edge.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 680 }, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-tape.html?calm=1');
  await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  await page.evaluate(async () => {
    window.__fast = true;
    __tape.state.frozen = true;
    Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'lobby' });
    await __night.leaveTitle();
    const { stage } = __tape;
    // Control the walk and sweep clocks together.
    stage.invalidate = () => {};
    // Drain the frame queued by leaveTitle before starting the manual clock.
    await new Promise(requestAnimationFrame);
    window.present = async (g, action) => {
      let done = false;
      const pending = stage.present(g, { action }).finally(() => { done = true; });
      const frames = [];
      const start = performance.now();
      for (let i = 0; i < 100 && !done; i++) {
        await new Promise(resolve => setTimeout(resolve, 10));
        if (stage.preparingSweep || done) continue;
        const kind = stage.canvas.dataset.sweep;
        const n = frames.filter(f => f.kind === kind).length;
        const ms = start + 93.75 * i;
        // Step the distant end of the hall without rendering dozens of identical views.
        if (kind && n > 10 && !stage.walk) stage.advanceSweep(ms);
        else __tape.film(ms / 1000);
        if (!kind) continue;
        const frame = { kind, n };
        if (n === 4 || n === 6) {
          frame.image = __tape.play.canvas.toDataURL('image/jpeg', 0.96);
          frame.masked = [];
          for (const part of stage.world.children) {
            if (!part.material || !part.userData.tapeRoom) continue;
            const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
            part.material.onBeforeCompile(shader);
            if (shader.uniforms.sweepActive?.value) {
              const { sweepBrush, sweepWidth, sweepSnowWidth } = shader.uniforms;
              if (!sweepBrush?.value.image.width || !(sweepWidth.value > 0 && sweepSnowWidth.value > 0)) {
                throw Error('Expected a loaded brush and TV snow on ' + kind);
              }
              frame.radius = shader.uniforms.sweepRadius.value;
              frame.masked.push([part.userData.tapeRoom, shader.uniforms.sweepCenter.value.toArray()]);
            }
          }
        }
        frames.push(frame);
      }
      if (!done) throw Error('Unfinished ' + action);
      await pending;
      if (stage.advanceSweep || stage.canvas.dataset.sweep) throw Error('Mask still active');
      return frames;
    };
  });
  const check = async (frames, expected) => {
    assert.deepEqual([...new Set(frames.map(f => f.kind))], expected);
    if (process.env.EXPERIMENTS_EVIDENCE) {
      for (const f of frames.filter(f => f.image)) {
        await writeFile(process.env.EXPERIMENTS_EVIDENCE + '/' + f.kind + f.n + '.jpg',
          Buffer.from(f.image.split(',')[1], 'base64'));
      }
    }
  };
  const reveal = await page.evaluate(() => {
    window.stairs = __game().step({ type: 'enter', door: 'lobby/e' });
    return present(stairs, 'enter');
  });
  await check(reveal, ['reveal']);
  assert.deepEqual(reveal[4].masked, [['stairs', [8, 0, 4]]]);
  const hallway = await page.evaluate(async () => {
    const { lobbyLayout } = await import('./isometric/tape-layout.mjs');
    const unlocked = new stairs.constructor(structuredClone(stairs.run), stairs.profile, lobbyLayout(true));
    return present(unlocked.step({ type: 'enter', door: 'stairs/e' }), 'enter');
  });
  assert.deepEqual(hallway[4].masked, [['corridor', [16, 0, 4]]]);
  for (const i of [4, 6]) {
    // Six units after 375 ms and nine after 562.5 ms in either room.
    for (const frames of [reveal, hallway]) assert.ok(Math.abs(frames[i].radius - i * 1.5) < 0.001);
  }
  assert.ok(hallway.length > 3 * reveal.length);
  await check(await page.evaluate(() => present(stairs, 'social')), []);
  await check(await page.evaluate(() => present(stairs.step({ type: 'move', room: 'lobby' }), 'move')), []);
  const levels = await page.evaluate(async () => {
    const { begin } = await import('./isometric/expedition.mjs');
    const { floorLayout } = await import('./isometric/tape-layout.mjs');
    window.floor = begin({ ...__game().s, seed: 'sweep-fixture' }, undefined, 0, true, floorLayout('west'));
    return present(floor, 'restart');
  });
  await check(levels, ['level-out', 'level-in']);
  await check(await page.evaluate(() => present(floor, 'interact')), []);
  const scout = await page.evaluate(() => {
    floor.w.charges = 3;
    window.door = floor.doors[0].id;
    window.scouted = floor.step({ type: 'scout', door });
    return present(scouted, 'scout');
  });
  assert.deepEqual([...new Set(scout.map(f => f.kind))], ['reveal']);
  assert.ok(scout[4].masked.length > 0 && !scout[4].masked.some(([id]) => id === 'lobby'));
  await check(await page.evaluate(() => present(scouted.step({ type: 'enter', door }), 'enter')), []);
  await check(await page.evaluate(() => {
    const fight = new floor.constructor(structuredClone(floor.run), floor.profile, floor.layouts);
    fight.run.pending = { type: 'boss' };
    return present(fight, 'social');
  }), []);
  assert.equal(await page.evaluate(() => __tape.stage.world.getObjectByName('lobby').material.opacity), 1);
  await check(await page.evaluate(() => present(floor, 'resolve')), []);
  await check(await page.evaluate(() => {
    const dead = new floor.constructor(structuredClone(floor.run), floor.profile, floor.layouts);
    dead.run.status = 'dead';
    return present(dead, 'resolve');
  }), []);
  await check(await page.evaluate(() => present(__game(), 'restart')), []);
  // Sanity loss can rewind to the lobby without a 'dead' expedition.
  await check(await page.evaluate(() => present(floor, 'restart')), ['level-out', 'level-in']);
  await check(await page.evaluate(() => present(__game(), 'restart')), []);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await check(await page.evaluate(() => present(floor, 'restart')), []);
  assert.deepEqual(errors, []);
  console.log('Constant-speed doorway reveals, level changes, death cut, revisits, features, combat and reduced motion passed.');
} finally {
  await browser.close();
  server.close();
}
