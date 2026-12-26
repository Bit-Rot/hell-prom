// Browser defaults must stay disabled even in overlays mounted outside #game.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 680 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = (process.env.EXPERIMENTS_URL ?? base) + 'isometric-tape.html';
  const unselected = async () => assert.equal(await page.evaluate(() => getSelection().toString()), '');
  const rightClick = async selector => {
    const el = page.locator(selector);
    await el.evaluate(node => {
      window.blocked = false;
      node.addEventListener('contextmenu', event => {
        event.stopPropagation();
        window.blocked = event.defaultPrevented;
      }, { once: true });
    });
    await el.click({ button: 'right' });
    assert.ok(await page.evaluate(() => window.blocked), selector);
  };
  await page.goto(url + '?calm=1');
  await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
  await page.keyboard.press('Control+a');
  await unselected();
  await page.evaluate(async () => { __tape.state.frozen = true; await __night.leaveTitle(); });
  const line = page.locator('#night .n-text');
  await line.waitFor();
  const first = await line.innerText();
  await rightClick('#night .n-text');
  assert.equal(await line.innerText(), first);
  const { x, y } = await line.boundingBox();
  await page.mouse.move(x + 8, y + 10);
  await page.mouse.down();
  await page.mouse.move(x + 185, y + 10, { steps: 6 });
  await unselected();
  await page.mouse.up();
  await line.dblclick();
  await unselected();
  assert.notEqual(await line.innerText(), first);
  await page.keyboard.press('F2');
  await rightClick('[data-cheat="skip"]');
  await Promise.all([page.waitForEvent('domcontentloaded'), page.locator('[data-cheat="skip"]').click()]);
  await page.waitForFunction(() => window.__night?.S.flags.intro && !document.querySelector('#game').inert);
  await page.keyboard.press('F2');
  await rightClick('#game canvas:first-child');
  await page.locator('#night-dice').click();
  await rightClick('#td-dice-tab');
  // The menu used to add a second, custom gold focus ring.
  await page.keyboard.press('ArrowRight');
  for (const selector of ['#td-inventory-tab', '#tape-dice .td-close']) {
    const control = page.locator(selector);
    assert.ok(await control.evaluate(el => el.matches(':focus-visible')), selector);
    assert.equal(await control.evaluate(el => getComputedStyle(el).outlineStyle), 'none', selector);
    assert.notEqual(await control.evaluate(el => getComputedStyle(el).boxShadow), 'none', selector);
    await page.keyboard.press('Tab');
  }
  await page.locator('#td-dice-tab').click();
  await page.locator('#td-dice .td-inspect h3').dblclick();
  await unselected();
  await page.keyboard.press('Escape');
  assert.ok(!await page.locator('#tape-dice').isVisible());
  await page.goto(url + '?setup=1');
  const seed = page.locator('input[name="seed"]');
  await seed.evaluate(el => { el.closest('details').open = true; });
  await seed.dblclick();
  await page.keyboard.press('Control+a');
  await page.waitForFunction(() => {
    const el = document.querySelector('input[name="seed"]');
    return el.selectionStart === el.selectionEnd;
  });
  assert.deepEqual(errors, []);
  console.log('Selection, right-click, dialogue, overlays and preset input checks passed.');
} finally {
  await browser.close();
  server.close();
}
