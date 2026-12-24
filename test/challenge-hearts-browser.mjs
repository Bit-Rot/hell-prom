import assert from 'node:assert/strict';
import { lobby, step } from '../challenge/run.mjs';
import { starters } from '../challenge/unlocks.mjs';
import { openHarness } from '../tools/browser-harness.mjs';
import { finish, short } from './challenge-fixture.mjs';
const storage = 'hell-prom.experiments.challenge.v1';
const enter = (r, value) => step(r, { type: 'enter', value });
const prepared = step(lobby({ ...short, party: starters, unlocks: ['exchange'] }), { type: 'start' });
let run = finish([...'eennn'].reduce(enter, prepared));
for (const dir of 'nnww') {
  run = enter(run, dir);
  if (run.rooms[run.current].gift) break;
}
assert.ok(run.rooms[run.current].gift);
run.hearts.Stasi = 4;
run.hearts.Hunter = 10;
run.gifts = 1;
const { browser, server, base } = await openHarness();
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
    [844, 390],
    [320, 568],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.stack);
    });
    page.on('dialog', (d) => d.accept());
    const get = (op, value = '') => page.locator('[data-op="' + op + '"][data-value="' + value + '"]');
    const click = (op, v) => get(op, v).click();
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
    const capture = async (name) => {
      if (!process.env.EXPERIMENTS_EVIDENCE) return;
      await page.waitForTimeout(400);
      await page.screenshot({
        path: process.env.EXPERIMENTS_EVIDENCE + '/' + width + '-heart-' + name + '.jpg',
      });
    };
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html');
    await get('unlocks').waitFor();
    await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, run]);
    await page.reload();
    await get('gift').waitFor({ state: 'attached' });
    await capture('room');
    assert.equal(await page.locator('.resources .essence').innerText(), '1');
    await click('gift');
    await get('give', 'Stasi').waitFor();
    assert.equal(await get('give', 'Hunter').count(), 0);
    await capture('give');
    await page.getByText('Keep gift', { exact: true }).click();
    assert.equal((await saved()).gifts, 2);
    await page.reload();
    await click('gifts');
    assert.equal(await get('gift').count(), 0);
    await click('give', 'Stasi');
    assert.equal((await saved()).hearts.Stasi, 5);
    assert.equal((await saved()).gifts, 1);
    await click('menu');
    await click('reset');
    await click('talk', 'Stasi');
    await capture('path');
    await page.locator('.starter-options button:enabled').click();
    assert.equal((await saved()).alternate.Stasi, true);
    await click('close');
    await click('exchange');
    await capture('exchange');
    await click('exchangeGift');
    assert.ok(await get('exchangeGift').isDisabled());
    await click('close');
    await page.reload();
    await get('exchange').waitFor();
    const state = await saved();
    assert.deepEqual(
      [state.gifts, state.fractals, state.bossEssence, state.hearts.Stasi, state.alternate.Stasi],
      [0, 7, 1, 5, true],
    );
    await click('menu');
    await click('wipe');
    assert.deepEqual(await saved(), lobby());
    assert.equal(await get('exchange').count(), 0);
    await click('depart');
    for (const name of starters) await click('select', name);
    await click('close');
    await click('simulator');
    await click('simulate', 'death-2');
    await get('give', 'Hunter').waitFor();
    await page.reload();
    await click('give', 'Hunter');
    assert.equal((await saved()).hearts.Hunter, 1);
    assert.equal(await get('talk', 'Hunter').locator('.bond-count').innerText(), '1');
    await click('simulator');
    await click('simulate', 'win');
    await page.getByText('Keep gift', { exact: true }).click();
    const kept = await saved();
    assert.equal(kept.gifts, 1);
    assert.equal(kept.bossEssence, 4);
    assert.ok(!kept.simulatedGift);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Gift pickup, banking, giving, hearts, starter, trade and reset passed', width, height);
  }
} finally {
  await browser.close();
  server.close();
}
