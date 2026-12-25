// Fixed UI fixtures only. These runs are excluded from playtest data.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';
import { lobby, step, openEncounter } from '../challenge/run.mjs';
import { gain } from '../challenge/inventory.mjs';
import { numeric, inventory } from '../challenge/variants.mjs';
const { browser, server, base: local } = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const key = (mode) => 'hell-prom.experiments.' + mode + '.v1';
const modes = [numeric, inventory];
const errors = [];
try {
  const p = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(16000);
  p.on('pageerror', (e) => {
    errors.push(e.stack);
    console.log(e.stack);
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const target = (op, v = '') => p.locator('[data-op="' + op + '"][data-value="' + v + '"]');
  const click = async (op, v) => {
    await target(op, v).click();
  };
  const save = (mode) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key(mode));
  async function shot(tag) {
    const dir = process.env.EXPERIMENTS_EVIDENCE;
    if (dir) await p.screenshot({ path: dir + '/' + tag + '.jpg', quality: 86 });
  }
  for (const mode of [...modes, 'challenge']) {
    console.log('Launching', mode);
    await p.goto(base + 'experiments.html');
    await p.locator('[data-do="quick-play"][data-value="' + mode + '"]').click();
    await target('depart').waitFor();
    if (mode === inventory) {
      await click('vendor');
      await target('provision', 'Food').waitFor();
      await click('provision', 'Key');
      await click('provision', 'Food');
      await shot('vendor');
      await p.reload();
      await target('depart').waitFor();
      assert.equal((await save(mode)).bag.length, 2);
    }
    await click('depart');
    await target('select', 'Stasi').waitFor();
    assert.equal(await p.locator('[data-op=select]').count(), mode === 'challenge' ? 3 : 10);
    for (const n of ['Stasi', 'Hunter', 'Mirlande']) await click('select', n);
    if (mode === numeric) await shot('selection');
    await click('start');
    await target('deck').waitFor();
    const r = await save(mode);
    assert.equal(r.status, 'playing');
    await p.reload();
    await target('deck').waitFor();
    assert.deepEqual(await save(mode), r);
    if (mode === inventory) {
      await click('inventory');
      await click('inspectItem', 0);
      await shot('pack');
      await click('close');
    }
  }
  const original = await save('challenge');
  for (const mode of modes) {
    await p.goto(base + 'experiments.html');
    await p.locator('[data-do="prepare"][data-value="' + mode + '"]').click();
    const input = mode === numeric ? 'forge-Strength' : 'drops';
    const field = p.locator('input[name="' + input + '"]');
    await p.locator('details:has(input[name="' + input + '"]) > summary').click();
    await field.fill('5');
    p.once('dialog', (d) => d.accept());
    await p.locator('form button[type=submit]').click();
    await target('depart').waitFor();
    assert.equal((await save(mode)).settings[input], 5);
    await p.reload();
    await target('depart').waitFor();
    assert.equal((await save(mode)).settings[input], 5);
  }
  assert.equal((await save(numeric)).settings['forge-Strength'], 5);
  assert.equal((await save(inventory)).settings.drops, 5);
  const load = async (r, selector) => {
    await p.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [key(r.mode), r]);
    await p.goto(base + r.mode + '.html');
    await p.locator(selector).first().waitFor();
  };
  const fit = async (selector) => {
    const outside = await p.locator(selector).evaluateAll((nodes) =>
      nodes.flatMap((n) => {
        const b = n.getBoundingClientRect();
        return b.left < 0 || b.right > innerWidth + 1 || b.top < 0 || b.bottom > innerHeight + 1
          ? [n.outerHTML.slice(0, 90)]
          : [];
      }),
    );
    assert.deepEqual(outside, []);
  };
  const create = (mode) => step(lobby({ mode, party: ['Stasi', 'Holleigh', 'Ryan'] }), { type: 'start' });
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    console.log('Layout', width);
    await p.setViewportSize({ width, height });
    const r = create(numeric);
    openEncounter(r, { event: 'forge' });
    await load(r, '.pool');
    await p.locator('.tray [data-mesh]').first().waitFor();
    assert.equal(await p.locator('.pool').count(), 3);
    await shot('forge-' + width);
    await fit('.pool,.choices .finish,.pool .rolled');
    assert.equal(
      await p.locator('.pool').evaluateAll((rows) =>
        rows.some((row) =>
          Array.from(document.querySelectorAll('.finish')).some((b) => {
            const r = row.getBoundingClientRect(),
              a = b.getBoundingClientRect();
            return a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
          }),
        ),
      ),
      false,
    );
    await click('reroll', 'Strength');
    const rolled = await save(numeric);
    assert.equal(rolled.luck, 2);
    await p.reload();
    await target('reroll', 'Strength').waitFor();
    assert.deepEqual((await save(numeric)).pending, rolled.pending);
    const booth = create(numeric);
    booth.rooms[0].booth = true;
    await load(booth, '[data-op=booth]');
    await click('booth');
    await target('chooseCheck', 'Sanity').waitFor();
    assert.equal((await save(numeric)).rolls, 0);
    await click('chooseCheck', 'Sanity');
    await fit('.site-table .rolled,.site-controls button,.site-choices .finish');
    await shot('booth-' + width);
    await click('roll');
    await p.locator('.site-result').waitFor();
    const attempt = (await save(numeric)).pending;
    await click('leave');
    await click('booth');
    await p.locator('.site-result').waitFor();
    assert.deepEqual((await save(numeric)).pending.dice, attempt.dice);
    assert.equal(await target('roll').count(), 0);
    const bag = create(inventory);
    for (const k of ['Key', 'Food', 'Bandage', 'Medicine', 'Shovel', 'Antivenom', 'Gold', 'Heirloom', 'Gem'])
      gain(bag, k);
    await load(bag, '.incoming-loot');
    await click('inspectItem', 4);
    await shot('loot-' + width);
    await fit('.pack-panel .cell,.loot-actions button,.inspection button');
    await click('placeLoot', '0:4');
    assert.equal((await save(inventory)).bag[4].item, 'Gem');
    assert.equal((await save(inventory)).loot[0].item, 'Shovel');
    await click('leaveLoot');
    assert.equal((await save(inventory)).loot.length, 0);
  }
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ]) {
    await p.setViewportSize({ width, height });
    const r = create(inventory);
    gain(r, 'Gold', 60);
    openEncounter(r, { kind: 'shop' });
    await load(r, '.supplies');
    await shot('shop-' + width);
    await fit('.wares button');
    await click('supply', r.pending.provisions[0].item);
    assert.ok((await save(inventory)).pending.provisions[0].sold);
    const stash = create(inventory);
    stash.rooms[0].treasure = true;
    gain(stash, 'Key');
    const chest = step(stash, { type: 'treasure' });
    await load(chest, '[data-op=unlockChest]');
    await click('unlockChest', chest.pending.cards[0]);
    assert.equal((await save(inventory)).loot[0].item, 'Gem');
    await click('takeAll');
    assert.equal((await save(inventory)).bag.at(0).item, 'Gem');
    const q = create(numeric);
    q.rooms[0].locker = true;
    const lock = step(q, { type: 'locker' });
    await load(lock, '[data-op=chooseCheck]');
    assert.equal(await p.locator('.site-table .rolled').count(), 0);
    assert.equal(await target('roll').count(), 0);
    await click('chooseCheck', 'Speed');
    await click('chooseCheck', 'Strength');
    assert.equal((await save(numeric)).rolls, 0);
    assert.equal(await p.locator('.site-table .rolled').count(), 10);
    await shot('locker-ready-' + width);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await click('roll');
    const spinning = p.locator('#encounter[data-rolling]');
    await spinning.waitFor();
    assert.equal(await spinning.locator('.rolled [data-mesh]').count(), 10);
    assert.equal(await spinning.locator('.lit,.miss,[data-op=accept]').count(), 0);
    await p.waitForTimeout(280);
    await shot('locker-rolling-' + width);
    await spinning.waitFor({ state: 'detached' });
    await target('accept', 0).waitFor();
    await shot('locker-' + width);
    assert.equal(await p.locator('.site-choices .lit').count(), 1);
    assert.equal(await p.locator('[data-op=chooseCheck]').count(), 0);
    await click('reroll', 'Strength');
    await spinning.waitFor();
    assert.equal(await spinning.locator('.lit,.miss,[data-op=accept]').count(), 0);
    await spinning.waitFor({ state: 'detached' });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.reload();
    await target('accept', 0).waitFor();
    assert.equal((await save(numeric)).luck, 2);
    await click('accept', 0);
    assert.equal((await save(numeric)).luck, 3);
    const end = create(inventory);
    end.pending = { type: 'extraction', foe: 'bell-ringer' };
    gain(end, 'Gem');
    await load(end, '[data-op=returnHome]');
    await click('returnHome');
    assert.equal((await save(inventory)).bank, 25);
    await click('lobby');
    assert.equal((await save(inventory)).bank, 25);
    const log = await p.evaluate((k) => JSON.parse(localStorage.getItem(k + '.metrics')), key(inventory));
    assert.equal(log.at(-1).settlement.gold, 25);
  }
  assert.deepEqual(await save('challenge'), original);
  assert.deepEqual(errors, []);
  console.log('Independent launch, resume and layouts passed', base);
} finally {
  await browser.close();
  server.close();
}
