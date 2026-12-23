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
  const measure = () =>
    page.evaluate(() => {
      const canvas = document.querySelector('canvas'),
        gl = canvas.getContext('webgl2');
      document.querySelector('#width').dispatchEvent(new Event('input'));
      const buffer = new Uint8Array(4 * canvas.height);
      gl.readPixels(Math.round(canvas.width * 0.36), 0, 1, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
      let mint = 0;
      for (let i = 1; i < buffer.length; i += 4) if (buffer[i] > 140) mint++;
      return mint / 2 / (canvas.width / canvas.clientWidth);
    });
  const getSize = () => page.locator('canvas').evaluate((c) => [c.clientWidth, c.clientHeight]);
  const transform = () => page.locator('#prototype').evaluate((p) => getComputedStyle(p).transform);
  assert.match(await page.locator('#technique').textContent(), /Option 2/);
  for (const name of ['Compact', 'Wide', 'Tall']) {
    await page.getByText(name, { exact: true }).click();
    const corrected = await measure();
    assert.ok(Math.abs(corrected - 5) < 0.7);
    await page.uncheck('#correct');
    const uncorrected = await measure();
    console.log(name, 'border px', { corrected, uncorrected });
    assert.ok(Math.abs(uncorrected - 5) > 0.5);
    await page.check('#correct');
  }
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
  assert.equal(await page.inputValue('#border'), '8');
  assert.equal(await page.inputValue('#rim'), '#e64166');
  assert.deepEqual(await getSize(), [1080, 61]);
  await page.uncheck('#content');
  assert.equal(await page.locator('#prototype .caption').textContent(), '');
  await page.click('#reset');
  assert.deepEqual(await getSize(), [480, 116]);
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
