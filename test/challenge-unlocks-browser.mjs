import assert from 'node:assert/strict';
import { lobby, step } from '../challenge/run.mjs';
import { starters } from '../challenge/unlocks.mjs';
import { openHarness } from '../tools/browser-harness.mjs';
const { browser, server, base } = await openHarness();
const url = (process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html';
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
    [844, 390],
    [320, 568],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.stack);
    });
    page.on('dialog', (d) => d.accept());
    page.setDefaultTimeout(6000);
    const get = (op, v = '') => page.locator('[data-op="' + op + '"][data-value="' + v + '"]');
    const click = (op, v) => get(op, v).click();
    const saved = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('hell-prom.experiments.challenge.v1')));
    const capture = async (label) => {
      if (!process.env.EXPERIMENTS_EVIDENCE) return;
      await page.waitForTimeout(300);
      await page.screenshot({
        path: process.env.EXPERIMENTS_EVIDENCE + '/' + width + '-prog-' + label + '.jpg',
      });
    };
    await page.goto(url);
    await get('unlocks').waitFor();
    await capture('start');
    await page.evaluate(
      (r) => localStorage.setItem('hell-prom.experiments.challenge.v1', JSON.stringify(r)),
      { ...lobby(), fractals: 117, cinder: 10, lifetimeEssence: 3 },
    );
    await page.reload();
    await click('depart');
    assert.deepEqual(await page.locator('.roster b').allTextContents(), ['Stasi', 'Mirlande', 'Hunter']);
    await click('close');
    await click('unlocks');
    await capture('choices');
    assert.equal(await get('unlock', 'plot-2').count(), 0);
    await click('unlock', 'plot-1');
    assert.equal(await page.locator('.earned').count(), 1);
    await page.locator('#hide-earned').check();
    assert.equal(await page.locator('.earned').count(), 0);
    await page.reload();
    await click('unlocks');
    assert.ok(await page.locator('#hide-earned').isChecked());
    assert.equal(await page.locator('.earned').count(), 0);
    for (const id of [
      'plot-2',
      'utility-2',
      'utility-3',
      'capacity-2',
      'join-Ryan',
      'join-Talia',
      'join-Caleb',
      'join-Nidal',
      'join-Wendy',
      'join-Shaun',
      'join-Holleigh',
      'exchange',
    ])
      await click('unlock', id);
    await page.locator('#unlock-group').selectOption({ label: 'Glue cards' });
    assert.equal(await page.locator('.learn').count(), 116);
    await page.locator('.learn').first().click();
    assert.equal(await page.locator('.learn').count(), 115);
    await click('close');
    await capture('grown');
    const pins = await page.locator('#markers button').evaluateAll((nodes) =>
      nodes.map((el) => {
        const { left, right, top, bottom } = (el.querySelector('span') ?? el).getBoundingClientRect();
        return { left, right, top, bottom, name: el.textContent };
      }),
    );
    for (const [i, a] of pins.entries())
      for (const b of pins.slice(i + 1)) {
        assert.ok(
          a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom,
          width + ' ' + a.name + ' and ' + b.name + ' overlap',
        );
      }
    await click('garden');
    await click('plant', '0');
    await click('close');
    await click('vendor');
    assert.equal(await page.locator('.stock button').count(), 25);
    assert.equal(await page.locator('.stock button:enabled').count(), 10);
    assert.deepEqual(
      await page
        .locator('.stock')
        .evaluateAll((rows) =>
          rows.map((row) => [...row.querySelectorAll('.price b')].map((b) => b.textContent)),
        ),
      [Array(10).fill('1'), Array(10).fill('3'), Array(5).fill('5')],
    );
    await capture('vendor');
    await click('buy', 'Hammer');
    await click('close');
    assert.equal((await saved()).fractals, 1);
    await click('depart');
    await capture('party');
    assert.ok(
      await page.locator('.roster .pair').evaluateAll((rows) =>
        rows.every((row) => {
          const box = row.closest('button').getBoundingClientRect();
          return [...row.children].every((icon) => {
            const bounds = icon.getBoundingClientRect();
            return bounds.left >= box.left && bounds.right <= box.right;
          });
        }),
      ),
    );
    for (const n of ['Stasi', 'Holleigh', 'Wendy']) await click('select', n);
    await click('start');
    await click('enter', 'e');
    await page.locator('.combat-hand').waitFor();
    assert.equal((await saved()).plots[0].age, 1);
    await click('menu');
    await click('reset');
    await click('simulator');
    await click('simulate', 'win');
    await click('garden');
    await click('harvest', '0');
    await click('close');
    await page.reload();
    await get('unlocks').waitFor();
    assert.equal((await saved()).utility.length, 1);
    assert.equal((await saved()).fractals, 68);
    await click('vendor');
    const premium = get('buy', '3:Hammer');
    const mesh = await premium.locator('.anchor').getAttribute('data-mesh');
    await premium.click();
    const purchased = await saved();
    assert.equal(purchased.fractals, 63);
    assert.deepEqual(purchased.utility.at(-1).faces.filter(Boolean), Array(5).fill('Hammer/Fire'));
    assert.equal(await page.locator('footer .anchor').last().getAttribute('data-mesh'), mesh);
    assert.equal(await page.locator('.stock button:enabled').count(), 0);
    await click('close');
    await click('unlocks');
    assert.ok(await page.locator('#hide-earned').isChecked());
    await page.locator('#hide-earned').uncheck();
    await page.reload();
    await click('unlocks');
    assert.ok(!(await page.locator('#hide-earned').isChecked()));
    await click('close');
    await click('menu');
    await click('wipe');
    await page.reload();
    await get('unlocks').waitFor();
    const state = await saved();
    assert.equal(state.fractals, 2);
    assert.deepEqual([state.unlocks, state.plots, state.utility], [[], [], []]);
    assert.equal(await page.locator('[data-op=talk]').count(), 3);
    const shopRun = step(
      lobby({ party: starters, unlocks: ['shop', 'shop-discount', 'utility-2', 'utility-3'] }),
      { type: 'start' },
    );
    shopRun.rooms[1].kind = 'shop';
    shopRun.silver = 100;
    await page.evaluate(
      (r) => localStorage.setItem('hell-prom.experiments.challenge.v1', JSON.stringify(r)),
      shopRun,
    );
    await page.reload();
    await click('enter', 'e');
    await page.locator('.offers s').waitFor();
    assert.equal(await page.locator('[data-op=buyCard]').count(), 3);
    assert.equal(await page.locator('[data-op=cleanse]').count(), 0);
    await capture('sale');
    const sale = (await saved()).pending.offers.find((o) => o.original);
    await click('buyCard', sale.key);
    assert.equal((await saved()).silver, 100 - sale.cost);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Unlocks, duplicate pools, harvest, save and reset passed', width, height);
  }
} finally {
  await browser.close();
  server.close();
}
