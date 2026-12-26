// Fixed post-return save, real pickup, then step the deck in seconds.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const wide = { width: 1024, height: 680 }, narrow = { width: 390, height: 780 };
  const page = await browser.newPage({ viewport: wide, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => {
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/play-' + name + '.jpg', quality: 94 });
  };
  const url = new URL('isometric-tape.html', new URL(process.env.EXPERIMENTS_URL ?? '.', base)).href;
  const load = async first => {
    await page.goto(url);
    await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
    await page.evaluate(async first => {
      window.__fast = true;
      __tape.state.frozen = true;
      if (first) {
        const g = __game();
        Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'av' });
        __night.S.hub.returns = 1;
        g.w.room = 'av';
        g.w.visited.push('stairs', 'corridor', 'av');
        g.w.cleared.push('stairs', 'corridor', 'av');
      }
      await __night.leaveTitle();
      __tape.film(100);
      const play = __sound.sfx.bind(__sound);
      window.effects = [];
      __sound.sfx = (name, opts) => { effects.push(name); return play(name, opts); };
    }, first);
  };
  const resize = async viewport => {
    await page.setViewportSize(viewport);
    // The manual film clock can advance before the stage gets its resize event.
    await page.waitForFunction(() => __tape.stage.camera.aspect === innerWidth / innerHeight);
  };
  const ready = () => page.waitForFunction(() => !__night.isBusy() && !document.querySelector('#game').inert);
  const monitor = page.locator('[data-value="monitor"]');
  const choices = page.locator('#night .n-opts button');
  const menu = page.locator('#tape-cheats');
  const open = async () => {
    await monitor.evaluate(el => el.click());
    await choices.first().waitFor();
    assert.equal(await page.locator('#night .n-tag').textContent(), 'VHS player');
    assert.equal(await page.locator('#night .n-text').textContent(), 'Insert VHS tape');
  };
  const snapshot = () => page.evaluate(() => {
    const { stage, state } = __tape;
    return {
      room: stage.world.getObjectByName('av').uuid, markers: stage.marks.map(m => m.el.dataset.value),
      camera: stage.camera.matrixWorld.toArray(), target: stage.pose.target.toArray(), panned: stage.panned,
      zoom: stage.zoom, lens: stage.lens.goal, spots: state.spots,
      party: state.figures.map(f => [f.id, f.model.uuid, f.model.position.toArray(), f.model.rotation.y]),
      lights: state.lights, lamp: state.lamp, hub: __night.S.hub, map: __game().w, save: { ...localStorage },
    };
  });
  await load(true);
  const shipping = await page.evaluate(() => document.documentElement.dataset.build === 'shipping');
  const empty = await snapshot();
  await shot('desk');
  await page.getByRole('button', { name: 'Check the TV and VHS player' }).click();
  assert.match(await page.locator('#night').innerText(), /static.*VHS player.*slot.*PLAY/s);
  await shot('player');
  assert.equal(await choices.count(), 0);
  await page.locator('#night').click();
  await ready();
  assert.deepEqual(await snapshot(), empty);
  await page.locator('#markers .key-item').click();
  await page.locator('#tape-inspect > button').click();
  await ready();
  await page.evaluate(() => __tape.film(102));
  assert.deepEqual((await snapshot()).hub.inventory, ['summer-hits']);
  await load(false);
  assert.deepEqual((await snapshot()).hub.inventory, ['summer-hits']);
  assert.equal(await page.evaluate(() => __game().known('rehearsal')), false);
  const before = await snapshot();
  await open();
  assert.deepEqual(await choices.allTextContents(), ["1. Summer Hits '87", '2. Cancel']);
  await shot('picker');
  await page.keyboard.press('Escape');
  await ready();
  assert.deepEqual(await snapshot(), before);
  await open();
  await choices.last().click();
  await ready();
  assert.deepEqual(await snapshot(), before);

  let clock = 100;
  const film = t => page.evaluate(t => __tape.film(t), clock + t);
  const start = async key => {
    await open();
    await page.keyboard.press(key);
    await page.waitForFunction(() => !!__tape.stage.vhs);
    await film(0);
    assert.equal(await page.locator('#hud:visible,#osd:visible,#markers:visible,#night-controls:visible,#tape-cheats:visible').count(), 0);
  };
  const finish = async saved => {
    await film(10.4);
    await ready();
    clock += 12;
    await film(0);
    assert.deepEqual(await snapshot(), saved);
    assert.ok(await monitor.isVisible());
    assert.equal(await page.evaluate(() => __tape.u.tBlue.value), 0);
  };
  const blue = async () => {
    const filled = await page.evaluate(t => {
      __tape.film(t);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(__tape.play.canvas, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      return data.every((v, i) => i % 4 !== 2 || v > 110 && v > data[i - 1] + 60);
    }, clock + 2.05);
    assert.ok(filled, 'screen edges still visible before the blue cover');
  };
  await page.keyboard.press('F2');
  assert.equal(await menu.isVisible(), !shipping);
  await start('Enter');
  await film(1.35);
  await shot('slot');
  await blue();
  await shot('blue');
  for (const t of [2.26, 2.34, 2.46, 2.67]) {
    await film(t);
    assert.ok(await page.evaluate(() => __tape.play.tear > 0 && __tape.play.roll !== 0));
    await shot('tracking-' + t);
  }
  // Inspect the actual recording scene throughout the switch sequence.
  await page.evaluate(() => {
    const { stage } = __tape;
    const render = stage.renderer.render;
    const frames = [];
    window.finishCapture = () => {
      stage.renderer.render = render;
      return frames;
    };
    stage.renderer.render = function(scene, camera) {
      if (scene !== stage.scene) {
        let actors = 0;
        scene.traverse(o => { if (o.userData.pose) actors++; });
        frames.push({ actors, position: camera.position.toArray(), rotation: camera.quaternion.toArray() });
      }
      return render.call(this, scene, camera);
    };
  });
  await film(2.95);
  assert.deepEqual(await page.evaluate(() => {
    const { roll, tear, blue, snow } = __tape.play;
    return [roll, tear, blue, snow];
  }), [0, 0, 0, 0]);
  for (const key of ['F2', 'Escape', 'w', 'ArrowUp', 'e', 'Enter', 'Space']) await page.keyboard.press(key);
  await page.mouse.move(200, 200);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(380, 310);
  await page.mouse.up({ button: 'right' });
  await page.mouse.wheel(0, 100);
  assert.ok(await menu.isHidden());
  await page.evaluate(() => { __tape.strike(); __tape.glimpse(); });
  for (const [t, bits] of [[3.05,'111'], [3.72,'011'], [4.72,'010'], [5.72,'110'], [6.72,'100'], [7.72,'000']]) {
    await film(t);
    const frame = await page.evaluate(() => {
      const { u } = __tape;
      return [[2, 1, 0].map(i => Number(u.tBulbs.value[i * 4 + 3] > 0)).join(''),
        u.tLampOn.value, u.tBolt.value, u.tPale.value, u.tFlash.value, __tape.play.danger];
    });
    assert.deepEqual(frame, [bits, 0, 0, 0, 0, 0]);
    await shot(bits);
  }
  const frames = await page.evaluate(() => finishCapture());
  assert.ok(frames.length >= 6);
  assert.equal(frames[0].actors, 0);
  for (const frame of frames) assert.deepEqual(frame, frames[0]);
  // The room stays dark until the last five fields, then cuts straight to snow.
  await film(8.15);
  assert.equal(await page.evaluate(() => __tape.play.tear), 0);
  for (const t of [8.19, 8.26, 8.33, 8.4, 8.47]) {
    await film(t);
    assert.ok(await page.evaluate(() => {
      const { roll, tear, violet, snow } = __tape.play;
      return roll !== 0 && tear > 0 && violet > 0 && snow < 1;
    }));
    await shot('dropout-' + t);
  }
  await film(8.53);
  assert.deepEqual(await page.evaluate(() => {
    const { roll, tear, violet, snow } = __tape.play;
    return [roll, tear, violet, snow];
  }), [0, 0, 0, 1]);
  await shot('static');
  // Look for a frozen field or the same grain sliding across the screen.
  const correlations = await page.evaluate(clock => {
    const { play, film } = __tape;
    const { gl, canvas } = play;
    const k = canvas.height / play.res[1], size = 96, width = size * k;
    const pixels = new Uint8Array(width * width * 4);
    function field(t) {
      film(clock + t);
      gl.readPixels((canvas.width - width) / 2, (canvas.height - width) / 2,
        width, width, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      // Sample the same point on each scanline to exclude the CRT mask.
      const values = Float32Array.from({ length: size * size }, (_, i) =>
        pixels[4 * k * (Math.floor(i / size) * width + i % size)]);
      const mean = values.reduce((a, b) => a + b) / values.length;
      return values.map(v => v - mean);
    }
    const fields = [8.54, 8.56, 8.61, 8.68, 8.75].map(field);
    return fields.slice(1).map((b, i) => {
      const a = fields[i];
      let peak = 0;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        let aa = 0, bb = 0, ab = 0;
        for (let j = 3 * size; j < a.length - 3 * size; j++) {
          const v = a[j], w = b[j + y * size + x];
          aa += v * v;
          bb += w * w;
          ab += v * w;
        }
        peak = Math.max(peak, Math.abs(ab) / Math.sqrt(aa * bb));
      }
      return peak;
    });
  }, clock);
  console.log('Peak static correlations', correlations);
  assert.ok(correlations.every(r => r < 0.1), 'Static frame correlations ' + correlations);
  await film(10.15);
  assert.equal(await page.evaluate(() => __tape.play.snow), 1);
  assert.deepEqual(await snapshot(), before);
  await film(10.24);
  const fading = await page.evaluate(() => __tape.play.snow);
  assert.ok(fading > 0 && fading < 1);
  await film(10.35);
  assert.equal(await page.evaluate(() => __tape.play.snow), 0);
  await shot('return');
  await finish(before);
  assert.equal(await menu.isVisible(), !shipping);
  if (!shipping) await page.keyboard.press('F2');
  assert.deepEqual(await page.evaluate(() => effects.filter(x => ['insert', 'switch', 'signal'].includes(x))),
    ['insert', 'switch', 'switch', 'switch', 'switch', 'switch', 'signal']);

  // Render the actual sample through the game mixer. Catch a return to
  // the short decaying hiss, a clipped signal or a missing packaged WAV.
  const levels = await page.evaluate(async () => {
    const { Sound } = await import('./isometric/tape-sound.mjs');
    await __sound.staticReady;
    const rate = 48000, ctx = new OfflineAudioContext(1, rate * 2.8, rate);
    const audio = new Sound(ctx);
    audio.tvStatic = __sound.tvStatic;
    const source = audio.sfx('signal');
    const data = (await ctx.startRendering()).getChannelData(0);
    const rms = start => {
      const section = data.subarray(start * rate, (start + 0.1) * rate);
      return Math.sqrt(section.reduce((sum, v) => sum + v * v, 0) / section.length);
    };
    return { duration: source.buffer.duration, peak: data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0),
      levels: [0.05, 0.85, 1.56, 1.70].map(rms) };
  });
  assert.ok(Math.abs(levels.duration - 2.5) < 0.001); // Browser resampling can round by a sample.
  assert.ok(levels.peak < 1);
  assert.ok(levels.levels.slice(0, 3).every(v => v > 0.05), JSON.stringify(levels));
  assert.ok(levels.levels[3] < 0.001);

  // Alternate cast, visited room with a saved switch pattern and a long list.
  await page.evaluate(async () => {
    const { permanentItems } = await import('./isometric/tape-lobby.mjs');
    for (let i = 0; i < 20; i++) {
      const id = 'fixture-' + i;
      permanentItems.push({ id, name: 'Tape ' + i, recording: i === 0 ? 'missing' : 'music-lights' });
      __night.S.hub.inventory.push(id);
    }
    __night.S.party = ['shaun', 'nidal', 'caleb'];
    __game().w.visited.push('rehearsal');
    __game().w.cleared.push('rehearsal');
    Object.assign(__tape.state.lights, { av: true, bank0: false, bank1: true, bank2: true });
    Object.assign(__night.S.hub.lights, __tape.state.lights);
    await __redraw();
    __tape.film(112);
  });
  await resize(narrow);
  await open();
  assert.equal(await choices.count(), 21);
  await page.keyboard.press('End');
  assert.ok(await choices.last().evaluate(b => b === document.activeElement && b.parentNode.scrollTop > 0));
  await shot('scroll');
  await page.keyboard.press('Enter');
  await ready();
  for (const zoom of [-1, 1]) {
    await page.evaluate(zoom => {
      const { stage } = __tape;
      for (let i = 0; i < 2 && stage.zoom !== zoom; i++) stage.magnify(zoom);
    }, zoom);
    await page.mouse.move(200, 200);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(218, 210);
    await page.mouse.up({ button: 'right' });
    await film(0);
    const saved = await snapshot();
    assert.equal(saved.panned, true);
    assert.equal(saved.lens, zoom);
    await start('2');
    await blue();
    await film(3.45);
    await shot('portrait');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await film(33.45);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    clock += 30;
    await film(3.45);
    assert.equal(await page.evaluate(() => effects.at(-1)), 'insert');
    await resize(wide);
    await film(3.72);
    assert.equal(await page.evaluate(() => effects.at(-1)), 'switch');
    await shot('alternate');
    await resize(narrow);
    await film(9.2);
    await finish(saved);
  }
  // A bad recording must release its meshes and input lock even mid-frame.
  const saved = await snapshot();
  await page.evaluate(async () => {
    const { recordings } = await import('./isometric/tape-recordings.mjs');
    const make = recordings.get('music-lights');
    recordings.set('music-lights', (...args) => {
      const recording = make(...args);
      args[0].children[0].geometry.addEventListener('dispose', () => { window.disposed = true; });
      return { ...recording, frame() { throw Error('fixture failure'); } };
    });
  });
  await start('1');
  await film(4);
  await ready();
  assert.ok(await page.evaluate(() => window.disposed));
  assert.deepEqual(await snapshot(), saved);
  assert.ok(await monitor.isVisible());
  assert.equal(errors.length, 1);
  assert.match(errors[0], /VHS playback failed.*fixture failure/);
  console.log('VHS picker, replay, six light states, hidden tab, zoom, pan, resize and restoration passed:', shipping ? 'shipping' : 'non-shipping');
} finally {
  await browser.close();
  server.close();
}
