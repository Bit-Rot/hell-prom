// Fixed interaction contracts only. This is not balance evidence.
import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { names } from '../challenge/dice.mjs';
const { browser, server, base: local } = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const errors = [];
const storage = 'hell-prom.experiments.challenge.v1';
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 600,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.url());
    });
    page.on('dialog', (d) => d.accept());
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
    const click = async (op, value = '') => {
      const b = page.locator('[data-op="' + op + '"][data-value="' + value + '"]:visible').last();
      await activate(page, b);
    };
    const choose = async () => {
      await click('depart');
      for (const name of ['Holleigh', 'Hunter', 'Caleb']) await click('select', name);
      await click('start');
    };
    await page.goto(base + 'experiments.html');
    await activate(page, page.getByRole('button', { name: 'Play Challenge Dice', exact: true }));
    await page.waitForURL('**/isometric-challenge.html');
    await page.locator('#markers .vendor').waitFor();
    await page.evaluate(() => localStorage.setItem('hell-prom.experiments.riso-1.expedition.v2', 'unrelated'));
    for (const name of names) {
      await click('talk', name);
      assert.ok((await page.locator('dialog p').innerText()).startsWith('[PLACEHOLDER]'));
      await click('close');
    }
    await click('vendor');
    for (const value of ['Hammer', 'Heal', 'Fire']) await click('buy', value);
    assert.equal(await page.locator('[data-op=buy]:disabled').count(), 15);
    await click('remove', 0);
    await click('buy', 'Fire');
    await choose();
    await click('enter', 'w');
    await click('fight');
    await click('enter', 'w');
    await click('attempt');
    await click('roll');
    const rolled = await saved();
    assert.equal(rolled.pending.dice.length, 6);
    await page.reload();
    await page.locator('.dice').waitFor();
    assert.deepEqual(await saved(), rolled);
    await click('reroll');
    assert.equal((await saved()).luck, 5);
    await click('accept', 2);
    await click('roll');
    await page.locator('dialog .card.match').click();
    await click('continue');
    // Check all first-floor events on a fixed seed before testing the short run.
    await click('enter', 's');
    await click('continue');
    await click('enter', 'n');
    await click('enter', 'w');
    await click('restore', 'hp');
    await click('continue');
    await click('enter', 'n');
    await click('restore', 'sanity');
    await click('continue');
    await click('enter', 'w');
    await click('fight');
    await click('enter', 'w');
    await click('card', 'Strike');
    await click('roll');
    await click('accept', 1);
    await click('continue');
    await click('enter', 'e');
    await click('enter', 'n');
    await click('leave');
    await click('enter', 'n');
    await click('attempt');
    await click('roll');
    await click('accept', 2);
    await click('roll');
    await page.locator('dialog .card.match').click();
    await click('continue');
    await click('crate');
    await click('leave');
    await click('crate');
    await click('roll');
    await click('accept', 2);
    await click('continue');
    assert.equal(await page.locator('[data-op=crate]').count(), 0);
    await click('map');
    await click('travel', 0);
    assert.equal((await saved()).current, 0);
    await click('menu');
    await click('quit');
    assert.equal((await saved()).status, 'abandoned');
    await click('lobby');
    await click('menu');
    await click('settings');
    const fill = (name, v) => page.locator('[name="' + name + '"]').fill(String(v));
    await fill('rooms', 4);
    await page.locator('[type=submit]').click();
    assert.match(await page.locator('.error').innerText(), /Too many/);
    for (const k of ['combat', 'shop', 'treasure', 'mystery', 'rest']) await fill(k, 0);
    await fill('threshold', 4);
    await fill('seed', 'short');
    await page.locator('[type=submit]').click();
    await choose();
    for (const route of ['eennn', 'nnwwn', 'nwwnn']) {
      for (const dir of route) await click('enter', dir);
      assert.equal((await saved()).pending.kind, 'boss');
      await click('fight');
    }
    assert.equal((await saved()).status, 'won');
    assert.equal(await page.locator('dialog h2').innerText(), 'Run complete');
    await click('lobby');
    await page.reload();
    await page.locator('#markers .vendor').waitFor();
    assert.equal((await saved()).settings.seed, 'short');
    assert.equal(
      await page.evaluate(() => localStorage.getItem('hell-prom.experiments.riso-1.expedition.v2')),
      'unrelated',
    );
    await page.close();
    console.log('Challenge Dice passed at ' + width + ' × ' + height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
