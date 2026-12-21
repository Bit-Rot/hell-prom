// Fixed render, navigation and persistence cases for the exterior study.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { openHarness, action, revealDialogueLine } from '../tools/browser-harness.mjs';
import { begin } from '../isometric/expedition.mjs';
import { layouts } from '../isometric/exterior.mjs';

const { browser, server, base: local } = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const dir = process.env.EXPERIMENTS_EVIDENCE ?? 'out/playtest/ward';
const key = 'hell-prom.experiments.exterior-art-1.expedition.v1';
const errors = [];
try {
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(10000);
  page.on('console', (message) => {
    if (message.type() === 'error' && /WebGLProgram|Shader Error/i.test(message.text()))
      errors.push(message.text());
  });
  page.on('pageerror', (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  const shot = async (name) => {
    await page.screenshot({ path: dir + '/' + name + '.png' });
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).run, key);
  const door = (id) => page.locator('.map-door[data-value="' + id + '"]');
  await page.goto(base + 'experiments.html');
  await page.getByRole('link', { name: 'Inspect the 3D models' }).click();
  await page.locator('#status').waitFor({ state: 'hidden' });
  const total = Number(await page.locator('#count').textContent());
  assert.ok(total > 0);
  await shot('studio');
  await page.mouse.move(475, 390);
  await page.mouse.down();
  await page.mouse.move(673, 298, { steps: 6 });
  await page.mouse.up();
  await page.mouse.wheel(0, -260);
  await shot('pan');
  await button('Fit').click();
  const stats = await page.evaluate(async () => {
    const T = await import('./isometric/three.mjs');
    const { wardModel, wardTextures } = await import('./isometric/ward.mjs');
    const renderer = new T.WebGLRenderer();
    renderer.setSize(540, 360);
    const camera = new T.PerspectiveCamera(34, 1.5, 2, 1000);
    camera.position.set(18, 19, 18);
    camera.lookAt(0, 1, 0);
    const scene = new T.Scene();
    const textures = await wardTextures();
    scene.add(wardModel(textures));
    renderer.render(scene, camera);
    const { calls, triangles } = renderer.info.render;
    const pixels = [...textures.values()].reduce((s, t) => s + t.image.width * t.image.height, 0);
    renderer.dispose();
    return { calls, triangles, pixels };
  });
  assert.equal(stats.triangles, total);
  console.log('Batched room', stats);
  await button('Both').click();
  await shot('overlay');
  await button('Texture').click();
  await button('Solo Island').click();
  await button('Parts of Island').click();
  await shot('island');
  await page.locator('#pitch').fill('23');
  await shot('low-island');
  await page.selectOption('#camera', { label: 'Orthographic' });
  await page.locator('#pitch').fill('55');
  const layer = (name) => page.getByLabel(name, { exact: true });
  await layer('Shallows').uncheck();
  await shot('salt-bank');
  await button('Solo Island').click();
  for (const label of [
    'Salt bank',
    'Eroded rim',
    'Bed outcrop',
    'South spill',
    'Near spill',
    'West spill',
    'East spill',
    'North spill',
  ])
    await layer(label).uncheck();
  assert.equal(Number(await page.locator('#count').textContent()), 2);
  await shot('shallows-only');
  await page.locator('#pitch').fill('35.26');
  await page.selectOption('#camera', { label: 'Perspective' });
  await button('Solo South bed').click();
  await button('Parts of South bed').click();
  await button('Wireframe').click();
  await shot('wires');
  await button('Texture').click();
  await page.selectOption('#camera', { label: 'Orthographic' });
  await shot('ortho-bed');
  await page.getByLabel('Headboard', { exact: true }).first().uncheck();
  await page.getByLabel('Footboard', { exact: true }).first().uncheck();
  await page.getByLabel('Pillow', { exact: true }).first().uncheck();
  await page.getByLabel('Blanket', { exact: true }).first().uncheck();
  assert.ok(Number(await page.locator('#count').textContent()) < total);
  await shot('uncovered');
  await button('Show all').click();
  assert.equal(Number(await page.locator('#count').textContent()), total);
  await shot('orthographic');
  await button('Solo White tree').click();
  await page.locator('#pitch').fill('31');
  await page.selectOption('#camera', { label: 'Perspective' });
  await shot('tree-low');
  await page.locator('#pitch').fill('51');
  await shot('tree-high');
  await button('Show all').click();
  for (const [name, angle] of [
    ['Overview', 55],
    ['Close', 23],
    ['Explore', 45],
  ]) {
    await button(name).click();
    assert.equal(await page.locator('#degrees').textContent(), angle + '°');
    await shot(name);
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await button('Fit').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot('viewer-' + width);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(base + 'isometric-exterior-1.html?play=1&layout=west');
  await door('lobby/n').waitFor();
  assert.equal(await page.locator('.map-door:not(.threshold)').count(), 0);
  await shot('lobby');
  if (!process.env.EXPERIMENTS_URL) {
    let release;
    const pause = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(
      '**/ward/linen.webp',
      async (route) => {
        await pause;
        await route.abort();
      },
      { times: 1 }
    );
    await button('Scout a door').click();
    await door('lobby/n').click();
    await page.locator('canvas[data-loading="lobby"][data-rooms="1"]').waitFor();
    release();
    await button('Retry').waitFor();
    assert.deepEqual((await saved()).wing.scouted, ['nurse']);
    await button('Retry').click();
    await page.locator('canvas[data-room="lobby"][data-rooms="2"]:not([data-loading])').waitFor();
    await shot('scouted');
  }
  await door('lobby/n').click();
  const painted = page.locator('canvas[data-painted="nurse"]');
  await painted.waitFor();
  assert.ok(await door('nurse/s').isVisible());
  assert.ok(await door('nurse/s').isDisabled());
  assert.ok(await door('lobby/n').isDisabled());
  const beat = async (name) => {
    await page.locator('#dialogue[data-beat="' + name + '"]').waitFor();
    await revealDialogueLine(page);
    await action(page, 'dialogue-advance').click();
  };
  for (let i = 0; i < 4; i++) await beat('intro-' + i);
  await action(page, 'dialogue-choose', 1).click();
  for (let i = 0; i < 2; i++) await beat('response-1-' + i);
  const cabinet = page.locator('.feature-pin.painted[data-value="nurse/medicine"]');
  await cabinet.waitFor();
  await shot('game');
  // Click through the exploration lens. The first location is in the red water.
  async function walk(x, z) {
    const depth = 31 - (x + z) / 2 + 0.72 * Math.SQRT1_2;
    const k = 360 / (depth * Math.tan((17 * Math.PI) / 180));
    await page.mouse.click(640 + (x - z) * Math.SQRT1_2 * k, 360 + ((x + z) / 2 + 0.72 * Math.SQRT1_2) * k);
    await page.waitForFunction(
      ([k, u, v]) => {
        const p = JSON.parse(localStorage.getItem(k)).run.wing.point;
        return p && Math.abs(p[0] - u) < 0.015 && Math.abs(p[1] - v) < 0.015;
      },
      [key, 0.5 + x / 8, 0.5 + z / 20]
    );
    await page.locator('canvas[data-painted="nurse"]:not([data-loading])').waitFor();
  }
  await walk(2, -5.4);
  await shot('shallows');
  await walk(-2.55, 5.05);
  await shot('behind-rail');
  await walk(0.6, 2);
  await cabinet.click();
  await cabinet.waitFor({ state: 'detached' });
  assert.equal((await saved()).inventory.aid, 1);
  await page.reload();
  await painted.waitFor();
  assert.equal((await saved()).inventory.aid, 1);
  assert.equal(await cabinet.count(), 0);
  await shot('after');
  const before = await saved();
  for (const [id, room] of [['nurse/s', 'lobby'], ['lobby/n', 'nurse']]) {
    const arrow = door(id);
    assert.ok(await arrow.evaluate((el) => el.matches('.threshold[data-move]')));
    await arrow.click();
    await page.locator('canvas[data-painted="' + room + '"]').waitFor();
    const run = await saved();
    assert.equal(run.pending, null);
    assert.deepEqual(run.wing.visited, before.wing.visited);
    assert.equal(run.metrics.rooms, before.metrics.rooms);
    assert.equal(run.inventory.aid, 1);
    assert.equal(await cabinet.count(), 0);
    await shot('return-' + room);
  }
  assert.equal((await saved()).metrics.revisits, before.metrics.revisits + 2);
  await door('nurse/e').click();
  await page.locator('canvas[data-room="math"][data-painted="math"]').waitFor();
  const fixture = async (layout, room) => {
    const { run, profile } = begin({ layout }, undefined, 0, false, layouts);
    run.wing.room = room;
    run.wing.visited = [room];
    run.wing.cleared = [room];
    await page.evaluate(
      ([k, s]) => localStorage.setItem(k, JSON.stringify(s)),
      [key, { run, profile, revision: 'fixture' }]
    );
    await page.goto(base + 'isometric-exterior-1.html?resume=1');
    await page.locator('canvas[data-room="' + room + '"]').waitFor();
  };
  for (const layout of ['field', 'east']) {
    await fixture(layout, 'nurse');
    assert.equal(await painted.count(), 0);
    assert.equal(await page.locator('.feature-pin:not(.painted)[data-value="nurse/medicine"]').count(), 1);
  }
  await fixture('west', 'math');
  await door('math/w').click();
  await painted.waitFor();
  // In the most crowded map view neither arrow may steal its opposite's click.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const layout of Object.keys(layouts)) {
    const g = begin({ layout }, undefined, 0, false, layouts);
    g.w.visited = g.w.cleared = Object.keys(g.school).filter(id => id !== 'bell');
    g.w.unlocked = ['backstage', 'drain'];
    await page.evaluate(
      ([k, s]) => localStorage.setItem(k, JSON.stringify(s)),
      [key, { run: g.run, profile: g.profile, revision: 'fixture' }]
    );
    await page.goto(base + 'isometric-exterior-1.html?resume=1');
    await page.locator('canvas[data-room="lobby"]:not([data-loading])').waitFor();
    await button('School overview').click();
    await shot(layout + '-exits');
    const arrows = page.locator('.map-door.threshold');
    assert.equal(await arrows.count(), g.w.cleared.flatMap(id => g.exits(id)).length);
    const blocked = await arrows.evaluateAll(buttons => buttons.filter(button => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') !== button;
    }).map(button => button.dataset.value));
    assert.deepEqual(blocked, [], layout);
  }
  assert.deepEqual(errors, []);
  console.log('Ward browser checks passed at ' + base + ' with ' + total + ' visible triangles');
} finally {
  await browser.close();
  server.close();
}
