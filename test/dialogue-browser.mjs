import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {playableIds} from '../roster.mjs';
import {RUN_KEY} from '../run-storage.mjs';
import {action, activate, openHarness, phase} from '../tools/browser-harness.mjs';
import {readScene} from '../tools/build-dialogue.mjs';

const routeSeed = 'lantern-route-30';
const evidence = process.env.DIALOGUE_EVIDENCE;
const live = process.env.DIALOGUE_URL;
if (evidence) await mkdir(evidence, {recursive:true});

async function campaign(browser, base, width, height, seed = routeSeed) {
  const page = await browser.newPage({viewport:{width,height}, hasTouch:width < 600});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(base)) errors.push(response.status() + ' ' + response.url());
  });
  page.on('requestfailed', request => {
    if (request.url().startsWith(base)) errors.push(request.url() + ' ' + request.failure()?.errorText);
  });
  await page.addInitScript(() => {
    window.dialogueAudio = {attempts:0, played:0};
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      if (this.src.endsWith('/lantern-rattle.wav')) {
        window.dialogueAudio.attempts++;
        this.addEventListener('playing', () => window.dialogueAudio.played++, {once:true});
      }
      return play.call(this);
    };
  });

  const press = (name, value) => activate(page, action(page, name, value));
  const modal = page.locator('#dialogue');
  const line = modal.locator('.dialogue-line');
  const revealed = modal.locator('.dialogue-line[data-revealed="true"]');
  const audio = () => page.evaluate(() => window.dialogueAudio);
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, RUN_KEY);
  const plot = () => modal.locator('.dialogue-portrait').evaluateAll(elements => elements.map(element => {
    const {x, y, width, height} = element.getBoundingClientRect();
    return [element.dataset.position, x, y, width, height];
  }));
  const beat = async (scene, id) => {
    await page.locator('#dialogue[open][data-scene="' + scene + '"][data-beat="' + id + '"]').waitFor();
  };
  const capture = name => evidence && page.screenshot({path:join(evidence, name + '.png')});

  await page.goto(new URL('?seed=' + seed, base).href);
  await press('new-game');
  for (const id of playableIds) await activate(page, page.locator('.character-choice:has([data-character-id="' + id + '"])'));
  await press('start-run');
  return {page, press, modal, line, revealed, audio, save, plot, beat, capture, errors};
}

