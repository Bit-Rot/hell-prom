// Fixed story and UI fixtures. Combat outcomes are supplied as saved states.
// No battle automation or balance assertions.
import assert from 'node:assert/strict';
import { cards, tapeURL } from './tape-browser-target.mjs';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 760 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const url = tapeURL(base);
  const shot = async name => {
    if (!process.env.EXPERIMENTS_EVIDENCE) return;
    await page.waitForTimeout(750);
    await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/lp-' + name + '.jpg' });
  };
  const click = selector => page.locator(selector).evaluate(el => el.click());
  const mark = id => click('#markers [data-value="' + id + '"]');
  const ready = async room => {
    await page.waitForFunction(id => window.__game?.()?.current === id && !__night.isBusy() &&
      !document.querySelector('#game').inert, room);
  };
  const dialogue = async () => page.evaluate(async () => {
    const lines = [];
    const box = document.querySelector('#night');
    for (let i = 0; i < 120; i++) {
      await new Promise(resolve => setTimeout(resolve, 70));
      if (!box.hidden) {
        if (box.querySelector('button')) throw Error('Unexpected choice');
        lines.push(box.innerText);
        box.click();
      } else if (!__night.isBusy() && !document.querySelector('#game').inert) return lines.join('\n');
    }
    throw Error('Scene stalled ' + lines.at(-1));
  });
  const load = async () => {
    await page.goto(url);
    await page.waitForFunction(() => window.__game?.()?.w);
    await page.evaluate(freeze => {
      window.__fast = true;
      __tape.state.frozen = freeze;
    }, !process.env.EXPERIMENTS_EVIDENCE);
  };
  await load();
  await page.evaluate(() => __night.leaveTitle());
  await page.waitForSelector('#night-card:not([hidden])');
  assert.match(await page.locator('#night-card').textContent(), /HELMSLEY/);
  if (cards) {
    // Advance the fixed hallway dialogue only, stopping at the first hand.
    await page.evaluate(async () => {
      for (let line = 0; line < 11; line++) {
        await new Promise(resolve => setTimeout(resolve, 70));
        document.querySelector('#night').click();
      }
    });
    await page.locator('#battle.cards .hand .tcard').first().waitFor();
    assert.deepEqual(await page.evaluate(() => __cardFight.party), ['sofia', 'mirlande']);
  }
  await load();
  assert.equal(await page.evaluate(() => !!__night.S.flags.intro), false);
  // Fixture immediately after the opening fight and search party decision.
  await page.evaluate(async () => {
    Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'lobby' });
    await __night.leaveTitle();
    await __night.api.redraw();
  });
  await ready('lobby');
  assert.deepEqual(await page.evaluate(() => __game().doors.map(d => d.id)), ['lobby/e']);
  await page.locator('[data-value="lobby/e"]').click();
  assert.match(await dialogue(), /weren’t stairs/);
  await ready('stairs');
  assert.equal(await page.locator('.map-door.locked:disabled').count(), 1);
  const wheel = deltaY => page.locator('#game canvas:first-child').evaluate((el, deltaY) =>
    el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })), deltaY);
  const zoom = () => page.evaluate(() => __tape.stage.lens.goal);
  assert.equal(await zoom(), 0.25);
  await shot('stairs');
  await wheel(1);
  assert.equal(await zoom(), -1);
  await page.locator('[data-value="descend"]').click();
  await dialogue();
  await ready('lobby');
  assert.equal(await zoom(), 0.25); // A new run starts at the middle stop.
  // Run supplies, tools and keys never occupy permanent slots.
  await page.evaluate(() => {
    __game().run.supplies = 20;
    Object.assign(__game().run.inventory, { fuse: 1, brass: 1 });
  });
  await page.click('#night-inventory');
  assert.equal(await page.locator('#td-inventory-tab').getAttribute('aria-selected'), 'true');
  const blanks = page.locator('#td-inventory .tf.empty');
  await blanks.nth(16).waitFor();
  assert.equal(await blanks.count() % 4, 0);
  const grid = await page.locator('.td-grid').boundingBox();
  const panel = await page.locator('#td-inventory').boundingBox();
  const mat = await page.locator('#td-inventory .td-mat').boundingBox();
  assert.ok(Math.abs(mat.y + mat.height - panel.y - panel.height) < 1);
  const last = await blanks.last().boundingBox();
  assert.ok(Math.abs(last.y + last.height - grid.y - grid.height) < 1);
  assert.equal(await page.locator('#td-inventory button').count(), 0);
  assert.equal(await page.locator('.td-description').textContent(), '');
  assert.equal(await page.locator('.td-purse').isVisible(), false);
  const frame = () => page.locator('.td-sheet').boundingBox();
  const bounds = await frame();
  const slot = await page.locator('.td-grid .tf').first().boundingBox();
  const description = await page.locator('.td-description').boundingBox();
  assert.ok(slot.x + slot.width < description.x && slot.width === slot.height);
  await shot('inventory');
  await page.keyboard.press('ArrowLeft');
  assert.deepEqual(await frame(), bounds);
  assert.doesNotMatch(await page.locator('.td-sheet').innerText(), /Three of you/);
  if (cards) {
    assert.equal(await page.getByRole('tab', { name: 'Deck' }).getAttribute('aria-selected'), 'true');
    await page.locator('#tape-deck .tcard').first().waitFor();
    assert.equal(await page.locator('.td-die').count(), 0);
  } else {
    const face = await page.locator('.net.big .tf').first().boundingBox();
    assert.equal(face.width, slot.width);
    await page.click('.net.big [data-f="1"]');
    assert.deepEqual(await frame(), bounds);
    await page.click('#td-inventory-tab');
    await page.click('#td-dice-tab');
    assert.equal(await page.locator('.net.big .tf.sel').getAttribute('data-f'), '1');
  }
  await page.keyboard.press('Escape');
  await page.click('#night-dice');
  assert.equal(await page.locator('#td-dice-tab').getAttribute('aria-selected'), 'true');
  await page.click('.td-close');

  // Only the test page has this unlock. It should follow the lobby through a reset.
  await page.evaluate(async () => {
    const { permanentItems } = await import('./isometric/tape-lobby.mjs');
    permanentItems.push({ id: 'fixture', name: 'Test item', description: 'Test description', icon: './assets/favicon.png' });
    __night.S.hub.inventory.push('fixture', 'summer-hits');
  });
  const starters = await page.evaluate(() => __night.S.cards);
  const first = await page.evaluate(() => __game().s.seed);
  await page.evaluate(() => {
    Object.assign(__game().run, { status: 'dead', hp: 0, supplies: 20 });
    if (__night.S.cards) {
      __night.S.cards.shared.push({ id: 'dread', up: 0 });
      __night.S.cards.hunter[0].up = 1;
      __night.S.sparks = 7;
    }
    __night.S.luck = 0;
    __night.S.dice.sofia = [];
    __night.S.sanity[0].tier = 3;
    __night.after();
  });
  assert.match(await dialogue(), /picked the lock/);
  await ready('lobby');
  assert.deepEqual(await page.evaluate(() => [__night.S.luck, __night.S.dice.sofia.length,
    __night.S.sanity[0].tier, __game().run.supplies, __game().run.hp]), [3, 6, 1, 0, 32]);
  if (cards) {
    assert.deepEqual(await page.evaluate(() => __night.S.cards), starters);
    assert.equal(await page.evaluate(() => __night.S.sparks ?? 0), 0);
  }
  assert.deepEqual(await page.evaluate(() => __game().w.visited), ['lobby', 'stairs']);
  assert.equal(await page.evaluate(() => __game().known('corridor')), false);
  await page.click('#night-inventory');
  await page.getByRole('button', { name: 'Test item' }).click();
  assert.equal(await page.locator('.td-description p').textContent(), 'Test description');
  await page.click('.td-close');
  await mark('lobby/e');
  await ready('stairs');
  assert.equal(await page.locator('.map-door.unlocked:enabled').count(), 2);
  await shot('open');
  await page.locator('[data-value="stairs/e"]').click();
  await ready('corridor');
  assert.equal(await page.locator('.map-door.locked:disabled').count(), 8);
  await shot('hall');
  await mark('corridor/w1');
  await ready('rehearsal');
  for (let i = 0; i < 3; i++) await mark('bank' + i);
  await mark('bank1');
  assert.equal(await page.locator('.light-pin.live').count(), 2);
  await mark('bank1');
  assert.equal(await zoom(), 0.25);
  await shot('lit');
  await mark('rehearsal/e');
  await ready('corridor');
  await mark('corridor/w7');
  await ready('av');
  await shot('av');
  await mark('av/e');
  await ready('corridor');
  await mark('corridor/w0');
  await ready('stairs');
  await mark('descend');
  await click('[data-go="stay"]');
  await ready('stairs');
  await mark('descend');
  await click('[data-id="hunter"].p-one');
  await click('[data-id="shaun"].p-one');
  await click('[data-go="go"]');
  await dialogue();
  const party = ['sofia', 'mirlande', 'shaun'];
  assert.notEqual(await page.evaluate(() => __game().s.seed), first);
  if (cards) await page.evaluate(() => {
    __night.S.cards.shared.push({ id: 'pep', up: 0 });
    __night.S.cards.shaun[0].up = 1;
    __night.S.sanity[0].state = 'cracked';
  });
  for (const night of [1, 2, 3]) {
    if (cards) assert.deepEqual(await page.evaluate(() => [
      __night.S.cards.shared.at(-1).id, __night.S.cards.shaun[0].up, __night.S.sanity[0].state,
    ]), ['pep', 1, 'cracked']);
    await ready('lobby');
    assert.deepEqual(await page.evaluate(() => [__night.S.night, __night.S.party]), [night, party]);
    await page.evaluate(n => {
      const g = __game();
      g.w.room = 'bell';
      g.w.visited.push('bell');
      g.w.cleared.push('bell');
      __night.S.flags.at = 'bell';
      g.run.hp = 7;
      if (n === 3) g.run.status = 'cleared';
      return __night.api.redraw();
    }, night);
    const lines = await dialogue();
    if (night === 3) {
      assert.match(lines, /WENDY/);
      assert.match(lines, /three hearts stop/);
      assert.match(lines, /last of the cake/);
      if (cards) assert.deepEqual(await page.evaluate(() => __night.S.cards), starters);
      break;
    }
    await ready('bell');
    await mark('bell/' + (night === 1 ? 'e' : 'w'));
    await ready('landing');
    if (night === 1) {
      await shot('landing');
      const plan = await page.evaluate(() => __game().plan);
      await load();
      await page.evaluate(() => __night.leaveTitle());
      await ready('landing');
      assert.deepEqual(await page.evaluate(() => __game().plan), plan);
      assert.deepEqual(await page.evaluate(() => __night.S.hub.inventory), ['fixture', 'summer-hits']);
      await mark('vending');
      await ready('landing');
      assert.equal(await page.evaluate(() => __game().run.hp), 32);
    }
    await wheel(1);
    assert.equal(await zoom(), -1);
    await mark('descend');
    await dialogue();
    assert.equal(await zoom(), -1); // The next floor keeps the exploration stop.
    await wheel(-1);
    assert.equal(await zoom(), 0.25);
    assert.equal(await page.evaluate(() => __game().run.hp), night === 1 ? 32 : 7);
  }
  await ready('lobby');
  assert.deepEqual(await page.evaluate(() => [__night.S.hub.returns, __night.S.inLobby, __night.S.night,
    __tape.state.lights.bank1, __game().run.hp]), [2, true, 1, true, 32]);
  assert.deepEqual(await page.evaluate(() => __night.S.hub.inventory), ['fixture', 'summer-hits']);
  const remembered = async () => {
    const rooms = ['lobby', 'stairs', 'corridor', 'rehearsal', 'av'];
    assert.deepEqual(await page.evaluate(() => __game().w.visited), rooms);
    assert.deepEqual(await page.evaluate(() => __game().w.cleared), rooms);
    assert.ok(await page.evaluate(() => __game().w.visited.every(id =>
      __game().known(id) && __tape.stage.world.getObjectByName(id))));
    assert.equal(await page.evaluate(() => __game().known('class-w3')), false);
  };
  await remembered();
  await load();
  await page.evaluate(() => __night.leaveTitle());
  await ready('lobby');
  await remembered();
  await mark('lobby/e');
  await ready('stairs');
  await mark('stairs/e');
  await ready('corridor');
  await mark('corridor/w7');
  await ready('av');
  await remembered();
  if (cards) {
    // A later death must not restore a night-two deck or replay the lock scene.
    await mark('av/e');
    await ready('corridor');
    await mark('corridor/w0');
    await ready('stairs');
    await mark('descend');
    await click('[data-id="hunter"].p-one');
    await click('[data-id="caleb"].p-one');
    await click('[data-go="go"]');
    await dialogue();
    await ready('lobby');
    await page.evaluate(() => {
      const g = __game();
      g.run.pending = { type: 'boss' };
      g.run.hp = 7 + g.damage('boss');
      g.resolve({ type: 'resolve-boss' });
      __night.S.flags.at = 'bell';
      return __night.api.redraw();
    });
    await dialogue();
    await ready('bell');
    await mark('bell/e');
    await ready('landing');
    await mark('descend');
    await dialogue();
    await ready('lobby');
    assert.equal(await page.evaluate(() => __night.S.night), 2);
    await page.evaluate(() => {
      const g = __game();
      __night.S.cards.shared.push({ id: 'dread', up: 0 });
      g.run.hp = 1;
      g.run.pending = { type: 'boss' };
      g.resolve({ type: 'resolve-boss' });
      return __night.api.redraw();
    });
    const third = await dialogue();
    assert.match(third, /003.*Sofia.*Mirlande.*Caleb/i);
    assert.doesNotMatch(third, /picked the lock/);
    await ready('lobby');
    await load();
    await page.evaluate(() => __night.leaveTitle());
    await ready('lobby');
    assert.deepEqual(await page.evaluate(() => [__night.S.hub.returns, __night.S.inLobby,
      __night.S.night, __night.S.cards, __night.S.homecoming ?? null]), [3, true, 1, starters, null]);
    await remembered();
  }
  assert.deepEqual(errors, []);
  console.log('Tape lobby, death, party selection, landings, resume and final return passed.');
} finally {
  await browser.close();
  server.close();
}
