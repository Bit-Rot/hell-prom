import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {currentDialogue, dialogueAction} from '../dialogue.mjs';
import {combatDialogue} from '../dialogue-scenes.mjs';
import {Game, seededRandom} from '../game.mjs';
import {playableIds} from '../roster.mjs';
import {encodeRun, RUN_KEY} from '../run-storage.mjs';
import {action, activate, openHarness, phase, revealDialogueLine} from '../tools/browser-harness.mjs';
import {readScene} from '../tools/build-dialogue.mjs';

const routeSeed = 'lantern-route-646';
const evidence = process.env.DIALOGUE_EVIDENCE;
const live = process.env.DIALOGUE_URL;
if (evidence) await mkdir(evidence, {recursive:true});

async function waitForArt(page) {
  // Rapid transitions on Pages can cancel the preceding room's image requests.
  if (live) await page.waitForFunction(() =>
    [...document.querySelectorAll('#room img')].every(image => image.complete && image.naturalWidth));
}

async function campaign(browser, base, width, height, seed = routeSeed, party = playableIds) {
  const page = await browser.newPage({viewport:{width,height}, hasTouch:width < 600});
  page.setDefaultTimeout(live ? 30000 : 5000);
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

  const press = async (name, value) => {
    await activate(page, action(page, name, value));
    if (!name.startsWith('dialogue-')) await waitForArt(page);
  };
  const overlay = page.locator('#dialogue');
  const line = overlay.locator('.dialogue-line');
  const revealed = overlay.locator('.dialogue-line[data-revealed="true"]');
  const audio = () => page.evaluate(() => window.dialogueAudio);
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, RUN_KEY);
  const plot = () => overlay.locator('.dialogue-portrait').evaluateAll(elements => elements.map(element => {
    const {x, y, width, height} = element.getBoundingClientRect();
    return [element.dataset.character, x, y, width, height];
  }));
  const beat = async (scene, id) => {
    await page.locator('#dialogue:not([hidden])[data-scene="' + scene + '"][data-beat="' + id + '"]').waitFor();
  };
  const capture = name => evidence && page.screenshot({path:join(evidence, name + '.png')});

  await page.goto(new URL('?seed=' + seed, base).href);
  await press('new-game');
  await page.getByRole('heading',{name:'Choose 2–5 characters'}).waitFor();
  const start = action(page,'start-run');
  let count = 0;
  const check = async () => {
    assert.equal(await page.locator('#party-count').innerText(),count + ' of 5 selected');
    assert.equal(await start.isEnabled(),count >= 2);
  };
  const toggle = async id => {
    const input = page.locator('[data-character-id="' + id + '"]');
    if (width < 600) await input.locator('..').tap();
    else await input.press('Space');
    count += await input.isChecked() ? 1 : -1;
    await check();
  };
  await check();
  for (const id of party) await toggle(id);
  if (party.length === 2) {
    await toggle(party[0]);
    await toggle(party[0]);
    await capture('picker-' + width);
  }
  if (width < 600) await start.tap();
  else await start.press('Enter');
  await waitForArt(page);
  return {page, press, overlay, line, revealed, audio, save, plot, beat, capture, errors};
}

async function duo(browser, base, width, height) {
  const {page,press,overlay,save,plot,beat,capture,errors} =
    await campaign(browser,base,width,height,'lantern-route-30',['riley','max']);
  try {
    await beat('small-party-opening','door');
    assert.deepEqual(await plot(),[]);
    assert.deepEqual((await save()).characterIds,['max','riley']);
    assert.equal((await save()).deck.length,8);
    await page.reload();
    await press('continue-run');
    await beat('small-party-opening','door');
    const advance = async () => {
      await revealDialogueLine(page);
      await press('dialogue-advance');
    };
    await advance();
    await beat('small-party-opening','music');
    await advance();
    await press('explore','1,0');
    assert.equal((await save()).phase,'battle');
    while (await overlay.isVisible()) {
      assert.ok((await plot()).every(([id]) => ['max','riley'].includes(id)));
      await advance();
    }
    const sprites = page.getByRole('group',{name:'Party',exact:true}).getByRole('img');
    const names = () => sprites.evaluateAll(images => images.map(image => image.alt));
    assert.deepEqual(await names(),['Stasi','Hunter']);
    await page.reload();
    await press('continue-run');
    assert.deepEqual(await names(),['Stasi','Hunter']);
    await sprites.evaluateAll(images => Promise.all(images.map(image => image.decode())));
    await capture('duo-combat-' + width);
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
  }
}

