// Fixed post-return Music Room and mid-run checkpoints. No combat automation.
import assert from 'node:assert/strict';
import { cards, tapeURL } from './tape-browser-target.mjs';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
const url = tapeURL(base);
const key = 'hell-prom.experiments.' + (cards ? 'cards-2' : 'tape-4') + '.expedition.v4';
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
      const { sound } = await import('./isometric/tape-sound.mjs');
      const sfx = sound.sfx.bind(sound);
      window.passageNoise = [];
      sound.sfx = (name, ...args) => {
        if (__tape.state.crossing && ['signal', 'rewind'].includes(name)) window.passageNoise.push(name);
        return sfx(name, ...args);
      };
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
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/mirror-' + name + '.png' });
  };
  const camera = () => page.evaluate(() => {
    const { camera, renderer, zoom } = __tape.stage;
    return [zoom, camera.matrixWorld.toArray(), camera.projectionMatrix.toArray(),
      renderer.domElement.width, renderer.domElement.height];
  });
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
  const clickFloor = async (x, z) => {
    const pixel = await page.evaluate(([x, z]) => {
      const { pose, camera } = __tape.stage;
      const p = pose.target.clone().set(x, 0, z).project(camera);
      return [innerWidth * (1 + p.x) / 2, innerHeight * (1 - p.y) / 2];
    }, [x, z]);
    await page.mouse.click(...pixel);
  };
  const arrived = async (x, z) => {
    // Wait for real frames and check the visible models, not just the route.
    await page.waitForFunction(() => !__tape.stage.walk);
    const party = await page.evaluate(() => __tape.state.figures.filter(f => f.follow)
      .map(f => [f.model.position.x, f.model.position.z]));
    assert.equal(party.length, 3);
    assert.ok(party.every(([a, b]) => Math.hypot(a - x, b - z) < 1.6), JSON.stringify(party));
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
  const loss = () => page.evaluate(() => {
    __tape.film(105);
    const hit = document.querySelector('#tape-hit');
    return [__tape.play.snow ?? 0, hit.offsetWidth > 0, ...hit.getContext('2d').getImageData(0, 0, 1, 1).data];
  });
  assert.deepEqual(await loss(), [0, true, 20, 32, 200, 255]);
  if (process.env.EXPERIMENTS_EVIDENCE)
    await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/mirror-loss.png' });
  await page.waitForFunction(() => __tape.state.crossing?.rewinding);
  assert.equal(await page.evaluate(() => { __tape.film(106); return __tape.play.rew; }), 1);
  await ready();
  assert.ok(Date.now() - start >= 2990);
  assert.deepEqual(await page.evaluate(() => window.passageNoise), []);
  // The idle figures finish turning while the switches are being flipped.
  origin.facing = (await saved()).upsideDown.origin.spots.map(s => s.facing);
  assert.deepEqual((await saved()).run, run);
  assert.equal((await here()).room, 'mosaic');
  assert.deepEqual((await saved()).night.hub.explored.upsideDown.visited, ['mosaic']);
  assert.equal(await page.locator('.map-door.locked:disabled').count(), 1);
  assert.equal(await page.locator('#markers .light-pin.live').count(), 1);
  assert.ok(await mark('return').isVisible());
  assert.ok(await page.evaluate(() => __tape.stage.camera.matrixWorld.elements[5] < 0));
  assert.equal(await page.locator('.map-door.unlocked.return-pin svg').innerHTML(),
    await page.locator('.map-door.locked svg').innerHTML());
  await shot('lit');
  const litCamera = await camera();
  // The very first click after entering must work without a keyboard step.
  await page.evaluate(() => { window.firstModel = __tape.state.figures.find(f => f.follow).model; });
  await clickFloor(4, -2);
  await arrived(4, -2);
  await shot('walk');
  await clickFloor(1, 5);
  assert.ok(await page.evaluate(() => !document.querySelector('#game').inert && !__tape.stage.busy));
  await clickFloor(-7, 2);
  await arrived(-7, 2);
  assert.ok(await page.evaluate(() => window.firstModel === __tape.state.figures.find(f => f.follow).model));
  await mark('mosaic').click();
  await shot('dark');
  assert.deepEqual(await camera(), litCamera);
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
  await clickFloor(0, 0);
  const motion = await page.evaluate(() => {
    const { stage } = __tape;
    const { duration, lag, paths } = stage.walk;
    __tape.film((stage.walk.start + 800) / 1000);
    return { duration, lag, origin: [paths[0][0].x, paths[0][0].z] };
  });
  assert.deepEqual(motion, { duration: 360, lag: 105, origin: [moved.spots[0].x, moved.spots[0].z] });
  await ready();
  assert.ok((await here()).spots[0].x > moved.spots[0].x + 3);
  await arrived(0, 0);
  await shot('party');
  assert.ok(await page.evaluate(() => __tape.state.figures.filter(f => f.follow).every(f => {
    let opaque = true;
    f.model.traverse(obj => { if (obj.material?.opacity < .5) opaque = false; });
    return opaque;
  })));
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForFunction(() => __tape.stage.camera.aspect === .5);
  await shot('portrait');
  const portrait = await camera();
  await mark('mosaic').click();
  await shot('portrait-lit');
  assert.deepEqual(await camera(), portrait);
  await mark('mosaic').click();
  await page.waitForTimeout(300);
  const inside = await here();
  await page.setViewportSize(wide);
  await load(false);
  assert.deepEqual(await page.evaluate(() => __night.S.hub.explored.upsideDown.visited), ['mosaic']);
  assert.deepEqual((await here()).spots, inside.spots);
  assert.equal((await here()).lights.mosaic, false);
  await shot('resume');
  await clickFloor(4, 3);
  await arrived(4, 3);
  const darkCamera = await camera();
  await mark('mosaic').click();
  await shot('relit');
  assert.deepEqual(await camera(), darkCamera);
  await mark('return').click();
  await ready();
  assert.deepEqual(await page.evaluate(() => window.passageNoise), []);
  assert.deepEqual(await here(), origin);
  assert.deepEqual((await saved()).run, run);
  assert.ok(!(await saved()).upsideDown);
  assert.deepEqual((await saved()).night.hub.explored.upsideDown.visited, ['mosaic']);
  assert.deepEqual((await saved()).night.hub.explored.lobby.visited, ['lobby', 'stairs', 'corridor', 'rehearsal']);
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
  assert.ok(await page.evaluate(() => document.querySelector('#game').inert && !__tape.state.crossing.rewinding));
  assert.deepEqual(await loss(), [0, true, 20, 32, 200, 255]);
  await page.evaluate(() => window.finishLoading());
  await ready();
  assert.equal((await here()).lights.mosaic, true);
  await clickFloor(-3, -4);
  await arrived(-3, -4);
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
  // End the generated run, then reopen the save after the return to detention.
  const explored = (await saved()).night.hub.explored;
  await page.evaluate(() => {
    window.__fast = true;
    Object.assign(__game().run, { status: 'dead', hp: 0 });
    __night.after();
  });
  await page.waitForFunction(() => {
    const box = document.querySelector('#night');
    if (!box.hidden) box.click();
    return __night.S.inLobby && !__night.isBusy() && !document.querySelector('#game').inert;
  }, null, { polling: 100 });
  assert.deepEqual((await saved()).night.hub.explored, explored);
  await load(false);
  assert.equal((await here()).room, 'lobby');
  assert.deepEqual(await page.evaluate(() => __night.S.hub.explored), explored);
  assert.deepEqual(await page.evaluate(() => __game().w.visited), explored.lobby.visited);
  assert.equal(await page.evaluate(() => __game().known('av')), false);
  assert.deepEqual(errors, []);
  console.log('Music Room, inverted travel, video loss, movement, desktop and portrait camera, exact return and exploration after death and reload passed.');
} finally {
  await browser.close();
  server.close();
}
