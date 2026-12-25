import assert from 'node:assert/strict';
import { lobby, step } from '../challenge/run.mjs';
import { short } from './challenge-fixture.mjs';
import { openHarness } from '../tools/browser-harness.mjs';

const key = 'hell-prom.experiments.challenge.v1';
const types = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
const run = step(
  lobby({
    ...short,
    threshold: 6,
    sanity: 8,
    freeze: 1,
    party: ['Stasi', 'Mirlande', 'Hunter'],
    unlocks: ['utility-2', 'utility-3'],
    loadout: ['Hammer'],
  }),
  { type: 'start' },
);
types.forEach((type, i) => {
  run.sanity[i].affliction = type;
});
run.sanity[3].originalFaces = [...run.sanity[3].faces];
run.sanity[3].blanked = [4];
run.sanity[3].faces[4] = 0;
const gate = [...'eennn'].reduce((s, value) => step(s, { type: 'enter', value }), run);
const rolled = step(gate, { type: 'roll' });
const forge = structuredClone(run);
forge.settings.autoSlot = false;
Object.assign(forge.rooms[1], { kind: 'mystery', event: 'forge' });
const check = step(forge, { type: 'enter', value: 'e' });
const hammer = check.pending.dice.find((d) => d.id === 'utility-0');
hammer.face = 3;
hammer.value = 'Hammer/Fire';
const socket = step(check, { type: 'slot', value: '0/0/utility-0' });
const { browser, server, base } = await openHarness();
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [740, 360],
    [320, 568],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: width === 1280 ? 'no-preference' : 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 200));
    });
    page.setDefaultTimeout(7000);
    const tip = page.getByRole('tooltip');
    const load = async (state) => {
      await page.evaluate(([key, state]) => localStorage.setItem(key, JSON.stringify(state)), [key, state]);
      await page.reload();
      await page.locator('[data-mesh]').first().waitFor({ state: 'attached' });
    };
    const snap = async (name) => {
      if (!process.env.EXPERIMENTS_EVIDENCE) return;
      await page.waitForTimeout(300);
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + width + '-' + name + '.png' });
    };
    const inspect = async (target, count) => {
      await target.hover();
      await tip.waitFor();
      assert.equal(await tip.locator('.die-face').count(), count);
      const rect = await tip.boundingBox();
      assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height);
      if (!count) return;
      const box = await target.locator('[data-die]').boundingBox();
      const center = box.x + box.width / 2;
      if (box.y >= rect.height + 14 || box.y + box.height + rect.height + 14 <= height) {
        const left = Math.max(6, Math.min(center - rect.width / 2, width - rect.width - 6));
        assert.ok(Math.abs(rect.x - left) < 1, 'tooltip stays centered over its die within screen edges');
        const y = box.y >= rect.height + 14 ? box.y - rect.height - 8 : box.y + box.height + 8;
        assert.ok(Math.abs(rect.y - y) < 1, 'tooltip sits directly above the die or below if necessary');
      }
      const cells = await tip
        .locator('.die-face')
        .evaluateAll((tiles) => tiles.map((tile) => [tile.offsetLeft, tile.offsetTop]));
      const [left, middle, right] = [...new Set(cells.map(([x]) => x))].sort((a, b) => a - b);
      const [top, bar, lower, bottom] = [...new Set(cells.map(([, y]) => y))].sort((a, b) => a - b);
      assert.deepEqual(cells, [
        [middle, top],
        [left, bar],
        [middle, bar],
        [right, bar],
        [middle, lower],
        [middle, bottom],
      ]);
      if (await tip.locator('.rolled-face').count())
        assert.equal(await tip.locator('.die-face:nth-child(3).rolled-face').count(), 1);
    };
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html');
    await page.locator('[data-op=vendor]').waitFor();
    await load(run);
    await page.locator('footer .character').first().hover();
    assert.equal(await tip.count(), 0);
    for (const type of types) {
      await inspect(page.locator('footer [data-affliction=' + type + ']'), 0);
      assert.equal((await tip.locator('.die-name').textContent()).toLowerCase(), type);
    }
    await snap('hud');
    await load(gate);
    await inspect(page.locator('.unrolled[data-affliction=greed]'), 6);
    assert.equal(await tip.locator('.rolled-face').count(), 0);
    await load(rolled);
    await inspect(page.locator('.rolled[data-affliction=envy]'), 6);
    assert.equal(await tip.locator('.erased').count(), 1);
    const die = rolled.pending.dice.find((d) => d.affliction === 'envy' || d.id === run.sanity[3].id);
    assert.equal(await tip.locator('.rolled-face').getAttribute('data-face'), String(die.face));
    await snap('sanity');
    await page.keyboard.press('Escape');
    assert.equal(await tip.count(), 0);
    await page.mouse.move(0, 0);
    await page.locator('.rolled[data-affliction=greed]').focus();
    await tip.waitFor();
    await load(check);
    await inspect(page.locator('.rolled[data-roll="character-Hunter"]'), 6);
    await inspect(page.locator('.rolled[data-roll="utility-0"]'), 6);
    assert.equal(await tip.locator('.face-mark').count(), 10);
    await snap('tray');
    await load(socket);
    const slotted = page.locator('.socket[data-roll="utility-0"]');
    await inspect(slotted, 6);
    assert.equal(await tip.locator('.rolled-face').getAttribute('data-face'), '3');
    await snap('socket');
    await page.mouse.move(0, 0);
    const session = await page.context().newCDPSession(page);
    const box = await slotted.boundingBox();
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    await tip.waitFor();
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await tip.waitFor({ state: 'hidden' });
    assert.equal(await slotted.count(), 1);
    await slotted.tap();
    await page.locator('.rolled[data-roll="utility-0"]').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Affliction HUD, inspect trays, preview, slots and touch passed', width, height);
  }
} finally {
  await browser.close();
  server.close();
}
