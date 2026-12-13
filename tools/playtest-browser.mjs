import {mkdir, mkdtemp, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {action, activate, die, openHarness, revealDialogueLine} from './browser-harness.mjs';
import {playtestDialogueScenes} from './playtest-game.mjs';
import {checkTrace} from './playtest-results.mjs';
import {statsOptions} from './playtest-variant.mjs';
import {RUN_KEY} from '../run-storage.mjs';

const viewports = {desktop:{width:1280, height:720}, mobile:{width:390, height:844}};
const gameplayInputs = new Set([
  'boss', 'explore', 'die', 'slot', 'reroll', 'target', 'play', 'discard', 'confirm-discard', 'skip-discard', 'end-turn',
  'reward', 'reward-gold', 'reward-relic', 'open-level-up-cards', 'take-level-up', 'skip-level-up',
  'banish-level-up', 'reroll-level-up', 'leave-rewards', 'event', 'shop', 'leave-shop', 'choose-id',
  'choose-key', 'cancel-choice', 'treasure', 'camp', 'dialogue-advance', 'dialogue-skip', 'dialogue-choose',
]);

async function readCheckpoint(page) {
  if (await page.locator('#dialogue:not([hidden])').count()) await revealDialogueLine(page);
  return page.evaluate(() => {
    const text = selector => document.querySelector(selector)?.textContent;
    const matches = (selector, pattern) => text(selector)?.match(pattern)?.slice(1).map(Number);
    const phase = document.querySelector('#room').dataset.phase;
    const state = {
      phase, hp:Number(text('#hud-stats .health b')),
      maxHp:matches('#hud-stats .health', /\/\s*(\d+)/)?.[0],
      gold:Number(text('#hud-stats .gold b')),
      mapTurn:matches('#trail', /Map turn\s*(\d+)/)?.[0],
      deckSize:Number(text('#hud-stats [data-value="deck"] b')),
      relicCount:Number(text('#hud-stats [data-value="relic"] b')),
      levelProgress:matches('.level-progress', /Lv (\d+).*?(\d+)\/(\d+) XP/) ?? null,
    };
    if (phase === 'battle' || phase === 'reward') {
      state.turn = matches('.turn-label', /Turn (\d+)/)?.[0];
      state.dice = [...document.querySelectorAll('#room [data-die]')].map(element => [
        Number(element.dataset.die), element.classList.contains('effect-blind') ? null :
          Number(element.getAttribute('aria-label').match(/^Die (\d+)/)?.[1]),
      ]).sort(([a], [b]) => a - b);
      state.enemies = [...document.querySelectorAll('#room .enemy[data-action="target"]')].map(element => [
        Number(element.dataset.value), Number(element.querySelector('[role="meter"]').getAttribute('aria-valuenow')),
        element.getAttribute('aria-pressed') === 'true',
      ]);
    }
    const dialogue = document.querySelector('#dialogue');
    if (dialogue && !dialogue.hidden) {
      state.dialogue = {
        scene:dialogue.dataset.scene, beat:dialogue.dataset.beat,
        speaker:dialogue.querySelector('.dialogue-speaker').textContent || null,
        text:dialogue.querySelector('.dialogue-line').textContent,
        skippable:dialogue.dataset.skippable === 'true',
        choices:[...dialogue.querySelectorAll('[data-action="dialogue-choose"]')].map(button =>
          [button.dataset.value, button.textContent]),
      };
    }
    return state;
  });
}

async function startCampaign(page, base, {seed, characterIds, stats, unlockIds = []}) {
  await page.goto(base + '?seed=' + encodeURIComponent(seed), {waitUntil:'load'});
  const click = (key, value) => activate(page, action(page, key, value));
  if (Object.values(stats).some(Boolean) || unlockIds.length) {
    await click('progression');
    for (const [key, value] of Object.entries(stats)) {
      const {label,steps,checkbox} = statsOptions[key];
      if (checkbox) {
        await page.getByRole('checkbox',{name:label,exact:true}).setChecked(value);
      } else {
        const increases = steps.indexOf(value);
        for (let index = 0; index < increases; index++) await click('increase-stat', key);
      }
    }
    for (const key of unlockIds) {
      const checkbox = page.locator('[data-unlock-id=' + JSON.stringify(key) + ']');
      const group = page.locator('.unlock-group').filter({has:checkbox});
      if (await group.getAttribute('open') === null) await activate(page,group.locator('summary'));
      await checkbox.check();
    }
    await click('main-menu', 'back');
  }
  await click('new-game');
  for (const key of characterIds) {
    await activate(page,page.locator('.character-choice').filter({has:page.locator('[data-character-id=' + JSON.stringify(key) + ']')}));
  }
  await click('start-run');
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state,RUN_KEY);
  if (!isDeepStrictEqual(saved.characterIds,characterIds) || !isDeepStrictEqual(saved.unlockIds,unlockIds)) {
    throw new Error('Saved party or unlocks diverged');
  }
}

