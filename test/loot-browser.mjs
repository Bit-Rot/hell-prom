// Fixed interaction fixtures. No balance data.
import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { lobby, step } from '../challenge/run.mjs';
import { gain, offerLoot, count } from '../challenge/inventory.mjs';
import { inventory } from '../challenge/variants.mjs';
const { browser, server, base } = await openHarness();
const storage = 'hell-prom.experiments.isometric-inventory.v1';
const root = process.env.EXPERIMENTS_EVIDENCE;
const errors = [];
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [740, 360],
    [320, 568],
  ]) {
    const mobile = width < 600;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => {
      errors.push(e.stack);
      console.log(e.stack);
    });
    const get = (s) => page.locator(s);
    const slot = (n) => get('[data-bag-slot="' + n + '"]');
    const loot = (n) => get('[data-loot="' + n + '"]');
    const shot = async (name) => {
      if (root) await page.screenshot({ path: root + '/' + width + '-' + name + '.jpg', quality: 90 });
    };
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
    const click = (selector) => activate(page, get(selector).first());
    // Wait for the HUD and custom fonts to settle after a cold reload. A
    // layout shift between touchstart and touchend can cancel a browser tap.
    const reload = async () => {
      await page.reload();
      await get('[data-op=inventory]').waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getComputedTiming().endTime < 1000)
            .map((a) => a.finished.catch(() => {})),
        );
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      await page.waitForTimeout(450);
    };
    const run = step(lobby({ mode: inventory, party: ['Stasi', 'Holleigh', 'Ryan'] }), { type: 'start' });
    gain(run, 'Food', 2);
    gain(run, 'Gold', 58);
    run.rooms[0].hallucination = true;
    run.rooms[0].drop = 'Gem';
    await page.addInitScript(
      ([key, r]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(r));
      },
      [storage, run],
    );
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-inventory.html');
    await click('[data-op=hallucination]');
    await loot(0).waitFor();
    assert.equal(count(await saved(), 'Gem'), 0);
    await page.waitForTimeout(375);
    await shot('found');
    const drag = async (from, to) => {
      const bounds = async (locator) => {
        const b = await locator.boundingBox();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      };
      const a = await bounds(from),
        b = await bounds(to);
      if (mobile) {
        const client = await page.context().newCDPSession(page);
        const touch = (type, point) =>
          client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
        await touch('touchStart', a);
        for (let n = 1; n <= 8; n++) {
          await touch('touchMove', { x: a.x + ((b.x - a.x) * n) / 8, y: a.y + ((b.y - a.y) * n) / 8 });
          await page.waitForTimeout(24);
        }
        await get('.drop-here').waitFor();
        await touch('touchEnd');
        await client.detach();
      } else {
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: 6 });
        await get('.drop-here').waitFor();
        await shot('drag');
        await page.mouse.up();
      }
    };
    await drag(loot(0), slot(6));
    await get('.landed[data-bag-slot="6"]').waitFor();
    assert.match(await get('.bag-toggle').innerText(), /3\/8/);
    await shot('landed');
    await get('.loot-panel[open]').waitFor({ state: 'detached' });
    assert.equal((await saved()).bag.find((s) => s.item === 'Gem').slot, 6);
    await reload();
    await click('[data-op=inventory]');
    await slot(6).getByLabel('Gem').waitFor();
    await click('[data-op=close]');
    const mixed = await saved();
    offerLoot(mixed, 'Gold', 8);
    offerLoot(mixed, 'Bandage');
    await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, mixed]);
    await reload();
    await loot(1).waitFor();
    await page.waitForTimeout(350);
    await shot('mixed');
    await drag(loot(1), slot(0));
    await get('.loot-panel:not([inert]) .landed').waitFor();
    assert.equal((await saved()).loot[1].item, 'Food');
    await reload();
    await loot(1).waitFor();
    await activate(page, loot(1));
    await get('.loot-panel:not([inert]) .landed').waitFor();
    assert.equal(count(await saved(), 'Food'), 2);
    if (mobile) await click('[data-op=takeAll]');
    else await page.keyboard.press('Space');
    await get('.loot-panel[open]').waitFor({ state: 'detached' });
    const final = await saved();
    assert.equal(count(final, 'Gold'), 66);
    assert.equal(count(final, 'Gem'), 1);
    assert.equal(count(final, 'Bandage'), 1);
    assert.deepEqual(final.loot, []);
    console.log('Crate, drag, reload, swap, single take and take all passed', width);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
