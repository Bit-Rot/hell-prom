import { openHarness } from '../tools/browser-harness.mjs';
import assert from 'node:assert/strict';

const { browser, server, base } = await openHarness();
const prefix = process.env.EXPERIMENTS_URL ?? base;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /INVALID/.test(m.text())) errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto(prefix + 'challenge-dialogue.html', { waitUntil: 'networkidle' });
  // Read both mint edges down a nearly horizontal section of Cut 1.
  // Request a redraw and sample the framebuffer before the browser composites it.
  const measure = (id = 'prototype', x = 0.36, topOnly = false) =>
    page.evaluate(
      ({ id, x, topOnly }) => {
        const canvas = document.querySelector('#' + id + ' canvas'),
          gl = canvas.getContext('webgl2');
        document.querySelector('#width').dispatchEvent(new Event('input'));
        const buffer = new Uint8Array(4 * canvas.height);
        gl.readPixels(Math.round(canvas.width * x), 0, 1, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
        let mint = 0;
        for (let i = topOnly ? 4 * Math.floor(canvas.height / 2) + 1 : 1; i < buffer.length; i += 4)
          if (buffer[i] > 140) mint++;
        return mint / (topOnly ? 1 : 2) / (canvas.width / canvas.clientWidth);
      },
      { id, x, topOnly },
    );
  const getSize = () => page.locator('#polygon canvas').evaluate((c) => [c.clientWidth, c.clientHeight]);
  const transform = () => page.locator('#prototype').evaluate((p) => getComputedStyle(p).transform);
  assert.match(await page.locator('#technique').textContent(), /Option 2/);
  assert.match(await page.locator('#polygon-title').textContent(), /Option 1/);
  assert.equal(await page.isChecked('#tail'), false);
  const cuts = new Set();
  for (const speech of [true, false]) {
    await page.setChecked('#tail', speech);
    for (const shape of ['2', '1', '0']) {
      await page.selectOption('#shape', shape);
      const cut = await page
        .locator('#reference .box:visible')
        .evaluate((el) => getComputedStyle(el).getPropertyValue('--cut'));
      cuts.add(cut);
      assert.match(await page.locator('#polygon-title').textContent(), /Option 1/);
    }
  }
  assert.equal(cuts.size, 6);
  const thin = await measure('polygon', 0.3, true);
  const thick = await measure('polygon', 0.69, true);
  console.log('Polygon at 85% variation', { thin, thick });
  assert.ok(thick - thin >= 2);
  await page.getByLabel('Option 1 variation in percent').fill('0');
  for (const name of ['Compact', 'Wide', 'Tall']) {
    await page.getByText(name, { exact: true }).click();
    const polygon = await measure('polygon');
    assert.ok(Math.abs(polygon - 5) < 0.7);
    const corrected = await measure();
    assert.ok(Math.abs(corrected - 5) < 0.7);
    await page.uncheck('#correct');
    const uncorrected = await measure();
    console.log(name, 'border px', { polygon, corrected, uncorrected });
    assert.ok(Math.abs(uncorrected - 5) > 0.5);
    await page.check('#correct');
  }
  const fixed = await page.locator('#polygon canvas').screenshot();
  await page.uncheck('#fixed');
  assert.ok(!fixed.equals(await page.locator('#polygon canvas').screenshot()));
  await page.selectOption('#shape', '1');
  await page.getByLabel('Width in pixels').fill('1080');
  await page.getByLabel('Height in pixels').fill('60');
  assert.deepEqual(await getSize(), [1080, 60]);
  await page.locator('#height').press('ArrowRight');
  assert.deepEqual(await getSize(), [1080, 61]);
  await page.selectOption('#rim', '#e64166');
  const shown = await transform();
  await page.uncheck('#compare');
  assert.ok(await page.locator('#reference').isHidden());
  assert.notEqual(shown, 'none');
  assert.equal(shown, await transform());
  await page.selectOption('#shape', '2');
  await page.check('#tail');
  await page.fill('#sample', 'A & B');
  await page.getByLabel('Shader border in pixels').fill('8');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('#copy');
  await page.waitForFunction(() =>
    document.querySelector('[role=status]').textContent.includes('Link copied'),
  );
  const url = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(url, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('#prototype .caption').textContent(), 'A & B');
  assert.equal(await page.inputValue('#shape'), '2');
  assert.equal(await page.inputValue('#variation'), '0');
  assert.equal(await page.isChecked('#fixed'), false);
  assert.ok(await page.isChecked('#tail'));
  assert.equal(await page.locator('#polygon .caption').textContent(), 'A & B');
  assert.equal(await page.inputValue('#border'), '8');
  assert.equal(await page.inputValue('#rim'), '#e64166');
  assert.deepEqual(await getSize(), [1080, 61]);
  await page.uncheck('#content');
  assert.equal(await page.locator('#prototype .caption').textContent(), '');
  await page.click('#reset');
  assert.deepEqual(await getSize(), [480, 116]);
  assert.equal(await page.inputValue('#variation'), '85');
  assert.ok(await page.isChecked('#fixed'));
  assert.ok(await page.locator('#reference').isVisible());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(prefix + 'challenge-dialogue.html', { waitUntil: 'networkidle' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Browser checks passed', prefix);
} finally {
  await browser.close();
  server.close();
}
