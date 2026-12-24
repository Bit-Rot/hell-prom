import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'challenge-frames.html');
  await page.locator('a[href="./challenge-wireframes.html"]').click();
  await page.waitForSelector('#hand canvas');
  assert.equal(await page.locator('#options canvas').count(), 3);
  assert.equal(await page.locator('#hand canvas').count(), 4);
  assert.equal(await page.locator('#card option').count(), 93);
  await page.locator('[data-view="live"]').click();
  await page.selectOption('#card', 'calibration-press');
  await page.check('#up');
  await page.locator('#options button').last().click();
  const selected = page.locator('#options [aria-pressed=true] canvas');
  assert.match(await selected.getAttribute('aria-label'), /^Calibration Press \+ · Even, Odd/);
  await page.reload();
  await page.waitForSelector('#hand canvas');
  assert.match(await page.locator('#scale').textContent(), /Corner tabs/);
  assert.equal(
    await selected.getAttribute('aria-label'),
    await page.locator('#hand canvas').first().getAttribute('aria-label'),
  );
  await page.locator('#hand button').nth(1).focus();
  assert.match(await page.locator('#reading').textContent(), /^Strike \+/);

  const results = await page.evaluate(async () => {
    const { draw, layouts } = await import('./challenge/wireframe-layout.mjs');
    const { describe } = await import('./challenge/card-ui.mjs');
    const { prints } = await import('./challenge/illustrations.mjs');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const failures = [];
    let count = 0;
    for (const key of Object.keys(prints))
      for (const up of [false, true]) {
        const copy = { key, up };
        const { text, slots } = describe(copy);
        for (const [i, layout] of layouts.entries()) {
          const { size, lines, height, width, split, targets } = draw(canvas, copy, i, false);
          ctx.font = 'bold ' + size + 'px Hand';
          if (
            lines.join(' ') !== text ||
            size < 17 ||
            lines.some((line) => ctx.measureText(line).width > width) ||
            334 - split < height + 10 ||
            split < 200 ||
            targets.length !== slots.length ||
            targets.some((x, j) => x < 32 || x > 218 || (j > 0 && x - targets[j - 1] < 64))
          ) {
            failures.push({ key, up, layout: layout.name, lines, size, height, split, targets });
          }
          count++;
        }
      }
    return { count, failures };
  });
  assert.deepEqual(results.failures, []);
  assert.equal(results.count, 558);
  await page.locator('#options button').nth(1).click();
  for (const width of [740, 390, 320, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForFunction(() => {
      const rect = document.querySelector('#options [aria-pressed=true] canvas').getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth;
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(overflow, 0, 'Page overflow at ' + width + 'px');
  }
  assert.deepEqual(errors, []);
  console.log(
    'Verified ' +
      results.count +
      ' prints, selection, upgrades, links, hand preview and viewport widths on ' +
      page.url(),
  );
} finally {
  await browser.close();
  server.close();
}
