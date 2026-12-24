// Fixed pointer and keyboard routes, including redirects across a doorway.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';
import { routeLobby, short } from './challenge-fixture.mjs';
import { step } from '../challenge/run.mjs';

const { browser, server, base } = await openHarness();
const storage = 'hell-prom.experiments.challenge.v1';
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 640 },
    reducedMotion: 'no-preference',
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
  const pin = (op) => page.locator('#markers:not([inert]) [data-op=' + op + ']').first();
  const load = async (r) => {
    await page.evaluate(([k, value]) => localStorage.setItem(k, JSON.stringify(value)), [storage, r]);
    await page.reload();
    await pin('enter').waitFor();
  };
  const reached = (room) =>
    page.waitForFunction(([k, id]) => JSON.parse(localStorage.getItem(k)).current === id, [storage, room]);
  await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html');
  await pin('dummy').click();
  assert.equal(await page.locator('#encounter').isVisible(), false);
  await page.mouse.click(480, 330);
  await page.waitForTimeout(1500);
  assert.ok(!(await saved())?.practiceRolls);
  assert.equal(await page.locator('#encounter').isVisible(), false);
  await pin('vendor').click();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await pin('simulator').press('Enter');
  await page.locator('dialog[open] [data-op=simulate]').first().waitFor();
  assert.equal(await page.locator('dialog[open] [data-op=buy]').count(), 0);

  const run = step(
    routeLobby({ ...short, party: ['Stasi', 'Hunter', 'Ryan'], hallucinations: 0, silverPiles: 0 }),
    { type: 'start' },
  );
  run.rooms[1].kind = 'mystery';
  run.rooms[1].event = 'forge';
  await load(run);
  const door = pin('enter');
  const doorX = () => door.evaluate((node) => parseFloat(node.style.left));
  const startX = await doorX();
  const pan = async (button, x, y, dx) => {
    await page.mouse.move(x, y);
    await page.mouse.down({ button });
    await page.mouse.move(x + dx, y + Math.sign(dx) * 20, { steps: 4 });
    await page.mouse.up({ button });
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  };
  await pan('right', 480, 330, 70);
  const shifted = await doorX();
  assert.ok(shifted > startX + 50);
  await page.mouse.click(480, 330, { button: 'right' });
  await page.waitForTimeout(550);
  assert.equal(await doorX(), shifted);
  const box = await door.boundingBox();
  await pan('right', box.x + box.width / 2, box.y + box.height / 2, -70);
  assert.ok(Math.abs((await doorX()) - startX) < 5, JSON.stringify([startX, shifted, await doorX()]));
  await pan('left', 480, 330, 45);
  assert.ok((await doorX()) > startX + 30);
  assert.deepEqual(await saved(), run);
  await pin('enter').click();
  await page.mouse.click(480, 338);
  await page.waitForTimeout(900);
  assert.deepEqual(await saved(), run);
  assert.equal(await page.locator('#encounter').isVisible(), false);

  run.rooms[1].kind = 'empty';
  delete run.rooms[1].event;
  run.visited = [0, 1, 2, 3, 4];
  run.rooms[0].silverPile = true;
  run.rooms[4].hallucination = true;
  await load(run);
  await page.mouse.move(500, 310);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(1100);
  await pin('hallucination').click();
  await reached(1);
  assert.equal((await saved()).fractals, run.fractals);
  await pin('silverPile').press('Enter');
  await reached(0);
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).silver > 0, storage);
  const end = await saved();
  assert.ok(end.silver >= 12 && end.silver <= 18);
  assert.equal(end.fractals, run.fractals);
  assert.equal(end.rooms[4].hallucination, true);
  assert.equal(end.pending, null);
  assert.deepEqual(errors, []);
  console.log('Left and right panning, lobby, door, floor and cross-room redirects passed');
} finally {
  await browser.close();
  server.close();
}
