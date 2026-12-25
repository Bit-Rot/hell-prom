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
    assert.equal(await page.locator('dialog nav button.witch.painted').count(), 10);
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
    const initial = await saved();
    assert.equal(await enemy.getAttribute('aria-pressed'), 'true');
    await page.locator('.target-dagger').waitFor();
    const drag = async (source, target) => {
      const a = await source.boundingBox(),
        b = await target.boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      await page.mouse.up();
    };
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
    await page.locator('#encounter:not([inert])').waitFor();
    const snapshot = await saved();
    assert.equal(snapshot.pending.combat.battle.enemies[0].hp, 31);
    assert.equal(await page.locator('[data-combat-die="11"]').count(), 0);
    assert.equal(await page.locator('.targeting-arrow,.cast-zone').count(), 0);

    // Ready cards in a resumed fight and zero-die cards cast with a single activation.
    const cast = op('combat', 'play:1');
    for (const key of ['ratchet-guard', 'strike', 'defend']) {
      const fixture = structuredClone(initial);
      const b = fixture.pending.combat.battle;
      const card = b.hand.find((c) => c?.id === 1);
      fixture.deck.find((c) => c.id === 1).key = card.key = key;
      if (key === 'ratchet-guard') {
        card.sockets = [];
        card.progress = [];
      } else card.sockets[0].push(b.dice.splice(1, 1)[0]);
      await load(fixture);
      await cast.waitFor();
      assert.match(await cast.getAttribute('aria-label'), /^Cast /);
      if (width === 1280 && key === 'strike') {
        await capture('ready');
        await drag(cast, enemy);
        assert.deepEqual(await saved(), fixture);
        assert.equal(await page.locator('.targeting-arrow,.cast-zone').count(), 0);
      }
      if (width === 740) await cast.press('Enter');
      else await activate(page, cast);
      await cast.waitFor({ state: 'detached' });
      const after = (await saved()).pending.combat.battle;
      assert.equal(after.casts, b.casts + 1);
      assert.equal(after.enemies[0].hp, key === 'strike' ? 31 : b.enemies[0].hp);
      if (key === 'defend') assert.ok(after.block > b.block);
    }
    await load(snapshot);
    await page.locator('#encounter.fight:not([data-framing])').waitFor();
    await click('discardPile');
    assert.equal(await page.locator('dialog .portrait').count(), 1);
    await click('close');
    // Continue the first-bell CLI trace with the original HP, draws and rolls.
    async function place(die, card) {
      await activate(page, page.locator('[data-combat-die="' + die + '"]'));
      await activate(page, page.locator('[data-place=":' + card + ':0"]'));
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