async function replayInput(page, [key, value]) {
  if (!gameplayInputs.has(key)) throw new Error('Unexpected gameplay input ' + key);
  const click = (name, id) => activate(page, action(page, name, id));
  const picker = page.locator('#card-reward');
  const openPicker = await picker.isVisible();
  const levelPicker = openPicker && (await picker.locator('h2').innerText()).startsWith('Level ');
  const levelMove = ['take-level-up', 'skip-level-up', 'reroll-level-up', 'banish-level-up'].includes(key);
  if (openPicker && (levelPicker ? !levelMove : key !== 'reward')) {
    await activate(page, picker.getByRole('button', {name:'Back'}));
  }
  if (key === 'reward' && (!openPicker || levelPicker)) await click('open-reward-cards');
  if (levelMove && !levelPicker) await click('open-level-up-cards');
  if (key === 'banish-level-up') await click('toggle-banish');
  if (key === 'die') await activate(page, die(page, value));
  else if (key === 'dialogue-skip') {
    // Recorded CLI skips still use the dialogue action handler during replay.
    await page.locator('#dialogue:not([hidden])').evaluate(overlay => {
      const input = document.createElement('button');
      input.dataset.action = 'dialogue-skip';
      overlay.append(input);
      input.click();
      input.remove();
    });
  } else await click(key, value);
}

export async function replayBrowser(trace, {viewport, evidence}) {
  checkTrace(trace);
  if (trace.spec.fixture) throw new Error('Browser replay requires a campaign trace');
  if (!trace.spec.characterIds) throw new Error('Browser replay requires a Hell-Prom party trace. Use engine replay for older solo traces.');
  if (!Object.hasOwn(viewports, viewport)) throw new Error('Use desktop or mobile for --viewport');
  const {dialogue, dialogueFixture, combatDialogue} = trace.spec;
  const dialogueScenes = playtestDialogueScenes(trace.spec);
  const combat = dialogue === true && combatDialogue === true && !dialogueFixture ? undefined : {};
  const {browser, server, base} = await openHarness({dialogueScenes, combatDialogue:combat});
  const errors = [];
  let page;
  let step = 0;
  let actual;
  let expected = trace.initial.visible;
  try {
    page = await browser.newPage({viewport:viewports[viewport], hasTouch:viewport === 'mobile', reducedMotion:'reduce'});
    page.setDefaultTimeout(3500);
    page.on('pageerror', error => errors.push({type:'exception', message:error.message}));
    page.on('console', message => {
      if (message.type() === 'error') errors.push({type:'console', message:message.text()});
    });
    page.on('response', response => {
      if (response.status() >= 400) errors.push({type:'http', status:response.status(), url:response.url()});
    });
    page.on('requestfailed', request => {
      errors.push({type:'network', url:request.url(), message:request.failure()?.errorText});
    });
    async function verify() {
      actual = await readCheckpoint(page);
      if (!isDeepStrictEqual(actual, expected)) throw new Error('Rendered state diverged');
      if (errors.length) throw new Error('Browser reported errors');
    }
    await startCampaign(page, base, trace.spec);
    await verify();
    for (const entry of trace.steps) {
      step++;
      expected = entry.visible;
      actual = null;
      for (const input of entry.inputs) await replayInput(page, input);
      await verify();
    }
    return {ok:true, steps:step, outcome:actual.phase, viewport, reproducedPrefix:!!trace.failure};
  } catch (error) {
    await mkdir(evidence, {recursive:true});
    const reportDir = await mkdtemp(join(evidence, 'replay-'));
    const screenshot = page && join(reportDir, 'screen.png');
    let screenshotStatus;
    try {
      if (page) {
        actual ??= await readCheckpoint(page).catch(() => null);
        await page.screenshot({path:screenshot, timeout:3500});
        screenshotStatus = screenshot;
      }
    } catch (captureError) {
      errors.push({type:'screenshot', message:captureError.message});
    }
    const report = {ok:false, viewport, step, move:trace.steps[step - 1]?.move,
      inputs:trace.steps[step - 1]?.inputs, message:error.message, expected, actual, errors,
      screenshot:screenshotStatus, report:join(reportDir, 'failure.json')};
    await writeFile(report.report, JSON.stringify(report, null, 2) + '\n');
    return report;
  } finally {
    try {
      await browser.close();
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  }
}
