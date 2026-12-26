// Fixed UI and save fixtures. No campaign battles or balance measurements.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { openHarness } from '../tools/browser-harness.mjs';

const shipping = execFileSync(process.execPath, ['tools/build-shipping.mjs'], { encoding: 'utf8' }).trim();
assert.equal(existsSync(shipping + '/isometric/tape-cheats.mjs'), false);
assert.equal(existsSync(shipping + '/isometric/tape-jingles'), false);
const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 680 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const menu = page.locator('#tape-cheats');
  const button = id => menu.locator('[data-cheat="' + id + '"]');
  const ready = async () => page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  const f2 = () => page.keyboard.press('F2');
  const shot = async name => {
    if (process.env.EXPERIMENTS_EVIDENCE) await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/lp-' + name + '.jpg' });
  };
  await page.goto(base + shipping + '/isometric-tape.html?build=non-shipping&cheats=1');
  await ready();
  await f2();
  assert.equal(await menu.count(), 0);
  await page.evaluate(() => localStorage.clear());
  const detention = async () => {
    await page.waitForFunction(() => window.__night?.S.flags.intro && !__night.titled &&
      !__night.isBusy() && !document.querySelector('#game').inert);
    assert.deepEqual(await page.evaluate(() => {
      const { flags, party, inLobby, hub, seen } = __night.S;
      return [flags.at, flags.katzDown, seen.lobby, inLobby, hub.returns, party, __game().run.hp,
        __tape.state.dayRoom, __game().doors.map(d => d.id)];
    }), ['lobby', true, true, true, 0, ['sofia', 'mirlande', 'hunter'], 32, null, ['lobby/e']]);
    assert.equal(await page.locator('#night:visible, #night-card:visible, #battle:visible').count(), 0);
    assert.ok(!await button('skip').isVisible());
  };
  const fresh = base + 'isometric-tape.html?calm=1';
  await page.goto(fresh);
  await ready();
  await f2();
  await button('skip').click();
  await detention();
  assert.ok(await button('kill').isDisabled());
  await page.reload();
  await ready();
  await page.evaluate(() => __night.leaveTitle());
  await detention();

  // Stop inside the opening practice fight without resolving a turn.
  await page.evaluate(() => localStorage.clear());
  await page.goto(fresh);
  await ready();
  await page.evaluate(async () => {
    window.__fast = true;
    __tape.state.frozen = true;
    await __night.leaveTitle();
    for (let i = 0; i < 20 && document.querySelector('#night:not([hidden])'); i++) {
      document.querySelector('#night').click();
      await new Promise(resolve => setTimeout(resolve, 75));
    }
  });
  await page.locator('#battle').waitFor();
  await f2();
  await button('god').click();
  await Promise.all([page.waitForEvent('domcontentloaded'), button('skip').click()]);
  await ready();
  await detention();
  assert.equal(await button('god').getAttribute('aria-pressed'), 'true');
  await f2();
  await page.locator('[data-value="lobby/e"]').click();
  await page.locator('#night').waitFor();
  assert.match(await page.locator('#night').innerText(), /copy machine/);
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + 'isometric-tape.html?night=2&calm=1');
  await ready();
  await f2();
  assert.ok(await button('kill').isDisabled());
  await page.evaluate(async () => {
    window.__fast = true;
    __tape.state.frozen = true;
    __night.S.flags.at = 'lobby';
    await __night.leaveTitle();
  });
  await ready();
  await button('kill').waitFor();
  assert.ok(await button('kill').isEnabled());
  const hp = await page.locator('#hud .hp').boundingBox();
  const popup = await menu.boundingBox();
  assert.ok(Math.abs(popup.x - hp.x) <= 1 && popup.y >= hp.y + hp.height);
  await button('god').click();
  assert.equal(await page.evaluate(() => { __night.api.hurt(3); return __game().run.hp; }), 32);
  await button('god').click();
  assert.equal(await page.evaluate(() => { __night.api.hurt(3); return __game().run.hp; }), 29);
  await button('god').click();
  // Isolated overlay fixture, with no expedition, AI, rewards or playable moves.
  await page.evaluate(async () => {
    const { fight } = await import('./isometric/riso-battle.mjs');
    const { blank, starterDice } = await import('./isometric/riso-dice.mjs');
    const controls = __tape.state.night.controls;
    const fixture = {
      hp: 4, maxHP: 10, controls, art: './assets/favicon.png',
      foe: { name: 'Fixture', hp: 10, moves: [{ name: 'Test hit', dmg: 9 }] },
      dice: starterDice().map(d => ({ ...d, faces: Array.from({ length: 6 }, blank) })),
      onTurn: (out, s) => { window.hit = [out.taken, s.hp]; },
    };
    window.result = fight(fixture);
  });
  await page.waitForFunction(() => !!__tape.state.night.controls.win);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.hit);
  assert.deepEqual(await page.evaluate(() => window.hit), [10, 4]);
  await button('autoWin').click();
  assert.equal(await button('autoWin').getAttribute('aria-pressed'), 'true');
  assert.ok(await page.evaluate(async () => (await window.result).won));
  assert.equal(await page.locator('#battle').isVisible(), false);
  assert.deepEqual(await page.evaluate(async () => {
    const { fight } = await import('./isometric/riso-battle.mjs');
    return fight({ hp: 4, controls: __tape.state.night.controls });
  }), { hp: 4, won: true, turns: 0, helped: null });
  await button('autoWin').click();
  await page.keyboard.down('w');
  assert.equal(await page.evaluate(() => __tape.state.keys.KeyW), true);
  await page.keyboard.up('w');
  await shot('cheats');
  await page.locator('#night-dice').click();
  await button('spark').click();
  await button('supplies').click();
  await page.waitForFunction(() => document.querySelector('.td-purse').innerText.includes('SUPPLIES 5'));
  assert.match(await page.locator('.td-purse').innerText(), /SPARKS\s+1\s*SUPPLIES\s+5/);
  await shot('cheat-dice');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#td-inventory-tab').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Escape');
  assert.ok(await menu.isVisible());
  assert.ok(!await page.locator('#tape-dice').isVisible());
  await f2();
  assert.equal(await menu.count(), 0);
  await page.locator('#hud [data-op="menu"]').click();
  await f2();
  await button('supplies').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#panel').isVisible(), false);
  await page.waitForFunction(() => document.querySelector('#hud .supplies').innerText === '10');
  await page.reload();
  await ready();
  assert.deepEqual(await page.evaluate(() => [__night.S.sparks, __game().run.supplies]), [1, 10]);
  await page.evaluate(async () => { window.__fast = true; __tape.state.frozen = true; await __night.leaveTitle(); });
  await f2();
  await button('god').click();
  // Interrupt a suspended dialogue. Its continuation must never run in detention.
  await page.evaluate(() => { __night.talk('shaun'); });
  assert.ok(await page.evaluate(() => __night.isBusy()));
  await page.locator('#night').waitFor();
  await Promise.all([page.waitForEvent('domcontentloaded'), button('kill').click()]);
  await ready();
  await page.waitForFunction(() => window.__game?.()?.run.status === 'dead' && !document.querySelector('#night').hidden);
  assert.equal(await page.evaluate(() => __game().run.hp), 0);
  await page.evaluate(() => { window.__fast = true; __tape.state.frozen = true; });
  for (let i = 0; i < 60 && !await page.evaluate(() => __night.S.inLobby); i++) {
    await page.waitForTimeout(100);
    await page.evaluate(() => document.querySelector('#night:not([hidden])')?.click());
  }
  await ready();
  assert.deepEqual(await page.evaluate(() => [__night.S.inLobby, __night.S.hub.returns, __game().run.hp]), [true, 1, 32]);
  assert.equal(await button('god').getAttribute('aria-pressed'), 'true');
  assert.ok(await button('kill').isDisabled());
  assert.deepEqual(errors, []);
  console.log('Shipping, F2, intro skips, focus, resources, protection and death fixtures passed.');
} finally {
  await browser.close();
  server.close();
}
