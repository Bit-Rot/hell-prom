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
  console.log('Lobby, door, floor and cross-room redirects passed');
} finally {
  await browser.close();
  server.close();
}
