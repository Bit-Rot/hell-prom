// Fixed post-return Music Room and mid-run checkpoints. No combat automation.
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
const url = new URL('isometric-tape.html?calm=1', new URL(process.env.EXPERIMENTS_URL ?? '.', base)).href;
const key = 'hell-prom.experiments.tape-4.expedition.v4';
const wide = { width: 1180, height: 760 };
try {
  const errors = [];
  const page = await browser.newPage({ viewport: wide });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const ready = () => page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  const load = async first => {
    await page.goto(url);
    await ready();
    await page.evaluate(async first => {
      __tape.state.frozen = true;
      if (first) {
        const g = __game();
        Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'rehearsal' });
        __night.S.hub.returns = 1;
        g.w.room = 'rehearsal';
        g.w.visited.push('stairs', 'corridor', 'rehearsal');
        g.w.cleared.push('stairs', 'corridor', 'rehearsal');
      }
      await __night.leaveTitle();
      __tape.film(100);
    }, first);
    await ready();
  };
  const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const mark = id => page.locator('#markers [data-value="' + id + '"]');
  const sequence = async digits => {
    for (const i of digits) await mark('bank' + i).evaluate(b => b.click());
  };
  const shot = async name => {
    await page.evaluate(() => { __tape.film(110); __tape.film(115); });
    const png = await page.screenshot(process.env.EXPERIMENTS_EVIDENCE ?
      { path: process.env.EXPERIMENTS_EVIDENCE + '/mirror-' + name + '.png' } : {});
    const { data, width, height } = PNG.sync.read(png);
    return jsQR(data, width, height)?.data;
  };
  const here = () => page.evaluate(() => {
    const { stage, state } = __tape;
    return {
      room: stage.game.current, zoom: stage.zoom, x: stage.pose.target.x, z: stage.pose.target.z,
      spots: state.spots, lights: state.lights,
      facing: state.figures.filter(f => f.follow).map(f => f.model.rotation.y),
    };
  });
  const walk = async key => {
    await page.keyboard.down(key);
    await page.evaluate(() => {
      for (let i = 1; i <= 3; i++) __tape.film(__tape.state.manual + .15);
    });
    await page.keyboard.up(key);
    await page.evaluate(() => __tape.film(__tape.state.manual + .36));
  };
  await load(true);
  await walk('ArrowLeft');
  await sequence('102012'); // all on, wrong order, all off
  assert.equal((await here()).room, 'rehearsal');
  assert.ok(!await page.evaluate(() => !!__tape.state.crossing));
  const origin = await here();
  const run = await page.evaluate(() => __game().run);
  await sequence('0122021');
  const start = Date.now();
  await sequence('2');
  assert.ok(await page.locator('html.vhs #game[inert]').count());
  await page.keyboard.press('F2');
  assert.equal(await page.locator('#tape-cheats:visible').count(), 0);
  await page.waitForFunction(() => __tape.stage.game?.visit && __tape.state.crossing);
  await page.evaluate(() => __tape.film(105));
  assert.equal(await page.evaluate(() => __tape.play.snow), 1);
  await ready();
  assert.ok(Date.now() - start >= 2990);
  // The idle figures finish turning while the switches are being flipped.
  origin.facing = (await saved()).upsideDown.origin.spots.map(s => s.facing);
  assert.deepEqual((await saved()).run, run);
  assert.equal((await here()).room, 'mosaic');
  assert.equal(await page.locator('.map-door.locked:disabled').count(), 1);
  assert.equal(await page.locator('#markers .light-pin.live').count(), 1);
  assert.ok(await mark('return').isVisible());
  assert.ok(await page.evaluate(() => __tape.stage.camera.matrixWorld.elements[5] < 0));
  assert.equal(await shot('lit'), undefined);
  // Dragging the inverted picture right must move its projected controls right.
  const pinX = async () => (await mark('mosaic').boundingBox()).x;
  const x = await pinX();
  await page.mouse.move(440, 345);
  await page.mouse.down();
  await page.mouse.move(493, 345);
  await page.mouse.up();
  await page.evaluate(() => __tape.film(116));
  assert.ok(await pinX() > x + 24);
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => __tape.stage.zoom === -1);
  await page.evaluate(() => __tape.film(117));
  await page.mouse.wheel(0, -100);
  await page.waitForFunction(() => __tape.stage.zoom === 0);
  await page.evaluate(() => __tape.film(118));
  const before = await here();
  await walk('ArrowUp');
  const moved = await here();
  assert.ok(moved.spots[0].z > before.spots[0].z && moved.spots[0].x > before.spots[0].x);
  await page.mouse.click(wide.width / 2, wide.height / 2);
  await page.evaluate(() => __tape.film(__tape.state.manual + .15));
  assert.ok((await here()).spots[0].x > moved.spots[0].x);
  await mark('mosaic').click();
  await page.waitForFunction(() => __tape.stage.reveal.value === 1);
  assert.equal(await shot('dark'), '#gb0ehiOYdf1?Qv&D6nKuFmumh9sM4pn');
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForFunction(() => __tape.stage.camera.aspect === .5);
  assert.equal(await shot('portrait'), '#gb0ehiOYdf1?Qv&D6nKuFmumh9sM4pn');
  await page.waitForTimeout(300);
  const inside = await here();
  await page.setViewportSize(wide);
  await load(false);
  assert.deepEqual((await here()).spots, inside.spots);
  assert.equal(await shot('resume'), '#gb0ehiOYdf1?Qv&D6nKuFmumh9sM4pn');
  await mark('mosaic').click();
  await page.waitForFunction(() => __tape.stage.reveal.value === 0);
  assert.equal(await shot('relit'), undefined);
  await mark('return').click();
  await ready();
  assert.deepEqual(await here(), origin);
  assert.deepEqual((await saved()).run, run);
  assert.ok(!(await saved()).upsideDown);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Hold the destination open past the three-second minimum.
  await page.evaluate(() => {
    const stage = __tape.stage, present = stage.present;
    stage.present = async function (...args) {
      stage.present = present;
      await present.apply(stage, args);
      await new Promise(resolve => { window.finishLoading = resolve; });
    };
  });
  await sequence('01220212');
  assert.ok(await page.evaluate(() => __tape.state.crossing.quiet));
  await page.waitForFunction(() => !!window.finishLoading);
  await page.waitForTimeout(3100);
  assert.ok(await page.evaluate(() => document.querySelector('#game').inert && !__tape.state.crossing.fade));
  await page.evaluate(() => window.finishLoading());
  await ready();
  assert.equal((await here()).lights.mosaic, true);
  await mark('return').click();
  await ready();
  assert.deepEqual(await here(), origin);
  // A rejected room load must give the party back to the school.
  await page.evaluate(() => {
    const stage = __tape.stage, present = stage.present;
    stage.present = async function (...args) {
      stage.present = present;
      await present.apply(stage, args);
      throw Error('fixture load failure');
    };
  });
  await sequence('01220212');
  await ready();
  assert.deepEqual(await here(), origin);
  assert.equal(errors.length, 1);
  assert.match(errors.pop(), /fixture load failure/);
  assert.ok(!(await saved()).upsideDown);

  // A future entry in a generated wing, here staged as a saved visit.
  const fixture = await page.evaluate(async key => {
    const { begin } = await import('./isometric/expedition.mjs');
    const { floorLayout } = await import('./isometric/tape-layout.mjs');
    const { startVisit } = await import('./isometric/tape-upside-down.mjs');
    const data = JSON.parse(localStorage.getItem(key));
    const seed = 'stage-two-passage';
    const g = begin({ layout: 'field', seed }, data.profile, 0, true, floorLayout('field'));
    Object.assign(g.run, { hp: 16, supplies: 7, inventory: { fuse: 2 } });
    g.w.room = 'art';
    g.w.visited.push('art');
    g.w.cleared.push('art');
    data.run = g.run;
    Object.assign(data.night, { floorId: seed, night: 2, inLobby: false });
    Object.assign(data.night.flags, { left: true, at: 'art' });
    const [x, z] = g.encounter.rect;
    const spots = [2, 3, 4].map(i => ({ x: x * 8 + i, z: z * 8 + 4, facing: .6 }));
    data.upsideDown = startVisit('rehearsal', {
      floorId: seed, room: 'art', lights: { art: true }, spots, zoom: 0, target: [spots[0].x, spots[0].z],
    });
    localStorage.setItem(key, JSON.stringify(data));
    return { run: data.run, plan: g.plan, spots };
  }, key);
  await load(false);
  assert.equal((await here()).room, 'mosaic');
  await mark('return').click();
  await ready();
  assert.equal((await here()).room, 'art');
  assert.deepEqual((await here()).spots, fixture.spots.map(({ x, z }) => ({ x, z })));
  assert.deepEqual(await page.evaluate(() => __game().plan), fixture.plan);
  assert.deepEqual((await saved()).run, fixture.run);
  assert.deepEqual(errors, []);
  console.log('Music Room, inverted travel, desktop and portrait QR, reload and exact return passed.');
} finally {
  await browser.close();
  server.close();
}
