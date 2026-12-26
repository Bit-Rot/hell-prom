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

  // The same stationary label should change as the tape runs. Freeze the
  // deck again for the drag comparisons so grain can't masquerade as yaw.
  const pixels = () => page.screenshot({ clip: { x: 530, y: 320, width: 120, height: 120 } });
  const still = await pixels();
  await page.evaluate(() => __tape.film(__tape.state.tearAt + 1.4));
  assert.ok(!still.equals(await pixels()), 'stationary tape missed the playback pass');
  await page.mouse.move(590, 380);
  await page.mouse.down();
  const front = await pixels();
  await page.mouse.move(590, 480);
  assert.ok(front.equals(await pixels()), 'vertical drag changed the tape');
  await page.mouse.move(820, 480);
  await page.mouse.up();
  assert.ok(!front.equals(await pixels()), 'horizontal drag did not turn the tape');
  await shot('back');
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
  // Measure the pickup before the camcorder's shared pitch wobble.
  const audio = await page.evaluate(async () => {
    const { Sound } = await import('./isometric/tape-sound.mjs');
    const rate = 48000;
    const ctx = new OfflineAudioContext(2, 18 * rate, rate);
    new Sound(ctx, { tape: false }).sfx('pickup');
    const buffer = await ctx.startRendering();
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    // Quarter-second windows resolve 4 Hz bins on either side of the center saw.
    return [1, 4, 6.5, 7.1, 16, 17.7].map(start => {
      let mid = 0, side = 0;
      const offset = Math.round(start * rate), length = rate / 4;
      for (let j = offset; j < offset + length; j++) {
        mid += (left[j] + right[j]) ** 2;
        side += (left[j] - right[j]) ** 2;
      }
      const tone = hz => {
        let sin = 0, cos = 0;
        for (let i = 0; i < length; i++) {
          const sum = left[offset + i] + right[offset + i], angle = 2 * Math.PI * hz * i / rate;
          sin += sum * Math.sin(angle);
          cos += sum * Math.cos(angle);
        }
        return 2 * (sin ** 2 + cos ** 2) / (length * mid || 1);
      };
      // The outer pairs hold at ±72 and ±100 cents. Include both bins around each peak.
      return {
        width: side / (mid || 1), energy: mid + side,
        low: tone(488) + tone(492) + tone(496) + tone(500),
        center: tone(520),
        high: tone(540) + tone(544) + tone(548) + tone(552),
      };
    });
  });
  const [early, middle, rising, held, late, ended] = audio;
  assert.ok(early.width < middle.width && middle.width < rising.width && late.width > 0.1);
  assert.ok(rising.center < 0.1);
  for (const sample of [held, late]) {
    assert.ok(sample.low + sample.center + sample.high > 0.2);
    assert.ok(sample.low > 0.01 && sample.high > 0.01, 'pickup lost its outer voices');
  }
  assert.ok(ended.energy < 1e-6);
  assert.deepEqual(errors, []);
  console.log('VHS pickup, static, yaw, both exits, quiet reinspection and reload passed.');
} finally {
  await browser.close();
  server.close();
}
