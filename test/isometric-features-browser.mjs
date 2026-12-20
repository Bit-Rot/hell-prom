// Fixed UI fixtures. Exercise the actual painted hit targets, including
// generated rewards and every placement of repeated props.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { openHarness } from '../tools/browser-harness.mjs';
import { begin, Expedition } from '../isometric/expedition.mjs';
import { interiorWings } from '../isometric/interior-wings.mjs';
import { items, relics } from '../isometric/content.mjs';

const { browser, server, base: local } = await openHarness();
const url = (process.env.EXPERIMENTS_URL ?? local) + 'isometric-art-1.html?resume=1';
const out = process.env.EXPERIMENTS_EVIDENCE;
const key = 'hell-prom.experiments.interior-art-1.expedition.v1';
const seen = new Set();
let clicks = 0;
const failures = [];
try {
  if (out) await mkdir(out, { recursive: true });
  const page = await browser.newPage({viewport: {width:1280, height:720}, reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => failures.push(error.message));
  await page.goto(url);
  const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).run, key);
  async function fixture(layout, room, overrides = {}) {
    const {run, profile} = begin({layout, equipment:'purchase', scoutingRewards:'frequent', ...overrides}, undefined, 0, false, interiorWings);
    run.wing.room = room;
    run.wing.visited = [room];
    run.wing.cleared = [room];
    run.curses.push('lockdown');
    run.hp -= 3;
    const game = new Expedition(run, profile, interiorWings);
    const features = game.features(room);
    if (!features.length) return;
    for (const f of features) {
      const cost = f.options[0].requirement?.items;
      if (cost) run.inventory[cost.at(-1)] = 3;
    }
    await page.evaluate(([k, data]) => localStorage.setItem(k, JSON.stringify(data)), [key, {run, profile, revision:'fixture'}]);
    await page.goto(url);
    await page.locator('canvas[data-painted="' + room + '"]').waitFor();
    for (const f of features) {
      const id = room + '/' + f.id;
      const pin = page.locator('.feature-pin.painted[data-value="' + id + '"]');
      const before = await saved();
      const {effects, requirement} = f.options[0];
      const paid = requirement?.items?.find(k => before.inventory[k]);
      await pin.click();
      const gain = page.locator('.feature-reward:not(.blocked)[data-feature="' + id + '"]');
      await gain.waitFor();
      const text = await gain.textContent();
      assert.ok(text && await gain.locator('svg').count(), id);
      assert.equal(await page.locator('#panel[open], #dialogue:visible').count(), 0, id);
      const after = await saved();
      assert.ok(after.wing.resolved[room].includes(f.id), id);
      if (paid) assert.equal(after.inventory[paid], before.inventory[paid] - 1 + (effects.item === paid ? effects.amount : 0), id);
      if (effects.item) assert.ok(text.includes(items[effects.item].name), id);
      if (effects.supplies) assert.ok(text.startsWith('+' + (after.supplies - before.supplies) + ' '), id);
      if (effects.heal) assert.match(text, /\+3 HP/);
      if (effects.relic) assert.equal(text, relics[after.relics.at(-1)].name);
      if (effects.scout) assert.equal(text, '+' + effects.scout + ' scouting');
      if (effects.shortcut) assert.ok(after.wing.unlocked.includes(f.id), id);
      if (effects.adjacent) assert.ok(after.wing.scouted.length, id);
      await pin.waitFor({state:'detached'});
      if (out && f.id === 'drawer') await page.screenshot({path:out + '/' + layout + '-' + room + '-drawer.png'});
      seen.add(f.id);
      clicks++;
    }
    console.log(layout, room, features.map(f => f.id).join(' '));
  }

  for (const [layout, wing] of Object.entries(interiorWings)) {
    for (const room of Object.keys(wing.plan)) await fixture(layout, room);
  }
  await fixture('west', 'music', { scoutingRewards:'off' });
  await fixture('west', 'hall', { contents:'single' });
  assert.ok(seen.has('find') && seen.has('supplyCache') && seen.has('scoutCache'));
  assert.deepEqual(failures, []);
  console.log('Checked', clicks, 'interactions across', seen.size, 'feature types.');
} finally {
  await browser.close();
  server.close();
}