async function shipped(browser, base, width, height) {
  const {page, press, modal, line, revealed, audio, save, plot, beat, capture, errors} =
    await campaign(browser, base, width, height);
  const mobile = width < 600;
  const next = mobile ? () => press('dialogue-advance') : () => page.keyboard.press('Enter');
  const instant = modal.getByLabel('Instant text');
  const mute = modal.getByLabel('Mute');
  try {
    await beat('run-opening', 'roll-call');
    assert.equal(await phase(page), 'map');
    assert.equal(await modal.locator('.dialogue-speaker').textContent(), 'Candice');
    await page.waitForFunction(() => [...document.querySelectorAll('#dialogue img')].every(img => img.complete && img.naturalWidth));
    assert.equal(await modal.locator('.dialogue-portrait:not(.is-empty)').count(), 4);
    const positions = await plot();
    assert.deepEqual(positions.map(([position]) => position), ['left-outer','left-inner','right-inner','right-outer']);
    for (const [, x, y, w, h] of positions) assert.ok(x >= 0 && x + w <= width && y >= 0 && y + h <= height);
    await action(page, 'explore', '-1,0').evaluate(button => button.click());
    assert.equal((await save()).map.turn, 0);

    await next();
    await revealed.waitFor();
    assert.equal(await modal.locator('.is-focused').getAttribute('data-character'), 'brock');
    assert.equal(await modal.locator('.is-speaker').getAttribute('data-character'), 'candice');
    await capture('opening-' + width);
    await next();
    await beat('run-opening', 'door');
    assert.deepEqual(await plot(), positions);
    await activate(page, modal.getByRole('button', {name:'History'}));
    assert.match(await modal.getByRole('region', {name:'Dialogue history'}).innerText(), /The gym was here/);
    if (mobile) await activate(page, modal.getByRole('button', {name:'Back to scene'}));
    else await page.keyboard.press('Escape');
    assert.equal(await modal.getByRole('region', {name:'Dialogue history'}).isVisible(), false);

    if (mobile) {
      await press('dialogue-skip');
      await mute.waitFor({state:'hidden'});
    } else {
      await instant.check();
      await revealed.waitFor();
      assert.match(await line.textContent(), /a door\. It's breathing/);
      await press('dialogue-advance');
      await beat('run-opening', 'dress-code');
      assert.match(await revealed.textContent(), /formal shoes|corsage/);
      await press('dialogue-advance');
      await beat('run-opening', 'hinge');
      assert.deepEqual(await plot(), positions);
      await press('dialogue-advance');
    }
    assert.equal(await modal.isVisible(), false);
    assert.equal(await phase(page), 'map');

    await press('explore', '-1,0');
    await press('event', 'leave');
    await press('explore', '-2,0');
    await beat('campfire-lantern', 'set-it-down');
    assert.equal(await phase(page), 'camp');
    await action(page, 'camp', 'rest').evaluate(button => button.click());
    assert.equal((await save()).phase, 'camp');
    if (mobile) {
      await activate(page, mute);
      assert.equal(await mute.isChecked(), true);
      await next();
      await revealed.waitFor();
    } else {
      await instant.uncheck();
      const snapshot = await page.evaluate(key => localStorage.getItem(key), RUN_KEY);
      await press('dialogue-advance');
      await beat('campfire-lantern', 'rattle');
      await next();
      await revealed.waitFor();
      assert.equal(await modal.locator('.is-focused').getAttribute('data-expression'), 'surprised');
      assert.deepEqual(await audio(), {attempts:0, played:0});
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RUN_KEY, snapshot]);
      await page.reload();
      await press('continue-run');
      await beat('campfire-lantern', 'set-it-down');
    }
    await press('dialogue-advance');
    await beat('campfire-lantern', 'rattle');
    const reaction = modal.locator('.is-focused[data-character="riley"][data-expression="surprised"]');
    await reaction.waitFor();
    await line.filter({hasText:'Something'}).waitFor();
    if (mobile) assert.deepEqual(await audio(), {attempts:0, played:0});
    else {
      await page.waitForFunction(() => window.dialogueAudio.played === 1);
      assert.equal((await audio()).attempts, 1);
    }
    await revealed.waitFor();
    await capture('camp-rattle-' + width);

    await page.reload();
    assert.equal(await phase(page), 'main-menu');
    await press('continue-run');
    await beat('campfire-lantern', 'rattle');
    await reaction.waitFor();
    assert.match(await revealed.textContent(), /rattles inside the glass/);
    assert.deepEqual(await audio(), {attempts:0, played:0});
    assert.equal(await mute.isChecked(), mobile);
    if (mobile) await press('dialogue-skip');
    else {
      await instant.check();
      await press('dialogue-advance');
      await beat('campfire-lantern', 'leave-it');
      await press('dialogue-advance');
    }
    assert.equal(await modal.isVisible(), false);
    assert.equal(await phase(page), 'camp');
    assert.equal((await save()).runTags.includes('heard-lantern-rattle'), !mobile);
    assert.equal(await action(page, 'camp', 'upgrade').isEnabled(), true);
    await press('camp', 'rest');

    await press('explore', '1,0');
    await beat('candlewater', mobile ? 'first-time' : 'heard');
    assert.equal(await phase(page), 'battle');
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    await action(page, 'end-turn').evaluate(button => button.click());
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    await revealed.waitFor();
    await capture('candlewater-' + width);
    if (mobile) await press('dialogue-skip');
    else {
      await press('dialogue-advance');
      await beat('candlewater', 'feet');
      await press('dialogue-advance');
    }
    assert.equal(await modal.isVisible(), false);
    assert.equal(await phase(page), 'battle');
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    await press('end-turn');
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 2');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function choices() {
  const scene = await readScene(new URL('./fixtures/dialogue-choice.yml', import.meta.url));
  const {browser,server,base} = await openHarness({dialogueScenes:[scene]});
  try {
    for (const [option, outcome, tag] of [['take','carry','took-lantern'], ['leave','empty-handed','left-lantern']]) {
      const {page,press,modal,beat,save,capture,errors} = await campaign(browser, base, 390, 844, 'choice-test');
      try {
        await beat('lantern-choice', 'question');
        await modal.getByLabel('Instant text').check();
        await press('dialogue-advance');
        await beat('lantern-choice', 'decide');
        assert.equal(await action(page, 'dialogue-skip').isVisible(), false);
        assert.deepEqual(await modal.getByRole('group', {name:'Choose a response'}).getByRole('button').allTextContents(),
          ['Take it.', 'Leave it here.']);
        await capture('choice-' + option);
        await page.reload();
        await press('continue-run');
        await beat('lantern-choice', 'decide');
        assert.equal(await modal.getByRole('group', {name:'Choose a response'}).getByRole('button').count(), 2);
        await press('dialogue-choose', option);
        await beat('lantern-choice', outcome);
        assert.ok((await save()).runTags.includes(tag));
        await press('dialogue-advance');
        assert.equal(await modal.isVisible(), false);
        assert.equal(await phase(page), 'map');
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

const {browser,server,base} = await openHarness();
try {
  for (const [width, height] of [[1280,720], [320,568]]) {
    await shipped(browser, live ?? base, width, height);
    console.log('Dialogue passed at ' + width + ' × ' + height + (live ? ' on GitHub Pages.' : ' in local Chromium.'));
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
if (!live) {
  await choices();
  console.log('Both fixture choices passed after browser reload.');
}
