// Fixed card catalogue fixture. No combat or deck edits.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';
import { starters, pools, cards, canUp } from '../isometric/tape-cards.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const capture = async name => {
    if (process.env.EXPERIMENTS_EVIDENCE) await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + name + '.png' });
  };
  await page.goto((process.env.EXPERIMENTS_URL ?? base) + 'isometric-cards.html?calm=1');
  await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  await page.evaluate(async () => {
    window.__fast = true;
    __tape.state.frozen = true;
    Object.assign(__night.S.flags, { intro: true, at: 'lobby' });
    await __night.leaveTitle();
  });
  const menu = page.getByRole('button', { name: 'Expedition menu' });
  const gallery = page.getByRole('dialog', { name: 'Card Gallery' });
  const open = async () => {
    await menu.click();
    await page.getByRole('button', { name: 'Card Gallery' }).click();
    await gallery.waitFor();
  };
  const deck = () => page.evaluate(() => JSON.stringify([__night.S.cards, __night.S.sparks]));
  const before = await deck();
  await open();
  await capture('gallery');
  const choose = label => gallery.locator('label').filter({ hasText: label }).click();
  const ids = () => gallery.locator('.tcard').evaluateAll(els => els.map(el => JSON.parse(el.dataset.look).id).sort());
  assert.equal(await gallery.getByRole('radio', { name: 'Sofia' }).isChecked(), true);
  await gallery.locator('.tcard').first().click();
  const detail = page.locator('#tape-look');
  await detail.waitFor();
  await detail.locator('.lk-sheet').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  await capture('detail');
  await page.keyboard.press('Escape');
  await detail.waitFor({ state: 'hidden' });
  await gallery.waitFor();
  await choose('Starters');
  for (const who of Object.keys(starters)) {
    await choose(new RegExp('^' + who + '$', 'i'));
    assert.deepEqual(await ids(), [...new Set(starters[who])].sort());
    await choose('Card pool');
    const expected = who === 'shared' ? [...pools.found, ...pools.clear, ...pools.kept, ...pools.deep] : pools[who];
    assert.deepEqual(await ids(), [...expected].sort());
    await choose('Starters');
  }
  await choose(/^All$/);
  assert.deepEqual(await ids(), [...new Set(Object.values(starters).flat())].sort());
  await choose('Card pool');
  assert.deepEqual(await ids(), Object.values(pools).flat().sort());
  await choose('All cards');
  assert.deepEqual(await ids(), Object.keys(cards).sort());
  await choose('Hunter');
  await choose('Show upgrades');
  const upgradable = (await ids()).filter(id => canUp({ id }));
  assert.equal(await gallery.locator('.tcard.up').count(), upgradable.length);
  await gallery.locator('.tcard').first().click({ button: 'right' });
  await detail.waitFor();
  assert.match(await detail.locator('h2').textContent(), /✦/);
  await detail.click();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 568 });
    await capture('gallery-' + width);
    assert.ok(await gallery.evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.ok(await gallery.locator('#gallery-cards').evaluate(el => el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth));
  }
  await gallery.locator('.tcard').first().focus();
  await page.keyboard.press('Enter');
  await detail.waitFor();
  await detail.locator('.lk-sheet').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  await capture('detail-320');
  assert.ok(await detail.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.keyboard.press('Escape');
  await detail.waitFor({ state: 'hidden' });
  await gallery.getByRole('button', { name: 'Close' }).click();
  await gallery.waitFor({ state: 'hidden' });
  await open();
  assert.equal(await gallery.getByRole('checkbox').isChecked(), false);
  await page.keyboard.press('ArrowRight');
  assert.equal(await gallery.getByRole('radio', { name: 'Caleb' }).isChecked(), true);
  await page.keyboard.press('Escape');
  await gallery.waitFor({ state: 'hidden' });
  assert.equal(await deck(), before);
  assert.ok(await menu.evaluate(el => el === document.activeElement));
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.locator('#night-dice').click();
  await page.locator('#tape-deck .dk-groups .tcard').first().click({ button: 'right' });
  await detail.waitFor();
  await page.keyboard.press('Escape');
  await detail.waitFor({ state: 'hidden' });
  const deckPanel = page.locator('#tape-deck');
  assert.ok(await deckPanel.isVisible());
  await deckPanel.locator('.dk-groups .tcard').first().click();
  for (const [width, height] of [[1024, 720], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await capture('deck-' + width);
    assert.ok(await deckPanel.evaluate(el => el.scrollWidth <= el.clientWidth), 'Deck width at ' + width);
  }
  await page.getByRole('tab', { name: 'Inventory' }).click();
  await page.getByRole('tab', { name: 'Deck' }).click();
  assert.equal(await deckPanel.locator('.tcard.marked').count(), 1);
  assert.equal(await deck(), before);
  await page.keyboard.press('Escape');
  await page.locator('#tape-deck').waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log('Gallery filters, upgrades, inspection, phone layout and unchanged deck passed.');
} finally {
  await browser.close();
  server.close();
}
