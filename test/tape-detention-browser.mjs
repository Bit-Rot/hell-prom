// Fixed deckbuilder saves. Visit the later dialogue without playing any fights.
import assert from 'node:assert/strict';
import { openHarness } from '../tools/browser-harness.mjs';

const { browser, server, base } = await openHarness();
const url = (process.env.EXPERIMENTS_URL ?? base) + 'isometric-cards.html?calm=1';
const key = 'hell-prom.experiments.cards-2.expedition.v4';
async function check(id, returns) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  async function load(visits) {
    await page.goto(url);
    await page.waitForFunction(() => window.__game?.()?.w && !document.querySelector('#game').inert);
    await page.evaluate(async visits => {
      window.__fast = true;
      __tape.state.frozen = true;
      if (visits != null) {
        Object.assign(__night.S.flags, { intro: true, katzDown: true, at: 'lobby' });
        __night.S.hub.returns = visits;
      }
      await __night.leaveTitle();
    }, visits);
  }
  // Read until a choice or the end of a conversation.
  const read = () => page.evaluate(async () => {
    const box = document.querySelector('#night'), lines = [];
    for (let i = 0; i < 120; i++) {
      await new Promise(resolve => setTimeout(resolve, 60));
      if (!box.hidden) {
        lines.push(box.innerText);
        if (box.querySelector('button')) break;
        box.click();
      } else if (!__night.isBusy() && !document.querySelector('#game').inert) break;
    }
    return lines.join('\n');
  });
  const talk = () => page.locator('#markers .cast-pin[data-value="' + id + '"]').evaluate(el => el.click());
  const shaun = id === 'shaun';
  await load(returns);
  await talk();
  const lobby = await read();
  if (shaun) {
    assert.match(lobby, returns === 1 ? /won every toss/i : /sprinklers/i);
    assert.equal(await page.evaluate(() => __night.S.luck), returns === 1 ? 4 : 3);
  } else {
    assert.match(lobby, returns === 1 ? /since February/i : /since March/i);
  }

  const flag = shaun ? 'talk2-shaun' : 'talk3-wendy';
  assert.equal(await page.evaluate(flag => !!__night.S.done[flag], flag), shaun ? returns === 1 : returns >= 2);

  // Recreate a mid-run save from before the fix, with only the detention flag.
  await page.evaluate(async ({ key, shaun }) => {
    const { begin } = await import('./isometric/expedition.mjs');
    const { floorLayout } = await import('./isometric/tape-layout.mjs');
    const data = JSON.parse(localStorage.getItem(key));
    const layout = shaun ? 'field' : 'east', seed = 'detention-' + layout;
    const g = begin({ layout, seed }, data.profile, 0, true, floorLayout(layout));
    if (shaun) {
      g.w.room = 'science';
      g.w.visited.push('science');
      g.w.cleared.push('science');
    } else g.run.pending = { type: 'boss' };
    data.run = g.run;
    Object.assign(data.night, { inLobby: false, floorId: seed, night: shaun ? 2 : 3 });
    Object.assign(data.night.flags, { left: true, out: true, at: shaun ? 'science' : null });
    delete data.night.done['talk2-shaun'];
    delete data.night.done['talk3-wendy'];
    localStorage.setItem(key, JSON.stringify(data));
  }, { key, shaun });
  await load();
  if (shaun) {
    await talk();
    if (returns > 1) {
      // A different detention conversation must leave the one Luck grant available.
      assert.match(await read(), /won every toss/i);
      await talk();
    }
    const weights = await read();
    assert.equal(await page.evaluate(() => __night.S.luck), 4);
    assert.match(weights, /Spot me/);
    await page.getByRole('button', { name: /Spot him/ }).click();
    await read();
    await talk();
    assert.match(await read(), /finished by the time/);
    assert.equal(await page.evaluate(() => __night.S.luck), 4);
  } else {
    assert.match(await read(), /Turn the light on/);
    await page.getByRole('button', { name: /Turn the light on/ }).click();
    assert.match(await read(), /Wendy is already walking/);
    const recall = page.getByRole('button', { name: /away since March/ });
    assert.equal(await recall.count(), returns > 1 ? 1 : 0);
    if (returns > 1) {
      await recall.click();
      assert.match(await page.locator('#night .n-text').innerText(), /I know where he has been/);
    }
  }
  assert.deepEqual(errors, []);
  console.log(id, 'return', returns, 'passed');
  await page.close();
}
try {
  await check('wendy', 1);
  await check('wendy', 2);
  await check('shaun', 1);
  await check('shaun', 2);
} finally {
  await browser.close();
  server.close();
}
