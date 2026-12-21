// Fixed camera, menu and interaction regressions. Use isolated saves for
// rooms that otherwise require a full expedition and combat to reach.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { openHarness } from '../tools/browser-harness.mjs';
import { begin } from '../isometric/expedition.mjs';
import { layouts, dioramas } from '../isometric/exterior.mjs';

const { browser, server, base: local } = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const dir = process.env.EXPERIMENTS_EVIDENCE ?? 'out/playtest/dioramas/browser';
const key = 'hell-prom.experiments.exterior-art-1.expedition.v1';
const failures = [];
const cases = [
  ['lobby', 'Reception'],
  ['math', 'Orrery'],
  ['library', 'Paper wave'],
  ['english', 'Raven'],
  ['shop', 'Tool tree'],
  ['cafe', 'Pomegranate'],
  ['security', 'Watchtower'],
  ['science', 'Storm flask'],
  ['courtyard', 'Cracked glass'],
  ['utility', 'Whirlpool'],
  ['music', 'Piano'],
  ['council', 'Balance'],
  ['art', 'Frame'],
  ['gym', 'School bell'],
  ['bell', 'Belfry'],
  ['hall', 'Lost property'],
  ['auditorium', 'Bell Door'],
  ['pool', 'Lifeguard chair'],
];
try {
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => {
    failures.push(e.message);
    console.log(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && /WebGLProgram|Shader Error/i.test(m.text())) failures.push(m.text());
  });
  page.setDefaultTimeout(30000);
  const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const pin = (id, f) => page.locator('.feature-pin.painted[data-value="' + id + '/' + f + '"]');
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).run, key);
  await page.goto(base + 'still-ward.html');
  for (const [id, part] of cases) {
    const { layout, title } = dioramas[id];
    const features = layouts[layout].plan[id].features.map((f) => f.id);
    await page.selectOption('#room', id);
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.locator('#status').waitFor({ state: 'hidden' });
    assert.ok(Number(await page.locator('#count').textContent()) > 50);
    await shot(id + '-viewer');
    await button('Solo ' + part).click();
    await button('Both').click();
    await shot(id + '-detail');
    await button('Show all').click();
    await button('Texture').click();
    await page.selectOption('#camera', { label: 'Orthographic' });
    await shot(id + '-ortho');
    await page.selectOption('#camera', { label: 'Perspective' });
    for (const angle of [23, 55]) {
      await page.locator('#pitch').fill(String(angle));
      await shot(id + '-' + angle);
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await button('Fit').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(id + '-mobile');
    await page.setViewportSize({ width: 1360, height: 850 });
    const { run, profile } = begin({ layout }, undefined, 0, false, layouts);
    run.wing.room = id;
    run.wing.visited = [id];
    run.wing.cleared = [id];
    Object.assign(run.inventory, { scrap: 2, fuse: 1, lockpick: 1, toolkit: 1 });
    await page.evaluate(
      ([k, save]) => localStorage.setItem(k, JSON.stringify(save)),
      [key, { run, profile, revision: 'fixture' }]
    );
    await page.goto(base + 'isometric-exterior-1.html?resume=1');
    await page.locator('canvas[data-painted="' + id + '"]').waitFor();
    for (const f of features) await pin(id, f).waitFor();
    await shot(id + '-game');
    if (id === 'pool' && (await pin(id, 'scoutCache').count())) {
      const before = (await read()).wing.charges;
      await pin(id, 'scoutCache').click();
      await pin(id, 'scoutCache').waitFor({ state: 'detached' });
      assert.ok((await read()).wing.charges > before);
    }
    if (id === 'gym') {
      await page.locator('.map-door[data-value="gym/n"]').click();
      await page.getByText(/Something wicked stirs/).waitFor();
      await page.reload();
      await page.locator('canvas[data-painted="gym"]').waitFor();
    }
    for (const f of features) {
      await pin(id, f).click();
      await pin(id, f).waitFor({ state: 'detached' });
    }
    if (id === 'hall') assert.equal((await read()).inventory.brass, 1);
    if (id === 'auditorium') {
      await page.locator('.map-door[data-value="auditorium/es"]').waitFor();
      await page.locator('.map-door[data-value="auditorium/n"]').click();
      await page.getByText(/Something wicked stirs/).waitFor();
    }
    if (id === 'pool') await page.locator('.map-door[data-value="pool/w"]').waitFor();
    await page.goto(base + 'still-ward.html?room=' + id);
    console.log(id, 'verified');
  }
  // Exercise the shared borders with real map visibility and without clearing a fight.
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.goto(base + 'isometric-exterior-1.html?play=1&layout=west');
  await page.locator('.map-door[data-value="lobby/e"]').click();
  await page.locator('canvas[data-painted="hall"]').waitFor();
  await page.locator('.map-door[data-value="hall/ne"]').click();
  await page.locator('canvas[data-painted="auditorium"][data-pitch="23.00"]').waitFor();
  await shot('auditorium-combat');
  const { run, profile } = begin({ layout: 'west' }, undefined, 0, false, layouts);
  run.wing.visited = run.wing.cleared = ['hall', 'lobby', 'auditorium', 'nurse', 'math'];
  for (const id of ['hall', 'auditorium', 'nurse', 'math', 'lobby']) {
    run.wing.room = id;
    await page.evaluate(
      ([k, save]) => localStorage.setItem(k, JSON.stringify(save)),
      [key, { run, profile, revision: 'fixture' }]
    );
    await page.goto(base + 'isometric-exterior-1.html?resume=1');
    await page.locator('canvas[data-room="' + id + '"][data-rooms="5"]:not([data-loading])').waitFor();
    await shot(id + '-map');
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
  server.close();
}
