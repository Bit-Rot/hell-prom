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
  await page.waitForSelector('#hand .stack');
  assert.equal(await page.locator('#options .stack').count(), 4);
  assert.equal(await page.locator('#hand .stack').count(), 4);
  assert.equal(await page.locator('#card option').count(), 93);
  // The top title field and bottom rules panel are blank on the frame.
  // Both the art window and the area behind the dice must be transparent.
  for (const stack of await page.locator('#options .stack').all()) {
    const layers = await stack.evaluate((el) =>
      [...el.children].map((c) => {
        const ctx = c.getContext('2d');
        const alpha = (x, y) => ctx.getImageData(x * 2, y * 2, 1, 1).data[3];
        return [c.dataset.layer, alpha(90, 80), alpha(125, 170)];
      }),
    );
    assert.deepEqual(layers, [
      ['art', 255, 255],
      ['frame', 0, 0],
      ['title', 0, 0],
      ['slots', 255, 0],
      ['rules', 0, 0],
    ]);
  }
  await page.click('#isolate');
  await page.reload();
  await page.waitForSelector('#hand .stack');
  assert.equal(await page.locator('canvas:visible').count(), 8);
  assert.equal(await page.locator('[data-layer=frame]:visible').count(), 8);
  await page.click('#all');
  for (const name of ['title', 'rules', 'frame', 'art', 'slots']) {
    const input = page.locator('#layers input[value=' + name + ']');
    await input.uncheck();
    assert.equal(await page.locator('canvas:visible').count(), 32);
    assert.equal(await page.locator('[data-layer=' + name + ']:visible').count(), 0);
    await input.check();
  }
  await page.click('[data-view=guide]');
  assert.match(await page.locator('#options .stack').first().getAttribute('aria-label'), /2 dice slots/);
  await page.locator('[data-view="live"]').click();
  await page.selectOption('#card', 'calibration-press');
  await page.check('#up');
  await page.locator('#options button').last().click();
  const selected = page.locator('#options [aria-pressed=true] .stack');
  assert.match(await selected.getAttribute('aria-label'), /^Calibration Press \+ · Even, Odd/);
  await page.reload();
  await page.waitForSelector('#hand .stack');
  assert.match(await page.locator('#scale').textContent(), /Bat wings/);
  assert.equal(
    await selected.getAttribute('aria-label'),
    await page.locator('#hand .stack').first().getAttribute('aria-label'),
  );
  await page.locator('#hand button').nth(1).focus();
  assert.match(await page.locator('#reading').textContent(), /^Strike \+/);

  await page.locator('#paintings').click();
  await page.waitForSelector('#hand .stack');
  assert.equal(await page.locator('#options a[download]').count(), 3);
  assert.match(await page.locator('#scale').textContent(), /Ember Ticket/);
  await page.click('#isolate');
  assert.equal(await page.locator('canvas:visible').count(), 7);
  await page.click('#all');
  const results = await page.evaluate(async () => {
    const { draw, layouts } = await import('./challenge/wireframe-layout.mjs');
    const { describe } = await import('./challenge/card-ui.mjs');
    const { prints } = await import('./challenge/illustrations.mjs');
    const stack = document.createElement('span');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const failures = [];
    let count = 0;
    for (const key of Object.keys(prints))
      for (const up of [false, true]) {
        const copy = { key, up };
        const { text, slots } = describe(copy);
        for (const [i, layout] of layouts.entries()) {
          const { size, lines, height, width, split, targets } = draw(stack, copy, i, false);
          if (layout.src) {
            // Every visible rule glyph must be on paper, clear of the ink and folded corners.
            const pixels = (layer) =>
              stack
                .querySelector('[data-layer=' + layer + ']')
                .getContext('2d')
                .getImageData(0, split * 2, 500, 700 - split * 2).data;
            const frame = pixels('frame'),
              rule = pixels('rules');
            for (let j = 0; j < rule.length; j += 4) {
              if (rule[j + 3] > 100 && (frame[j] < 165 || frame[j + 1] < 135 || frame[j + 3] < 230)) {
                failures.push({ key, up, layout: layout.name, issue: 'rules outside paper' });
                break;
              }
            }
          }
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
  assert.equal(results.count, 1674);
  await page.locator('#options button').nth(1).click();
  for (const width of [740, 390, 320, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForFunction(() => {
      const rect = document.querySelector('#options [aria-pressed=true] .stack').getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth;
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(overflow, 0, 'Page overflow at ' + width + 'px');
  }
  await page.locator('#compare').click();
  await page.waitForSelector('#hand .stack');
  assert.equal(await page.locator('#options .stack').count(), 4);
  await page.locator('#compare').click();
  await page.waitForSelector('#hand .stack');
  assert.equal(await page.locator('#options .stack').count(), 3);
  assert.match(await page.locator('#scale').textContent(), /Center notch/);
  await page.locator('#compare').click();
  await page.waitForSelector('#hand .stack');
  assert.equal(await page.locator('#options .stack').count(), 4);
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
