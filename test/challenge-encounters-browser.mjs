import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';
import { lobby, step } from '../challenge/run.mjs';
import { starters } from '../challenge/unlocks.mjs';
import { autoSlot } from '../challenge/dice.mjs';
import { features, mysteries } from '../challenge/encounters.mjs';

const act = (r, type, value) => step(r, { type, value });
const run = () => act(lobby({ party: starters, loadout: ['Fire'], seed: 'first-bell' }), 'start');
const storage = 'hell-prom.experiments.challenge.v1';
const { browser, server, base } = await openHarness();
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
    [844, 390],
    [320, 568],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => {
      console.log(e.stack);
      errors.push(e.message);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const target = (op, v = '') => page.locator('[data-op="' + op + '"][data-value="' + v + '"]');
    const click = (op, v) => target(op, v).click();
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
    const load = async (r) => {
      await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, r]);
      await page.reload();
      await page.locator('footer .piece,.finish,#markers button').first().waitFor({ state: 'attached' });
    };
    const shot = async (name) => {
      if (!process.env.EXPERIMENTS_EVIDENCE) return;
      await page.waitForTimeout(300);
      await page.screenshot({
        path: process.env.EXPERIMENTS_EVIDENCE + '/' + width + '-site-' + name + '.jpg',
      });
    };
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html');
    await target('unlocks').waitFor();
    const profile = lobby({ party: starters, unlocks: ['utility-2', 'utility-3'] });
    profile.cinder = 22;
    profile.fractals = 135;
    profile.bossEssence = 11;
    await load(profile);
    await click('vendor');
    await shot('preview');
    await click('close');
    await click('unlocks');
    await shot('prices');
    await click('unlock', 'shop');
    await click('unlock', 'shop-discount');
    assert.deepEqual([(await saved()).cinder, (await saved()).fractals], [21, 117]);
    for (const event of Object.keys(mysteries)) {
      const r = run();
      Object.assign(r.rooms[1], { kind: 'mystery', event });
      r.silver = 30;
      r.hp = 35;
      r.sanity[0].affliction = 'greed';
      const e = act(r, 'enter', 'e');
      if (event === 'gym') {
        e.pending.slots = {};
        for (const d of e.pending.dice) {
          d.face = 0;
          d.value = d.id === 'utility-0' ? 'Fire' : 'Hammer';
        }
        autoSlot(e);
      }
      await load(e);
      await page.locator('#encounter .finish').first().waitFor();
      await shot(event);
      if (event === 'gym') {
        await click('accept', 2);
        await page.locator('.catalogue .portrait').first().click();
        await page.reload();
        await page.locator('.catalogue .portrait').first().click();
        const done = await saved();
        assert.equal(done.silver, 15);
        assert.equal(done.utility.length, 0);
        assert.equal(done.deck.filter((c) => c.up).length, 2);
      } else if (event === 'detention') {
        await click('accept', 2);
        assert.ok((await saved()).sanity[1].affliction);
      } else if (event === 'dance') {
        await click('accept', 3);
        await page.locator('.finish.match').click();
        assert.equal((await saved()).silver, 20);
      }
    }
    for (const feature of Object.keys(features)) {
      const r = run();
      r.silver = 40;
      r.sanity[0].affliction = 'wrath';
      r.rooms[0][feature] = true;
      await load(r);
      await target(feature).waitFor({ state: 'attached' });
      if (feature === 'locker') await shot('locker-map');
      await click(feature);
      await shot(feature);
      if (feature === 'booth') {
        await click('service', 0);
        await shot('cleanse');
        await click('purify', 'sanity-0');
        assert.equal((await saved()).silver, 25);
        assert.ok(!(await saved()).sanity[0].affliction);
      } else {
        const first = await saved();
        await click('leave');
        await click(feature);
        assert.deepEqual((await saved()).pending.dice, first.pending.dice);
        if (await page.locator('.finish.match').count()) {
          await page.locator('.finish.match').first().click();
          if ((await saved()).pending?.type === 'purify') await click('purify', 'sanity-0');
          assert.equal((await saved()).cinder, feature === 'locker' ? 0 : 1);
        } else await click('finishAttempt');
        assert.ok(!(await saved()).rooms[0][feature]);
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Encounter and economy UI passed', width, height);
  }
} finally {
  await browser.close();
  server.close();
}
