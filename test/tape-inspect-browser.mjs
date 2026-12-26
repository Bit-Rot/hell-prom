// Fixed post-return A/V room. No fight or balance simulation.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 760 }, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const shot = async name => {
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/vhs-' + name + '.jpg', quality: 94 });
  };
  const load = async () => {
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-tape.html?calm=1');
    await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
    await page.evaluate(() => { window.__fast = true; __tape.state.frozen = true; });
  };
  await load();
  await page.evaluate(async () => {
    const g = __game();
    Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'av' });
    __night.S.hub.returns = 1;
    g.w.room = 'av';
    g.w.visited.push('stairs', 'corridor', 'av');
    g.w.cleared.push('stairs', 'corridor', 'av');
    await __night.leaveTitle();
    __tape.film(100);
    const { sound } = await import('./isometric/tape-sound.mjs');
    const play = sound.sfx;
    // Keep a record even when the entire exit animation fits between screenshots.
    window.collectionEffects = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.matches('#night-inventory, #td-inventory-tab')) window.collectionEffects.push(this.id);
      if (this.matches('.inspect-model') && animation.effect.getKeyframes().some(k => k.transform?.includes('translate')))
        window.collectionEffects.push('flight');
      return animation;
    };
    window.pickups = 0;
    sound.sfx = (name, options) => {
      if (name === 'pickup') window.pickups++;
      return play(name, options);
    };
  });
  const dialog = page.locator('#tape-inspect');
  const canvas = dialog.locator('.inspect-model');
  const shown = async () => {
    await dialog.waitFor();
    await canvas.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    assert.equal(await canvas.evaluate(el => getComputedStyle(el).opacity), '1');
    const item = await canvas.boundingBox();
    const close = await dialog.getByRole('button', { name: 'Close inspection' }).boundingBox();
    assert.ok(item.width > 360);
    assert.ok(Math.abs(close.x + close.width - (item.x + item.width)) < 1, 'X should align with the item’s right edge');
    assert.ok(Math.abs(close.y - item.y) < close.height, 'X should sit near the item’s top edge');
    assert.ok(await dialog.locator('#hud').isVisible());
  };
  await shot('desk');
  await page.getByRole('button', { name: 'Pick up VHS tape' }).click();
  await shown();
  assert.equal(await page.evaluate(() => __tape.state.tearKind), 'pickup');
  await page.evaluate(() => __tape.film(__tape.state.tearAt + 0.2));
  assert.ok(await dialog.locator('#tape-hit').isVisible());
  await shot('static');
  await page.evaluate(() => __tape.film(__tape.state.tearAt + 1.1));
  assert.ok(await dialog.locator('#tape-hit').isHidden());
  await shot('front');

  // Hold the label still to isolate playback grain from the idle animation.
  await page.mouse.move(590, 380);
  await page.mouse.down();
  const pixels = () => page.screenshot({ clip: { x: 530, y: 320, width: 120, height: 120 } });
  const still = await pixels();
  await page.evaluate(() => __tape.film(__tape.state.tearAt + 1.4));
  assert.ok(!still.equals(await pixels()), 'stationary tape missed the playback pass');
  const front = await pixels();
  await page.mouse.move(590, 480);
  assert.ok(front.equals(await pixels()), 'vertical drag changed the tape');
  await page.mouse.move(820, 480);
  await page.mouse.up();
  assert.ok(!front.equals(await pixels()), 'horizontal drag did not turn the tape');
  await shot('back');

  // Check the transparent margin of the actual playback buffer. The nearest
  // bottom corner used to be cut off when the cassette turned edge-on.
  const margins = await canvas.locator('canvas').evaluate(el => {
    const gl = el.getContext('webgl2');
    const { width: w, height: h } = el;
    const rgba = new Uint8Array(w * h * 4);
    const gaps = [];
    for (let i = 0; i < 24; i++) {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      let gap = Infinity;
      for (let n = 0; n < w * h; n++) {
        if (!rgba[n * 4 + 3]) continue;
        const x = n % w, y = Math.floor(n / w);
        gap = Math.min(gap, x, w - 1 - x, y, h - 1 - y);
      }
      gaps.push(gap);
    }
    return gaps;
  });
  assert.ok(margins.every(gap => Number.isFinite(gap) && gap > 0), 'clipped or empty turn: ' + margins);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page.waitForFunction(() => !__night.isBusy() && !document.querySelector('#game').inert);
  assert.equal(await page.locator('.key-item').count(), 0);
  assert.deepEqual(await page.evaluate(() => __night.S.hub.inventory), ['summer-hits']);
  assert.deepEqual(await page.evaluate(() => window.collectionEffects), ['flight', 'night-inventory']);
  await page.click('#night-inventory');
  await page.getByRole('button', { name: "Summer Hits '87" }).click();
  const icon = page.locator('#td-inventory [aria-pressed=true] .ico');
  assert.deepEqual(await icon.evaluate(async img => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight, getComputedStyle(img).imageRendering];
  }), [112, 112, 'pixelated']);
  await shot('inventory');
  // Keyboard activation carries :focus-visible into the new dialog.
  await page.locator('[data-inspect]').press('Enter');
  await shown();
  assert.equal(await dialog.locator('#tape-hit').count(), 0);
  assert.equal(await page.evaluate(() => window.pickups), 1);
  const close = dialog.getByRole('button', { name: 'Close inspection' });
  assert.ok(await close.evaluate(el => el.matches(':focus-visible')));
  assert.equal(await close.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
  await shot('review');
  const review = await pixels();
  await page.evaluate(() => __tape.film(102));
  assert.ok(!review.equals(await pixels()), 'inventory tape missed the playback pass');
  await close.hover();
  await page.mouse.down();
  assert.equal(await close.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
  await page.mouse.up();
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await page.locator('#td-inventory [aria-pressed=true]').isVisible());
  assert.deepEqual(await page.evaluate(() => window.collectionEffects), ['flight', 'night-inventory']);
  await page.keyboard.press('Escape');
  await load();
  await page.evaluate(() => __night.leaveTitle());
  assert.equal(await page.evaluate(() => __game().current), 'av');
  assert.equal(await page.locator('.key-item').count(), 0);
  assert.deepEqual(await page.evaluate(() => __night.S.hub.inventory), ['summer-hits']);
  // Check Glass Choir's five melody notes before the deck applies pitch wobble.
  const audio = await page.evaluate(async () => {
    const { Sound } = await import('./isometric/tape-sound.mjs');
    const rate = 48000;
    const ctx = new OfflineAudioContext(2, 6 * rate, rate);
    new Sound(ctx, { tape: false }).sfx('pickup');
    const buffer = await ctx.startRendering();
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    function sample(start, hz) {
      let sin = 0, cos = 0, side = 0;
      const offset = Math.round(start * rate), length = rate / 5;
      for (let i = 0; i < length; i++) {
        const l = left[offset + i], r = right[offset + i], angle = 2 * Math.PI * hz * i / rate;
        sin += (l + r) * Math.sin(angle);
        cos += (l + r) * Math.cos(angle);
        side += (l - r) ** 2;
      }
      return { tone: Math.hypot(sin, cos) / length, side };
    }
    const notes = [[.64, 440], [1.26, 698.46], [2, 659.25], [2.58, 880], [3.49, 1318.51]];
    const silent = channel => channel.subarray(5.75 * rate).every(x => Math.abs(x) < 1e-6);
    return { notes: notes.map(([start, hz]) => sample(start, hz)), ended: silent(left) && silent(right) };
  });
  for (const note of audio.notes) {
    assert.ok(note.tone > .01, 'missing Glass Choir melody note');
    assert.ok(note.side > 1, 'missing stereo spread');
  }
  assert.ok(audio.ended);
  assert.deepEqual(errors, []);
  console.log('VHS pickup, static, yaw, both exits, quiet reinspection and reload passed.');
} finally {
  await browser.close();
  server.close();
}
