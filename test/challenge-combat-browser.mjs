// Reproduce individual direct choices in the HUD. No planner or shortcuts.
import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { lobby, step } from '../challenge/run.mjs';
const { browser, server, base: local } = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const root = process.env.EXPERIMENTS_EVIDENCE;
const storage = 'hell-prom.experiments.challenge.v1';
const errors = [];
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [740, 360],
    [320, 568],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 900,
      reducedMotion: width === 1280 ? 'no-preference' : 'reduce',
    });
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
    const op = (name, value = '') =>
      page.locator('[data-op="' + name + '"][data-value="' + value + '"]').first();
    const click = (name, value) => activate(page, op(name, value));
    const capture = async (name) => {
      if (!root) return;
      await page.waitForTimeout(430);
      await page.screenshot({ path: root + '/' + width + '-' + name + '.png' });
    };
    const run = step(lobby({ party: ['Stasi', 'Ryan', 'Talia'] }), { type: 'start' });
    await page.goto(base + 'isometric-challenge.html');
    const load = async (r) => {
      await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, r]);
      await page.reload();
    };
    await load(run);
    await click('enter', 'e');
    const portraits = page.locator('.combat-hand .portrait');
    if (width === 1280) {
      await page.locator('#encounter[data-framing=enter]').waitFor();
      assert.ok(await portraits.first().isHidden());
    }
    await page.locator('#encounter.fight:not([data-framing])').waitFor();
    await page.waitForFunction(
      () =>
        !document
          .querySelector('.combat-hand')
          .getAnimations({ subtree: true })
          .some((a) => a.playState === 'running'),
    );
    assert.equal(await portraits.count(), 4);
    assert.equal(
      await portraits.first().getAttribute('data-layers'),
      'stock background subject frame lettering sockets dice',
    );
    assert.ok(
      await portraits.evaluateAll((els) =>
        els.every((el) => {
          const r = el.getBoundingClientRect(),
            s = el.querySelector('.socket-hit').getBoundingClientRect();
          return (
            Math.abs(r.width * 1.4 - r.height) < 0.1 &&
            Math.abs(s.x + s.width / 2 - r.x - r.width / 2) < 1 &&
            Math.abs(s.y + s.height / 2 - r.y - (r.height * 304) / 350) < 1
          );
        }),
      ),
    );
    assert.ok(
      await page.locator('.duel .witch,.duel .pip').evaluateAll((els) =>
        els.every((el) => {
          const b = el.getBoundingClientRect();
          return (
            b.left >= 0 &&
            b.right <= innerWidth + 1 &&
            b.bottom <= innerHeight + 1 &&
            b.top > 0 &&
            el.scrollWidth <= el.clientWidth + 1
          );
        }),
      ),
      'control overflow at ' + width,
    );
    await capture('opening');
    await click('draw');
    assert.equal(await page.locator('dialog .portrait').count(), 5);
    await activate(page, page.locator('dialog .inspect-hit').first());
    assert.ok(await page.locator('.inspection p').first().isVisible());
    await capture('inspection');
    await page.keyboard.press('Escape');
    await page.locator('.collection').waitFor();
    await click('close');
    const mesh = await portraits.nth(1).getAttribute('data-mesh');
    const die = page.locator('[data-combat-die="11"]'),
      slot = page.locator('[data-place=":1:0"]');
    if (width === 1280) {
      await page.waitForTimeout(560);
      const a = await die.boundingBox(),
        b = await slot.boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
      await page.mouse.up();
    } else if (width === 740) {
      await die.press('Enter');
      await slot.press('Enter');
    } else {
      await die.tap();
      assert.ok(await slot.isEnabled());
      await slot.tap();
    }
    const cast = op('combat', 'play:1');
    await page.waitForSelector('[data-value="play:1"]:enabled');
    assert.equal(await portraits.nth(1).getAttribute('data-mesh'), mesh);
    await capture('socket');
    const snapshot = await saved();
    await page.reload();
    await cast.waitFor();
    assert.deepEqual(await saved(), snapshot);
    await activate(page, cast);
    await page.locator('[data-value="play:4"]').waitFor();
    assert.equal((await saved()).pending.combat.battle.enemies[0].hp, 13);
    await click('discardPile');
    assert.equal(await page.locator('dialog .portrait').count(), 1);
    await click('close');
    // Continue the first-bell CLI trace with the original HP, draws and rolls.
    async function place(die, card) {
      await activate(page, page.locator('[data-combat-die="' + die + '"]'));
      await activate(page, page.locator('[data-place=":' + card + ':0"]'));
      await click('combat', 'play:' + card);
      await page.locator('#encounter:not([inert])').waitFor();
    }
    await place(12, 3);
    await place(10, 9);
    await click('combat', 'end-turn');
    await page.locator('[aria-label*="unknown"]').waitFor();
    assert.ok(!(await page.locator('.pip small').evaluate((el) => /\d/.test(el.parentElement.textContent))));
    await place(15, 2);
    await activate(page, page.locator('[data-combat-die="13"]'));
    await activate(page, page.locator('[data-roll-again]'));
    assert.equal((await saved()).luck, 3);
    assert.equal((await saved()).pending.combat.battle.rerolls, 0);
    await place(16, 8);
    await page.locator('#encounter.reward').waitFor();
    assert.equal(await page.locator('.picker .portrait').count(), 3);
    await capture('victory');
    await click('skip');
    await page.locator('#encounter').waitFor({ state: 'hidden' });
    await page.locator('#encounter[data-framing]').waitFor({ state: 'detached' });
    await click('enter', 'n');
    await page.locator('#encounter.fight:not([data-framing])').waitFor();
    assert.equal(await portraits.count(), 4);
    assert.equal((await saved()).hp, 48);
    if (width === 1280) {
      const count = await page.evaluate(async () => {
        const { wrapEffect } = await import('./challenge/card-layer.mjs');
        const { prints, illustration } = await import('./challenge/illustrations.mjs');
        const { cards } = await import('./content.mjs');
        await document.fonts.ready;
        const c = document.createElement('canvas').getContext('2d');
        let n = 0;
        for (const key of Object.keys(prints)) {
          for (const front of [false, true]) illustration(c, key, front);
          for (const text of [cards[key].text, cards[key].upgraded]) {
            const { lines, size } = wrapEffect(c, text);
            if (lines.some((l) => c.measureText(l).width > 210) || lines.length * size * 1.1 > 81)
              throw Error(key);
            n++;
          }
        }
        return n;
      });
      assert.equal(count, 186);
      const legacy = {
        ...run,
        version: 9,
        party: ['Holleigh', 'Ryan', 'Wendy'],
        pending: { type: 'fight', kind: 'combat', damage: 4 },
      };
      delete legacy.deck;
      await load(legacy);
      await click('select', 'Hunter');
      await click('select', 'Mirlande');
      await click('resume');
      await page.locator('.combat-hand').waitFor();
      assert.equal((await saved()).hp, 48);
    }
    console.log('Combat HUD passed', width, height);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
