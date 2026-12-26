// Fixed A/V room and save fixtures for the non-shipping F2 menu.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 760 }, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => {
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/keys-' + name + '.jpg', quality: 94 });
  };
  const menu = page.locator('#tape-cheats');
  const toggle = menu.locator('[data-item-id="summer-hits"]');
  const trackPickup = () => page.evaluate(() => {
    const play = __sound.sfx.bind(__sound);
    window.pickups = 0;
    __sound.sfx = (name, options) => {
      if (name === 'pickup') window.pickups++;
      return play(name, options);
    };
  });
  const pin = page.locator('#markers .key-item');
  const item = page.locator('#td-inventory [data-item]');
  const owned = () => page.evaluate(() => __night.S.hub.inventory);
  const ready = () => page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  const expand = async () => {
    await page.keyboard.press('F2');
    await menu.waitFor();
    assert.ok(await toggle.isHidden());
    await menu.getByText('Key Items', { exact: true }).click();
    await toggle.waitFor();
  };
  await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-tape.html?calm=1');
  await ready();
  await page.evaluate(async () => {
    window.__fast = true;
    __tape.state.frozen = true;
    const g = __game();
    Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'av' });
    __night.S.hub.returns = 1;
    g.w.room = 'av';
    g.w.visited.push('stairs', 'corridor', 'av');
    g.w.cleared.push('stairs', 'corridor', 'av');
    await __night.leaveTitle();
    __tape.film(100);
  });
  await expand();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  await shot('off');
  assert.equal(await menu.getByText('Pickup Jingle', { exact: true }).count(), 0);
  assert.equal(await menu.getByRole('button', { name: /Replay Pickup/i }).count(), 0);
  await trackPickup();
  assert.ok(await pin.isVisible());
  await toggle.click();
  await pin.waitFor({ state: 'detached' });
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await owned(), ['summer-hits']);
  const position = () => menu.evaluate(el => {
    const { left, top } = el.getBoundingClientRect();
    return [left, top];
  });
  const anchor = await position();
  await page.click('#night-inventory');
  await item.waitFor();
  assert.deepEqual(await position(), anchor);
  await page.keyboard.press('ArrowLeft');
  await page.locator('#td-dice').waitFor();
  assert.deepEqual(await position(), anchor);
  await page.keyboard.press('ArrowRight');
  await item.waitFor();
  await shot('inventory');
  const slots = await page.locator('.td-grid .tf').count();
  await page.keyboard.press('F2');
  await page.keyboard.press('F2');
  assert.deepEqual(await position(), anchor);
  await item.click();
  await page.click('[data-inspect]');
  await page.locator('#tape-inspect[open] .inspect-model').waitFor();
  assert.ok(!await menu.isVisible());
  await page.keyboard.press('Escape');
  await toggle.waitFor();
  assert.equal(await page.evaluate(() => window.pickups), 0);
  assert.ok(await item.evaluate(el => el.classList.contains('sel')));
  await toggle.click();
  await pin.waitFor({ state: 'attached' });
  assert.equal(await item.count(), 0);
  assert.equal(await page.locator('.td-description').textContent(), '');
  assert.equal(await page.locator('.td-grid .tf.empty').count(), slots);
  await toggle.click();
  await pin.waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await toggle.waitFor();
  assert.deepEqual(await position(), anchor);
  await page.reload();
  await ready();
  await page.evaluate(async () => {
    window.__fast = true;
    __tape.state.frozen = true;
    await __night.leaveTitle();
    __tape.film(100);
  });
  await expand();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(await pin.count(), 0);
  await shot('on');
  await trackPickup();
  await toggle.click();
  await pin.click();
  await page.locator('#tape-inspect > button').click();
  await toggle.waitFor();
  await pin.waitFor({ state: 'detached' });
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await owned(), ['summer-hits']);
  assert.equal(await page.evaluate(() => window.pickups), 1);
  assert.deepEqual(errors, []);
  console.log('F2 key items, inventory inspection, inventory sync, reload and real pickup passed.');
} finally {
  await browser.close();
  server.close();
}
