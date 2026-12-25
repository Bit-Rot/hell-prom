// Fixed UI integration checks. No combat decisions or balance evaluation.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';
import { lobby, step } from '../challenge/run.mjs';
import { scenarios } from '../challenge/chamber/scenarios.mjs';
import { sessionKey, libraryKey } from '../challenge/chamber/storage.mjs';

const { browser, server, base } = await openHarness();
const storage = 'hell-prom.experiments.challenge.v1';
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  const read = (k) => page.evaluate((k) => localStorage.getItem(k), k);
  const current = () =>
    page.evaluate((k) => JSON.parse(JSON.parse(sessionStorage.getItem(k)).current).run, sessionKey);
  const press = (k) => page.keyboard.press(k);
  const cmd = (key, v) =>
    page.locator('#chamber [data-cmd="' + key + '"]' + (v ? '[data-arg="' + v + '"]' : '')).click();
  const tab = (name) => cmd('tab', name);
  const field = (k) => page.locator('#chamber [data-field="' + k + '"]');
  const fill = async (k, v) => {
    await field(k).fill(String(v));
    await field(k).press('Enter');
  };
  const original = step(
    step(lobby({ party: ['Stasi', 'Mirlande', 'Hunter'], seed: 'duel-3' }), { type: 'start' }),
    { type: 'enter', value: 'e' },
  );
  assert.equal(original.pending.type, 'fight');
  await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-challenge.html');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [storage, original]);
  await page.reload();
  await page.locator('#encounter.fight:not([data-framing])').waitFor();
  const saved = await read(storage);
  await page.locator('[data-op=menu]').click();
  await page.locator('[data-op=testCopy]').click();
  await page.locator('#chamber').waitFor({ state: 'attached' });
  await press('F3');
  await tab('Combat');
  await fill('battle:enemy:0:hp', 4);
  await field('battle:pip:0').selectOption('6');
  await field('battle:hand:0').selectOption('defend');
  const battle = (await current()).pending.combat.battle;
  assert.equal(battle.dice[0].value, 6);
  assert.equal(battle.enemies[0].hp, 4);
  assert.equal(battle.hand[0].key, 'defend');
  await press('Control+z');
  assert.equal((await current()).pending.combat.battle.enemies[0].hp, 4);
  await press('F4');
  assert.deepEqual((await current()).pending, original.pending);
  await press('F2');
  await page.locator('#chamber').waitFor({ state: 'detached' });
  assert.equal(await read(storage), saved);
  console.log('Copied fight restored');
  await press('F2');
  await tab('Player');
  await field('stat:silver').fill('77');
  await tab('Dice');
  await field('addDie').selectOption('Hammer');
  await field('die:utility-0:force').selectOption('0');
  await press('Control+k');
  await page.locator('.tc-search').fill('flooded');
  await press('Enter');
  assert.equal((await current()).pending.source, 'gym');
  assert.equal((await current()).pending.dice.find((d) => d.id === 'utility-0').value, 'Hammer');
  await press('F3');
  await tab('Presets');
  await page.locator('#tc-name').fill('Hammer check');
  await cmd('save');
  await cmd('duplicate', 'Hammer check');
  assert.equal(JSON.parse(await read(libraryKey)).length, 2);
  const setup = await current();
  const [download] = await Promise.all([page.waitForEvent('download'), cmd('export')]);
  const stream = await download.createReadStream();
  let payload = '';
  for await (const chunk of stream) payload += chunk;
  assert.equal(payload, JSON.parse(await read(libraryKey))[0][1]);
  await cmd('preset', 'Empty Inventory');
  await tab('Presets');
  await cmd('load', 'Hammer check');
  assert.deepEqual(await current(), setup);
  await page.reload();
  await page.locator('#chamber').waitFor({ state: 'attached' });
  assert.deepEqual(await current(), setup);
  await press('F3');
  await tab('Presets');
  const file = page.locator('#chamber input[type=file]');
  await file.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.locator('.tc-alert:not(:empty)').waitFor();
  assert.deepEqual(await current(), setup);
  await cmd('preset', 'Fresh Run');
  await tab('Presets');
  await file.setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(payload) });
  await page.locator('.tc-alert', { hasText: /Imported/ }).waitFor();
  assert.deepEqual(await current(), setup);
  console.log('Saved, duplicated, reloaded and imported a live check');
  for (const s of scenarios) {
    await press('Control+k');
    await cmd('launch', s.id);
    await page.locator('#chamber aside').waitFor({ state: 'hidden' });
    const run = await current();
    if (s.group === 'Mysteries') assert.equal(run.pending.source, s.id);
    if (s.group === 'Battles') assert.equal('fight-' + run.pending.foes.join('+'), s.id);
    assert.equal(run.silver >= 77, true);
    assert.deepEqual(errors, []);
  }
  console.log('Launched', scenarios.length, 'scenarios');
  await press('F3');
  await cmd('room');
  // A fresh chamber has one Utility slot, even with enough Silver for multiple dice.
  await press('Control+k');
  await cmd('launch', 'shop');
  const stock = page.locator('.wares .stock');
  const counter = stock.locator('.die-capacity');
  const buy = stock.locator('[data-op=buy]:enabled');
  // The dice are drawn on a shared WebGL canvas above the buttons. Sample the
  // center of the first die to verify that its rendered color follows availability.
  const dieChroma = async () => {
    const image = await stock.locator('[data-op=buy]').first().screenshot();
    return page.evaluate(async (png) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + png;
      await img.decode();
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(img.width / 2 - 10, img.height / 2 - 10, 20, 20).data;
      let peak = 0;
      for (let i = 0; i < pixels.length; i += 4)
        peak = Math.max(peak, Math.abs(pixels[i + 2] - pixels[i]));
      return peak;
    }, image.toString('base64'));
  };
  assert.equal(await counter.textContent(), 'Utility Dice 1/1 · Full');
  assert.ok((await dieChroma()) < 3, 'Full inventory should turn shop dice gray');
  assert.equal(await buy.count(), 0);
  await press('F3');
  await tab('Unlocks');
  await field('unlock:capacity-2').check();
  await press('F3');
  assert.equal(await counter.textContent(), 'Utility Dice 1/2');
  assert.equal(await buy.count(), 3);
  assert.ok((await dieChroma()) > 30, 'Freeing a slot should restore the blue die');
  const silver = (await current()).silver;
  await press('F3');
  await tab('Player');
  await fill('stat:silver', 14);
  await press('F3');
  assert.ok((await dieChroma()) < 3, 'Unaffordable dice should turn gray');
  await press('F3');
  await fill('stat:silver', silver);
  await press('F3');
  assert.ok((await dieChroma()) > 30, 'Restoring Silver should restore the blue die');
  await buy.first().click();
  assert.equal((await current()).silver, silver - 15);
  assert.equal(await counter.textContent(), 'Utility Dice 2/2 · Full');
  assert.equal(await buy.count(), 0);
  await page.locator('.wares [data-op=continue]').click();
  const markers = page.locator('#markers .feature,#markers .station,#markers .exit');
  await markers.first().waitFor();
  for (const size of [
    { width: 390, height: 844 },
    { width: 1366, height: 800 },
  ]) {
    await page.setViewportSize(size);
    await page.waitForFunction(() =>
      [...document.querySelectorAll('#markers .feature,#markers .station,#markers .exit')].every((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }),
    );
  }
  const rest = page.locator('#markers [data-op=rest]');
  for (let visit = 0; visit < 2; visit++) {
    await rest.click();
    await page.locator('[data-op=restore][data-value=hp]').click();
    await rest.waitFor();
  }
  const pile = page.locator('#markers [data-op=silverPile]');
  for (let i = 0; i < 2; i++) {
    const before = (await current()).silver;
    await pile.click();
    await page.waitForFunction(
      ([k, n]) => JSON.parse(JSON.parse(sessionStorage.getItem(k)).current).run.silver > n,
      [sessionKey, before],
    );
  }
  await page.locator('#markers [data-value=Mysteries]').click();
  await page.locator('.tc-search').waitFor();
  assert.equal(
    await page.locator('[data-cmd=launch]:visible').count(),
    scenarios.filter((s) => s.group === 'Mysteries').length,
  );
  await cmd('launch', 'gym');
  await page.locator('#encounter:not([data-framing])').waitFor();
  await press('Shift+F4');
  assert.notEqual((await current()).settings.seed, setup.settings.seed);
  await press('F2');
  await page.locator('#chamber').waitFor({ state: 'detached' });
  await page.locator('#encounter.fight:not([data-framing])').waitFor();
  assert.equal(await read(storage), saved);
  assert.deepEqual(errors, []);
  console.log('Repeated physical pickup, station, reseed and original save passed');
} finally {
  await browser.close();
  server.close();
}
