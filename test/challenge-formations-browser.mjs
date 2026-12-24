import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { lobby, step } from '../challenge/run.mjs';

const { browser, server, base } = await openHarness();
const storage = 'hell-prom.experiments.challenge.v1';
const root = process.env.EXPERIMENTS_EVIDENCE;
const errors = [];
const start = (n) =>
  step(lobby({ seed: 'duel-' + n, party: ['Stasi', 'Mirlande', 'Hunter'] }), { type: 'start' });
const fight = (n) => step(start(n), { type: 'enter', value: 'e' });
try {
  for (const [width, height] of [
    [1280, 800],
    [320, 568],
    [740, 360],
  ]) {
    const desktop = width === 1280;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: !desktop,
      reducedMotion: desktop ? 'no-preference' : 'reduce',
    });
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().includes('.webp')) errors.push(r.url());
    });
    const get = (selector) => page.locator(selector);
    const load = async (r) => {
      await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [storage, r]);
      await page.reload();
      if (!r.pending) await activate(page, get('[data-op=enter][data-value=e]').first());
      await get('#encounter.fight:not([data-framing])').waitFor();
    };
    const capture = async (name) => {
      if (!root) return;
      await page.waitForTimeout(550);
      await page.screenshot({ path: root + '/' + width + '-' + name + '.png' });
    };
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html');
    const left = get('[data-enemy="0"]'),
      right = get('[data-enemy="1"]');
    await load(start(3));
    assert.equal(await left.getAttribute('aria-label'), 'Amber Darter');
    assert.equal(await right.getAttribute('aria-label'), 'Slate Hewn');
    await capture('darter');
    for (const selector of ['.health', '.actor-hit', '.opponent .intent']) {
      const rects = await get(selector).evaluateAll((nodes) =>
        nodes.map((el) => el.getBoundingClientRect().toJSON()),
      );
      for (const [i, rect] of rects.entries()) {
        assert.ok(
          rect.width > 0 && rect.left >= 0 && rect.right <= width && rect.top >= 0,
          JSON.stringify(rect),
        );
        if (i) assert.ok(rects[i - 1].right <= rect.left, selector + ' overlaps ' + JSON.stringify(rects));
      }
    }
    const ready = async () => {
      await activate(page, get('[data-combat-die="12"]'));
      await activate(page, get('[data-place=":2:0"]'));
      const aim = get('[data-ready="2"] .aim-hit');
      await aim.waitFor();
      return aim;
    };
    await activate(page, await ready());
    if (desktop) {
      await left.hover();
      await get('[data-enemy="0"].on-target').waitFor();
      await right.hover();
      await get('[data-enemy="1"].on-target').waitFor();
      assert.equal(await get('.on-target').count(), 1);
      await capture('second-target');
    }
    await activate(page, right);
    await get('.health b').getByText('8/13 HP', { exact: true }).waitFor();
    assert.equal(await get('.opponent .health b').first().textContent(), '8/8 HP');
    const pair = fight(3);
    pair.pending.combat.battle.enemies[0].hp = 5;
    pair.pending.combat.battle.enemies[1].hp = 3;
    await load(pair);
    const aim = await ready();
    if (desktop) await aim.dragTo(left);
    else {
      await activate(page, aim);
      await activate(page, left);
    }
    await left.waitFor({ state: 'detached' });
    await page.reload();
    await get('#encounter.fight:not([data-framing])').waitFor();
    assert.equal(await left.count(), 0);
    assert.equal(await right.getAttribute('aria-label'), 'Slate Hewn');
    assert.equal(await get('.opponent .intent .battle-mark').getAttribute('aria-label'), 'Attack 8');
    await activate(page, get('[data-combat-die="10"]'));
    await activate(page, get('[data-place=":1:0"]'));
    await get('[data-ready="1"] .aim-hit').press('Enter');
    await right.press('Enter');
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).pending.type === 'reward', storage);
    await get('#encounter.reward').waitFor();
    await load(fight(66));
    await capture('cantor');
    if (desktop) {
      // Both dissolves must finish before the single reward appears.
      const sweep = fight(3);
      const b = sweep.pending.combat.battle;
      b.hand[0].key = 'wide-arc';
      b.dice[2].value = 4;
      for (const enemy of b.enemies) enemy.hp = 4;
      await load(sweep);
      await (await ready()).press('Enter');
      await get('.cast-zone').press('Enter');
      await get('#encounter.reward').waitFor();
      assert.equal(await get('.picker .portrait').count(), 3);
      await page.reload();
      await get('#encounter.reward').waitFor();
      await load(fight(4));
      await get('.opponent .intent [aria-label="Attack 9"]').waitFor();
      await get('.opponent .intent .harm').waitFor();
      await capture('lantern');
      await activate(page, get('[data-op="combat"][data-value="end-turn"]'));
      await get('.opponent .intent [aria-label="Attack 12"]').waitFor();
      assert.equal(await get('.opponent .intent .battle-mark').count(), 1);
      await load(fight(9));
      await capture('ram');
    }
    await page.close();
    console.log('Pair layout, targeting, defeat, resume and reward passed at', width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
