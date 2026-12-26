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
  const replay = menu.locator('[data-cheat="replay"]');
  const jingle = menu.getByRole('combobox', { name: 'Pickup jingle' });
  const trackPickup = () => page.evaluate(() => {
    const play = __sound.sfx.bind(__sound);
    window.pickups = [];
    __sound.sfx = (name, options) => {
      if (name === 'pickup') window.pickups.push(options.jingle.id);
      return play(name, options);
    };
  });
  const pin = page.locator('#markers .key-item');
  const item = page.locator('#td-inventory [data-item]');
  const owned = () => page.evaluate(() => __night.S.hub.inventory);
  const saved = () => page.evaluate(() => localStorage.getItem('hell-prom.experiments.tape-4.expedition.v4'));
  const ready = () => page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  const expand = async () => {
    await page.keyboard.press('F2');
    await menu.waitFor();
    assert.ok(await toggle.isHidden());
    await menu.getByText('Key Items', { exact: true }).click();
    await toggle.waitFor();
  };
  const preview = async () => {
    const before = await saved(), inventory = await owned();
    await replay.click();
    await page.locator('#tape-inspect[open] .inspect-model').waitFor();
    assert.ok(!await menu.isVisible());
    assert.equal(await page.locator('#tape-inspect #tape-hit').count(), 1);
    await page.keyboard.press('Escape');
    await replay.waitFor();
    assert.deepEqual(await owned(), inventory);
    assert.equal(await saved(), before);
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
  const before = await saved();
  await trackPickup();
  await menu.getByText('Pickup Jingle', { exact: true }).click();
  assert.equal(await jingle.inputValue(), '100');
  assert.equal(await jingle.locator('option').count(), 24);
  await jingle.selectOption({ label: 'Second Wind' });
  await menu.getByRole('button', { name: 'Next jingle' }).click();
  assert.equal(await jingle.inputValue(), 'C1');
  await menu.getByRole('button', { name: 'Previous jingle' }).click();
  await jingle.selectOption({ label: 'Lost and Found (Supersaw)' });
  await menu.locator('[data-jingle="stop"]').click();
  assert.ok(await page.evaluate(() => !__sound.stopPickup));
  await menu.locator('[data-jingle="play"]').click();
  assert.deepEqual(await page.evaluate(() => window.pickups), ['B4', 'C1', 'B4', 'C2', 'C2']);
  assert.equal(await saved(), before);
  await shot('jingles');
  await preview();
  await preview();
  assert.deepEqual(await page.evaluate(() => window.pickups.slice(5)), ['C2', 'C2']);
  assert.ok(await pin.isVisible());
  await toggle.click();
  await pin.waitFor({ state: 'detached' });
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await owned(), ['summer-hits']);
  await page.click('#night-inventory');
  await item.waitFor();
  await shot('inventory');
  const slots = await page.locator('.td-grid .tf').count();
  await item.click();
  await preview();
  assert.ok(await item.evaluate(el => el.classList.contains('sel')));
  await toggle.click();
  await pin.waitFor({ state: 'attached' });
  assert.equal(await item.count(), 0);
  assert.equal(await page.locator('.td-description').textContent(), '');
  assert.equal(await page.locator('.td-grid .tf.empty').count(), slots);
  await toggle.click();
  await pin.waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await replay.waitFor();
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
  await menu.getByText('Pickup Jingle', { exact: true }).click();
  assert.equal(await jingle.inputValue(), 'C2');
  await toggle.click();
  await pin.click();
  await page.locator('#tape-inspect > button').click();
  await replay.waitFor();
  await pin.waitFor({ state: 'detached' });
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await owned(), ['summer-hits']);
  assert.deepEqual(await page.evaluate(() => window.pickups), ['C2']);
  assert.deepEqual(errors, []);
  console.log('F2 key items, repeat previews, inventory sync, reload and real pickup passed.');
} finally {
  await browser.close();
  server.close();
}
