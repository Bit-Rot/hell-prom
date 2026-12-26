// Fixed camera fixtures. No encounters are played.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';
import { framing } from '../isometric/camera.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 680 }, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = (process.env.EXPERIMENTS_URL ?? base) + 'isometric-tape.html?calm=1';
  const canvas = page.locator('#game canvas:first-child');
  const wheel = (...deltas) => canvas.evaluate((el, values) => {
    for (const deltaY of values) el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
    return __tape.stage.lens.goal;
  }, deltas);
  const button = op => page.locator('#hud [data-op="' + op + '"]').click();
  const target = () => page.evaluate(() => { const { x, z } = __tape.stage.pose.target; return [x, z]; });
  const check = async (stop, shot) => {
    const { width, height } = page.viewportSize();
    const expected = framing(stop, width / height, 1);
    await page.waitForFunction(([distance, pitch]) => {
      const { pose } = __tape.stage;
      return Math.abs(pose.dist - distance) < 0.001 && Math.abs(pose.pitch - pitch) < 0.001;
    }, [expected.dist, expected.pitch]);
    assert.equal(await page.evaluate(() => __tape.stage.lens.goal), stop);
    if (shot && process.env.EXPERIMENTS_EVIDENCE) {
      await page.evaluate(() => __tape.film(performance.now() / 1000));
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/lp-camera-' + shot + '.jpg' });
    }
  };
  const load = async run => {
    await page.goto(url + (run ? '&night=2' : ''));
    await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
    await page.evaluate(async () => {
      __tape.state.frozen = true;
      if (__night.S.inLobby) (await import('./isometric/tape-night.mjs')).completeIntro();
      __night.S.flags.at = 'lobby';
      await __night.leaveTitle();
    });
    await check(0.25, run ? 'run' : 'lobby');
  };
  const clickable = async () => {
    assert.deepEqual(await page.locator('.cast-pin, .map-door, .light-pin').evaluateAll(pins => pins.filter(pin => {
      const { x, y, width, height } = pin.getBoundingClientRect();
      return !pin.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }).map(pin => pin.dataset.value)), []);
  };
  await load(false);
  await clickable();
  const start = await target();
  await page.mouse.move(510, 330);
  await page.mouse.wheel(0, -1);
  await check(1, 'close');
  await clickable();
  assert.equal(await wheel(-1600), 1);
  await button('out');
  await check(0.25);
  await button('overview');
  await check(-1, 'far');
  await clickable();
  assert.equal(await wheel(1), -1);
  await button('center');
  await check(0.25);

  // Right dragging a door must neither use it nor move the party.
  const door = page.locator('[data-value="lobby/e"]');
  await door.hover();
  const box = await door.boundingBox();
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(box.x + box.width / 2 + 85, box.y + box.height / 2, { steps: 3 });
  await page.mouse.up({ button: 'right' });
  const panned = await target();
  assert.notDeepEqual(panned, start);
  assert.equal(await page.evaluate(() => __game().current), 'lobby');
  await button('in');
  await check(1);
  assert.deepEqual(await target(), panned);
  await page.mouse.move(240, 340);
  await page.mouse.down();
  await page.mouse.move(280, 360, { steps: 3 });
  await page.mouse.up();
  assert.notDeepEqual(await target(), panned);
  await button('center');
  assert.deepEqual(await target(), start);

  // Exercise the real pointer capture and pinch lifecycle in Chromium.
  const session = await page.context().newCDPSession(page);
  const fingers = (type, width) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: width ? [{ x: 180, y: 325, id: 1 }, { x: 180 + width, y: 325, id: 2 }] : [],
  });
  await wheel(1);
  await fingers('touchStart', 100);
  await fingers('touchMove', 108);
  await check(-1);
  await fingers('touchMove', 135);
  await check(0.25);
  await fingers('touchMove', 210);
  await fingers('touchEnd');
  await check(0.25);
  await fingers('touchStart', 140);
  await fingers('touchMove', 90);
  await fingers('touchEnd');
  await check(-1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.equal(await wheel(-1, -500, 800), 0.25);
  // Advance to 96% of travel, then redirect before it settles.
  assert.equal(await page.evaluate(() => {
    const stage = __tape.stage;
    stage.lens.value = stage.lens.goal - stage.zoomDistance * 0.04;
    stage.magnify(1);
    return stage.lens.goal;
  }), 1);
  await check(1);
  assert.equal(await wheel(1600, 800, -1), 0.25);
  await check(0.25);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Position the party along the hallway, then resume keyboard walking near
  // its far end. Recenter must use the walker, not the old doorway.
  await page.evaluate(async () => {
    const g = __game();
    g.w.room = 'corridor';
    g.w.point = [0.5, 0.1];
    g.w.visited.push('stairs', 'corridor');
    g.w.cleared.push('stairs', 'corridor');
    await __tape.stage.present(g);
  });
  await page.waitForFunction(() => __tape.state.spotsRoom === 'corridor');
  await page.evaluate(() => { __tape.state.spots[0].z = 52; });
  await page.keyboard.down('w');
  await page.waitForFunction(() => __tape.stage.pose.target.z > 45);
  await page.keyboard.up('w');
  await button('overview');
  await check(-1);
  await wheel(-1);
  await check(0.25);
  assert.ok((await target())[1] > 50);
  await page.evaluate(() => localStorage.clear());
  await load(true);
  await wheel(1);
  await check(-1);
  // A saved encounter overrides the map temporarily, then restores the far stop.
  await page.evaluate(async () => {
    const g = __game();
    const battle = new g.constructor(structuredClone(g.run), g.profile, g.layouts);
    battle.run.pending = { type: 'boss' };
    await __tape.stage.present(battle);
  });
  await check(1);
  assert.equal(await wheel(100), 1);
  await page.evaluate(() => __tape.stage.present(__game()));
  await check(-1);
  await page.setViewportSize({ width: 390, height: 844 });
  await check(-1);
  await wheel(-1);
  await check(0.25, 'portrait');
  await wheel(-1);
  await check(1);
  assert.deepEqual(errors, []);
  console.log('Three stops, wheel gating, both pans, camera buttons, pinch and combat framing passed.');
} finally {
  await browser.close();
  server.close();
}
