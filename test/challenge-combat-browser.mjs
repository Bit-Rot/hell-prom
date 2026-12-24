// Reproduce individual direct choices in the HUD. No planner or shortcuts.
import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { allHearts, catalogue } from './challenge-fixture.mjs';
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
      console.error(e.stack);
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
    const run = step(
      { ...lobby({ unlocks: catalogue, party: ['Stasi', 'Ryan', 'Talia'] }), hearts: allHearts },
      { type: 'start' },
    );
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
      'stock background subject frame title rules sockets',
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
    assert.equal(await page.locator('.piles [data-op=deck],.resources .silver').count(), 0);
    assert.equal(await page.locator('header > [data-op=deck] + [data-op=menu]').count(), 1);
    assert.equal(await page.locator('.stats .silver').innerText(), String(run.silver));
    assert.ok(
      await page.locator('.combat-tools').evaluate((el) => {
        const end = el.lastElementChild;
        const paper = getComputedStyle(end).getPropertyValue('--paper').trim();
        return (
          paper === '#38303b' &&
          getComputedStyle(end).getPropertyValue('--rim').trim() === '#ff4d66' &&
          [...el.children].slice(0, -1).every((b) => {
            const css = getComputedStyle(b);
            return (
              b.offsetWidth < end.offsetWidth &&
              b.offsetHeight < end.offsetHeight &&
              parseFloat(css.fontSize) < parseFloat(getComputedStyle(end).fontSize) &&
              css.getPropertyValue('--rim').trim() === '#dedbe1' &&
              css.getPropertyValue('--paper').trim() === '#34333c'
            );
          })
        );
      }),
    );
    const intent = async (label) => {
      await page.locator('.opponent .intent [aria-label="' + label + '"]').waitFor();
      assert.equal(await page.locator('.opponent .intent .battle-mark').count(), 1);
      assert.equal(await page.locator('.pip[data-face="?"]').count(), 0);
    };
    await page.getByRole('button', { name: 'End Fight (-6❤️)', exact: true }).waitFor();
    assert.equal(await page.locator('[data-op=autoBattle]').count(), 0);
    await intent('Attack 6');
    assert.equal(await page.locator('.opponent .powers .battle-mark').count(), 0);
    await capture('opening');
    await click('deck');
    assert.equal(await page.locator('dialog .portrait').count(), run.deck.length);
    await click('close');
    await click('draw');
    assert.equal(await page.locator('dialog .portrait').count(), 5);
    assert.ok(await portraits.first().isVisible());
    await page.locator('#underlay:not([hidden])').waitFor();
    assert.ok(await page.locator('#encounter').evaluate((el) => el.inert));
    await capture('draw');
    await click('close');
    await click('menu');
    await page.locator('#underlay:not([hidden])').waitFor();
    await capture('menu');
    assert.ok(
      await page.locator('#underlay').evaluate((canvas) => {
        const rect = document.querySelector('.portrait').getBoundingClientRect();
        const [x, y] = [rect.left + rect.width / 2, rect.top + rect.height / 2];
        return (
          canvas
            .getContext('2d')
            .getImageData((x * canvas.width) / innerWidth, (y * canvas.height) / innerHeight, 1, 1).data[3] >
          0
        );
      }),
    );
    assert.equal(await page.locator('dialog nav button.witch.painted').count(), 7);
    assert.ok(
      await page
        .locator('.duel .witch')
        .evaluateAll((buttons) => buttons.every((b) => b.querySelectorAll('.dialogue-frame').length === 1)),
    );
    assert.equal(await page.locator('dialog [data-op=deck],dialog nav a').count(), 0);
    await click('gallery');
    assert.equal(await page.locator('dialog .portrait').count(), 93);
    await capture('gallery');
    const scroll = () => page.locator('dialog .catalogue').evaluate((el) => (el.scrollTop = el.scrollHeight));
    await scroll();
    await page.locator('dialog article:last-child [data-layers]').waitFor();
    await click('versions');
    assert.ok(await page.locator('dialog .catalogue').evaluate((el) => el.scrollTop > 0));
    assert.ok(
      await page
        .locator('dialog .portrait')
        .last()
        .evaluate((el) => JSON.parse(el.dataset.print).up),
    );
    await click('close');
    assert.ok(
      await page.evaluate(
        () =>
          !document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
      ),
    );
    assert.equal(await page.locator('[data-value^="play:"], .combat-log').count(), 0);
    await activate(page, portraits.first());
    assert.ok(await page.locator('dialog').isHidden());
    const enemy = page.locator('[data-enemy]');
    const aim = (id) => page.locator('[data-ready="' + id + '"] .aim-hit');
    const drag = async (source, target) => {
      const a = await source.boundingBox(),
        b = await target.boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      await page.mouse.up();
    };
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
      const reroll = page.locator('[data-roll-again]');
      const widthBefore = await reroll.evaluate((el) => el.offsetWidth);
      await die.press('Enter');
      assert.ok(await reroll.isEnabled());
      assert.equal(await reroll.evaluate((el) => el.offsetWidth), widthBefore);
      await slot.press('Enter');
    } else {
      await die.tap();
      assert.ok(await slot.isEnabled());
      await slot.tap();
    }
    const cast = aim(1);
    await cast.waitFor();
    assert.equal(await page.locator('.seated[data-combat-die="11"]').count(), 1);
    assert.equal(await portraits.nth(1).getAttribute('data-mesh'), mesh);
    await capture('socket');
    const snapshot = await saved();
    // Fixed, fully socketed fixtures isolate drop targets from random draws.
    // Keep the starting trace intact for the enemy-targeted cast below.
    const emptyPoint = { x: Math.round(width * 0.48), y: Math.round(height * 0.27) };
    const fieldDrop = async (to) => {
      const rect = await cast.boundingBox();
      const from = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      if (to === emptyPoint && (await cast.getAttribute('data-cast')) === 'field') {
        assert.ok(
          await page.locator('.cast-zone').evaluate((el) => {
            const style = getComputedStyle(el);
            return (
              style.backgroundImage === 'none' &&
              style.boxShadow === 'none' &&
              style.backgroundColor === 'rgba(0, 0, 0, 0)'
            );
          }),
        );
      }
      await page.mouse.up();
    };
    if (width === 1280 || width === 390 || width === 740) {
      for (const key of ['defend', 'bump']) {
        const fixture = structuredClone(snapshot);
        const b = fixture.pending.combat.battle;
        b.hand.find((c) => c?.id === 1).key = key;
        fixture.deck.find((c) => c.id === 1).key = key;
        await load(fixture);
        await cast.waitFor();
        assert.equal(await cast.getAttribute('data-cast'), 'field');
        await page.locator('#encounter.fight:not([data-framing])').waitFor();
        await activate(page, cast);
        await page.locator('.cast-zone').waitFor();
        assert.equal(await page.locator('.targeting-arrow').count(), 0);
        await page.keyboard.press('Escape');
        await fieldDrop({ x: width / 2, y: height - 2 });
        assert.deepEqual(await saved(), fixture);
        if (width === 740) {
          await cast.press('Enter');
          assert.ok(await page.locator('.cast-zone').evaluate((el) => el === document.activeElement));
          await page.keyboard.press('Enter');
        } else if (width === 390 && key === 'bump') {
          await cast.tap();
          await page.touchscreen.tap(emptyPoint.x, emptyPoint.y);
        } else if (width === 390) {
          const session = await page.context().newCDPSession(page);
          const { x, y, width: w, height: h } = await cast.boundingBox();
          const touch = (type, ...touchPoints) =>
            session.send('Input.dispatchTouchEvent', { type, touchPoints });
          await touch('touchStart', { x: x + w / 2, y: y + h / 2 });
          await touch('touchMove', emptyPoint);
          await touch('touchEnd');
          await session.detach();
        } else {
          await fieldDrop(emptyPoint);
        }
        await cast.waitFor({ state: 'detached' });
        const after = (await saved()).pending.combat.battle;
        assert.equal(after.enemies[0].hp, b.enemies[0].hp);
        if (key === 'defend') assert.ok(after.block > b.block);
        else assert.equal(after.dice.length, b.dice.length + 1);
      }
      await load(snapshot);
    } else await page.reload();
    await cast.waitFor();
    await fieldDrop(emptyPoint);
    assert.equal(await cast.getAttribute('data-cast'), 'enemy');
    assert.deepEqual(await saved(), snapshot);
    if (width === 1280) {
      // Check the rendered arrowhead, including the very first press over the card.
      const tip = (x, y, locked = false) =>
        page.waitForFunction(
          ({ x, y, locked }) => {
            const svg = document.querySelector('.targeting-arrow');
            if (!svg || svg.classList.contains('locked') !== locked) return false;
            const { e, f } = svg.lastElementChild.transform.baseVal.getItem(0).matrix;
            return Math.hypot(e - x, f - y) < 1;
          },
          { x, y, locked },
        );
      const box = await cast.boundingBox();
      const x = Math.round(box.x + box.width / 2),
        y = Math.round(box.y + box.height / 2);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await tip(x, y);
      await page.mouse.move(x + 3, y);
      await tip(x + 3, y);
      await page.mouse.up();
      await page.mouse.move(x + 20, y);
      await tip(x + 20, y);
      const foe = await enemy.boundingBox();
      await page.mouse.move(foe.x + foe.width / 4, foe.y + foe.height / 2);
      await tip(foe.x + foe.width / 2, foe.y + foe.height / 2, true);
      await page.mouse.move(emptyPoint.x, emptyPoint.y);
      await tip(emptyPoint.x, emptyPoint.y);
    } else await activate(page, cast);
    await page.locator('.targeting-arrow').waitFor();
    await capture('targeting');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.targeting-arrow').count(), 0);
    assert.ok(await page.locator('dialog').isHidden());
    if (width === 1280) await drag(cast, enemy);
    else {
      await activate(page, cast);
      await activate(page, enemy);
    }
    await cast.waitFor({ state: 'detached' });
    assert.equal((await saved()).pending.combat.battle.enemies[0].hp, 31);
    await click('discardPile');
    assert.equal(await page.locator('dialog .portrait').count(), 1);
    await click('close');
    // Continue the first-bell CLI trace with the original HP, draws and rolls.
    async function place(die, card) {
      await activate(page, page.locator('[data-combat-die="' + die + '"]'));
      await activate(page, page.locator('[data-place=":' + card + ':0"]'));
      await activate(page, aim(card));
      await activate(page, enemy);
      await page.locator('#encounter:not([inert])').waitFor();
    }
    await place(12, 3);
    await place(10, 9);
    await click('combat', 'end-turn');
    await intent('Block 6');
    assert.equal((await saved()).hp, 42);
    await place(15, 2);
    await drag(page.locator('[data-combat-die="13"]'), page.locator('[data-roll-again]'));
    assert.equal((await saved()).luck, 3);
    assert.equal((await saved()).pending.combat.battle.rerolls, 0);
    await place(16, 8);
    await place(14, 6);
    await click('combat', 'end-turn');
    await intent('Strength 4');
    await page.locator('.opponent .health [aria-label="Block 6"]').waitFor();
    await capture('strength');
    await drag(page.locator('[data-combat-die="18"]'), page.locator('[data-roll-again]'));
    await place(19, 1);
    await place(20, 2);
    await activate(page, page.locator('[data-combat-die="17"]'));
    await activate(page, page.locator('[data-place=":8:0"]'));
    await click('combat', 'end-turn');
    await intent('Attack 10');
    await page.locator('.opponent .powers [aria-label="Strength 4"]').waitFor();
    await capture('second-attack');
    await place(21, 8);
    await place(22, 4);
    await place(23, 7);
    await click('combat', 'end-turn');
    await place(24, 9);
    await place(25, 3);
    await place(26, 8);
    await page.locator('#encounter.reward').waitFor();
    assert.equal(await page.locator('.picker .portrait').count(), 3);
    await capture('victory');
    await click('skip');
    await page.locator('#encounter').waitFor({ state: 'hidden' });
    await page.locator('#encounter[data-framing]').waitFor({ state: 'detached' });
    await click('enter', 'n');
    await page.locator('#encounter.fight:not([data-framing])').waitFor();
    assert.equal(await portraits.count(), 4);
    assert.equal((await saved()).hp, 42);
    if (width === 1280) {
      await intent('Attack 13');
      await click('combat', 'end-turn');
      await intent('Block 4');
      await capture('guard');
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
      assert.deepEqual((await saved()).party, legacy.party);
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