async function shipped(browser, base, width, height) {
  const {page, press, overlay, line, revealed, audio, save, plot, beat, capture, errors} =
    await campaign(browser, base, width, height);
  const mobile = width < 600;
  const next = mobile ? () => press('dialogue-advance') : () => page.keyboard.press('Enter');
  const advance = async () => {
    await revealDialogueLine(page);
    await next();
  };
  try {
    await beat('run-opening', 'roll-call');
    assert.equal(await phase(page), 'map');
    assert.equal(await overlay.locator('.dialogue-speaker').textContent(), 'Talia');
    await page.waitForFunction(() => [...document.querySelectorAll('#dialogue img')].every(img => img.complete && img.naturalWidth));
    assert.equal(await overlay.evaluate(element => element.tagName), 'SECTION');
    assert.deepEqual(await overlay.locator('button, input').allTextContents(), ['Continue']);
    assert.equal(await page.locator('#game').evaluate(element => element.inert), true);
    const panel = await overlay.locator('.dialogue-panel').boundingBox();
    assert.ok(panel.x > 0 && panel.x + panel.width < width);
    assert.ok(panel.y > 0 && panel.y + panel.height < height);
    assert.equal(await overlay.locator('.dialogue-frame path[d]').count(), 1);
    assert.ok(await overlay.evaluate(el => getComputedStyle(el, '::before').animationName === 'dialogue-dim'));
    const positions = await plot();
    assert.deepEqual(positions.map(([character]) => character), ['candice','brock','riley','max','felix']);
    for (const [index, [, x, y, w, h]] of positions.entries()) {
      assert.ok(x >= 0 && x + w <= width && y >= 0 && y + h <= height + 1);
      assert.ok(y + h * .35 < panel.y, 'the bubble sits below the faces');
      if (!mobile) assert.ok(Math.abs(y + h - height) < 1);
      assert.ok(Math.abs(w / h - 2 / 3) < .004);
      if (index) {
        const [, previousX, , previousWidth] = positions[index - 1];
        assert.ok(Math.abs(x - previousX - previousWidth / 2) < 1);
      }
    }
    assert.equal(await overlay.locator('.dialogue-portrait').first().evaluate(image => getComputedStyle(image).transform), 'none');
    await action(page, 'explore', '-1,1').evaluate(button => button.click());
    assert.equal((await save()).map.turn, 0);

    await revealDialogueLine(page);
    await revealed.waitFor();
    assert.equal(await overlay.locator('.is-focused').getAttribute('data-character'), 'brock');
    assert.equal(await overlay.locator('.is-speaker').getAttribute('data-character'), 'candice');
    await capture('opening-' + width);
    await next();
    await beat('run-opening', 'door');
    assert.deepEqual(await plot(), positions);
    await revealDialogueLine(page);
    assert.match(await line.textContent(), /a door\. It's breathing/);
    await next();
    await beat('run-opening', 'dress-code');
    await revealDialogueLine(page);
    assert.match(await revealed.textContent(), /formal shoes|corsage/);
    await next();
    await beat('run-opening', 'hinge');
    assert.deepEqual(await plot(), positions);
    await advance();
    assert.equal(await overlay.isVisible(), false);
    assert.equal(await page.locator('#game').evaluate(element => element.inert), false);
    assert.equal(await phase(page), 'map');

    await press('explore', '-1,1');
    await press('event', 'leave');
    await press('explore', '-2,2');
    await beat('camp-lantern-and-tape', 'set-it-down');
    const turnedRiley = overlay.locator('.dialogue-cast[data-side="right"] img[data-character="riley"]');
    assert.equal(await turnedRiley.evaluate(image => new DOMMatrix(getComputedStyle(image).transform).a), -1);
    assert.equal(await phase(page), 'camp');
    await action(page, 'camp', 'rest').evaluate(button => button.click());
    assert.equal((await save()).phase, 'camp');
    await advance();
    await beat('camp-lantern-and-tape', 'tripod');
    if (!mobile) {
      const snapshot = await page.evaluate(key => localStorage.getItem(key), RUN_KEY);
      await advance();
      await beat('camp-lantern-and-tape', 'rattle');
      await next();
      await revealed.waitFor();
      const hurriedReaction = overlay.locator('.is-focused[data-character="riley"][data-expression="surprised"]');
      await hurriedReaction.evaluate(image => image.decode());
      assert.deepEqual(await audio(), {attempts:0, played:0});
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RUN_KEY, snapshot]);
      await page.reload();
      await press('continue-run');
      await beat('camp-lantern-and-tape', 'tripod');
    }
    await advance();
    await beat('camp-lantern-and-tape', 'rattle');
    const reaction = overlay.locator('.is-focused[data-character="riley"][data-expression="surprised"]');
    await reaction.evaluate(image => image.decode());
    await line.filter({hasText:'Something'}).waitFor();
    await page.waitForFunction(() => window.dialogueAudio.played === 1);
    assert.equal((await audio()).attempts, 1);
    await revealed.waitFor();
    await capture('camp-rattle-' + width);

    await page.reload();
    assert.equal(await phase(page), 'main-menu');
    await press('continue-run');
    await beat('camp-lantern-and-tape', 'rattle');
    await reaction.evaluate(image => image.decode());
    assert.match(await revealed.textContent(), /rattles inside the glass/);
    assert.deepEqual(await audio(), {attempts:0, played:0});
    await next();
    await beat('camp-lantern-and-tape', 'leave-it');
    await advance();
    await beat('camp-lantern-and-tape', 'sit-here');
    await advance();
    assert.equal(await overlay.isVisible(), false);
    assert.equal(await phase(page), 'camp');
    assert.equal((await save()).runTags.includes('heard-lantern-rattle'), true);
    assert.equal(await action(page, 'camp', 'upgrade').isEnabled(), true);
    await press('camp', 'rest');

    await press('explore', '1,0');
    await beat('candlewater','heard');
    const enemies = page.locator('#room .enemies');
    const checkCombatCast = async speakers => {
      assert.equal(await overlay.locator('.dialogue-cast[data-side="right"]').count(), 0);
      assert.deepEqual((await plot()).map(([id]) => id), speakers);
      assert.equal(await enemies.isVisible(), false);
    };
    await checkCombatCast(['brock','felix']);
    await revealDialogueLine(page);
    assert.match(await revealed.textContent(),/rattle from our lantern/);
    assert.equal(await phase(page), 'battle');
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    await action(page, 'end-turn').evaluate(button => button.click());
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    await advance();
    await beat('candlewater','feet');
    await revealDialogueLine(page);
    assert.equal(await revealed.textContent(),'I see it. Stay on the stones with me.');
    await capture('candlewater-' + width);
    await next();
    assert.equal(await overlay.isVisible(), false);
    assert.equal(await phase(page), 'battle');
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    assert.equal(await enemies.isVisible(), true);
    await press('end-turn');
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 2');

    const boss = new Game(seededRandom('final-boss-portraits'), undefined, undefined, undefined, {combatDialogue});
    boss.map.turn = 47;
    boss.encounterStreams[2].boss.bag = ['moon-three-bars-across-the-sea'];
    const snapshot = encodeRun(boss);
    assert.ok(boss.startBoss());
    const first = currentDialogue(boss);
    assert.ok(dialogueAction(boss, 'dialogue-advance'));
    const second = currentDialogue(boss);
    assert.notEqual(first.speaker, second.speaker);
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RUN_KEY, snapshot]);
    await page.reload();
    await press('continue-run');
    await press('boss');
    await beat(first.scene, first.beat);
    await revealDialogueLine(page);
    assert.equal(await revealed.textContent(), first.text);
    await checkCombatCast(first.cast.left);
    const panelBounds = await overlay.locator('.dialogue-panel').boundingBox();
    assert.ok(panelBounds.y > 0 && panelBounds.y + panelBounds.height <= height);
    await page.waitForFunction(() => [...document.querySelectorAll('#dialogue img')].every(img => img.complete && img.naturalWidth));
    await capture('boss-' + width);
    await page.reload();
    await press('continue-run');
    await beat(first.scene, first.beat);
    assert.equal(await revealed.textContent(), first.text);
    await checkCombatCast(first.cast.left);
    await next();
    await beat(second.scene, second.beat);
    await revealDialogueLine(page);
    assert.equal(await revealed.textContent(), second.text);
    await next();
    assert.equal(await overlay.isVisible(), false);
    assert.equal(await enemies.isVisible(), true);
    assert.equal(await page.locator('.turn-label').innerText(), 'Turn 1');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function longLine() {
  const scene = await readScene(new URL('./fixtures/dialogue-choice.yml', import.meta.url));
  const text = 'A light with a pull chain. I was going to log what came to ours at the same hour. ' +
    'I think I’d recognize that dirty little sound the chain makes before I recognized the hill.';
  scene.beats[0].segments = [{text}];
  const {browser, server, base} = await openHarness({dialogueScenes:[scene], combatDialogue:{}});
  try {
    const {page, overlay, line, beat, capture} = await campaign(browser, base, 320, 568, 'long-line');
    await beat('lantern-choice', 'question');
    await page.touchscreen.tap(15, 30);
    assert.equal(await line.textContent(), text);
    await page.evaluate(() => document.fonts.ready);
    for (const [width,height] of [[320,568],[568,320],[1280,720]]) {
      await page.setViewportSize({width, height});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const box = await overlay.locator('.dialogue-panel').boundingBox();
      const actor = await overlay.locator('.is-speaker').boundingBox();
      assert.ok(box.y > actor.y + actor.height * .35 && actor.y >= 0);
      assert.ok(box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width);
      assert.ok(await line.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth &&
        getComputedStyle(el).userSelect === 'none' && getComputedStyle(el).color === 'rgb(0, 0, 0)'));
      await capture('long-' + width);
    }
    await page.mouse.click(50, 35);
    await beat('lantern-choice', 'decide');
    await page.mouse.click(50, 35);
    await beat('lantern-choice', 'decide');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

async function choices() {
  const scene = await readScene(new URL('./fixtures/dialogue-choice.yml', import.meta.url));
  const {browser,server,base} = await openHarness({dialogueScenes:[scene], combatDialogue:{}});
  try {
    for (const [option, outcome, tag] of [['take','carry','took-lantern'], ['leave','empty-handed','left-lantern']]) {
      const {page,press,overlay,beat,save,capture,errors} = await campaign(browser, base, 390, 844, 'choice-test');
      try {
        await beat('lantern-choice', 'question');
        const sizes = () => overlay.locator('.dialogue-portrait').evaluateAll(images =>
          images.map(image => [image.offsetWidth, image.offsetHeight]));
        const castSize = await sizes();
        await revealDialogueLine(page);
        await press('dialogue-advance');
        await beat('lantern-choice', 'decide');
        assert.deepEqual(await sizes(), castSize);
        assert.equal(await action(page, 'dialogue-skip').count(), 0);
        assert.deepEqual(await overlay.getByRole('group', {name:'Choose a response'}).getByRole('button').allTextContents(),
          ['Take it.', 'Leave it here.']);
        await capture('choice-' + option);
        await page.reload();
        await press('continue-run');
        await beat('lantern-choice', 'decide');
        assert.equal(await overlay.getByRole('group', {name:'Choose a response'}).getByRole('button').count(), 2);
        await press('dialogue-choose', option);
        await beat('lantern-choice', outcome);
        assert.deepEqual(await sizes(), castSize);
        assert.ok((await save()).runTags.includes(tag));
        await revealDialogueLine(page);
        await press('dialogue-advance');
        assert.equal(await overlay.isVisible(), false);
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
    await duo(browser, live ?? base, width, height);
    await shipped(browser, live ?? base, width, height);
    console.log('Dialogue passed at ' + width + ' × ' + height + (live ? ' on GitHub Pages.' : ' in local Chromium.'));
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
if (!live) {
  await longLine();
  await choices();
  console.log('Both fixture choices passed after browser reload.');
}
