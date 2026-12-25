// Fixed interaction contracts only. This is not balance evidence.
import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { routeLobby as lobby } from './challenge-fixture.mjs';
import { names } from '../challenge/dice.mjs';
const { browser, server, base: local } = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const errors = [];
async function assertPanels(page) {
  const panels = page.locator('#encounter .choices:not(.deck) > *');
  assert.ok(await panels.count());
  assert.ok(
    await panels.evaluateAll((els) =>
      els.every((el, i) => {
        const frame = el.querySelector(':scope > canvas.dialogue-frame');
        const style = getComputedStyle(el);
        if (
          !frame ||
          !el.classList.contains('painted') ||
          style.getPropertyValue('--cut') !== style.getPropertyValue('--panel-cut')
        )
          return false;
        const ctx = frame.getContext('2d');
        const pixel = (u, v) => ctx.getImageData(frame.width * u, frame.height * v, 1, 1).data[3];
        return (
          frame.width >= el.offsetWidth * 2 &&
          frame.height >= el.offsetHeight * 2 &&
          pixel(0.5, 0.5) === 255 &&
          pixel(0, 0) === 0 &&
          pixel(0.91, 0.45) === 255 &&
          els.slice(0, i).every((other) => {
            const a = el.getBoundingClientRect(),
              b = other.getBoundingClientRect();
            return a.top >= b.bottom - 1 || a.left >= b.right - 1 || a.right <= b.left + 1;
          })
        );
      }),
    ),
  );
}
const storage = 'hell-prom.experiments.challenge.v1';
try {
  await levelChecks();
  await tuningChecks();
  await glowChecks();
  await motionChecks();
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 900,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => errors.push(e.message));
    const sprites = new Set();
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.url());
      if (r.ok() && r.url().endsWith('.webp')) sprites.add(r.url());
    });
    page.on('dialog', (d) => d.accept());
    const capture = async (name) => {
      if (!process.env.EXPERIMENTS_EVIDENCE) return;
      await page.mouse.move(2, 2);
      await page.waitForTimeout(400);
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + width + '-' + name + '.png' });
    };
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
    const click = async (op, value = '') => {
      const b = page.locator('[data-op="' + op + '"][data-value="' + value + '"]:visible').last();
      await activate(page, b);
    };
    const finish = async () => {
      const run = await saved();
      await finishFixture(page, run);
      if (run.pending.kind !== 'boss') await click('skip');
    };
    const choose = async () => {
      await click('depart');
      assert.equal(await page.locator('.roster .anchor').count(), 10);
      assert.equal(await page.locator('.roster img').count(), 10);
      assert.equal(await page.locator('.selection h2').innerText(), 'Choose your party');
      assert.ok(
        await page
          .locator('.roster button')
          .evaluateAll((els) =>
            els.every((el, i) => !el.disabled && (el.offsetTop === els[0].offsetTop) === i < 5),
          ),
      );
      await click('select', 'Hunter');
      await click('select', 'Hunter');
      const start = page.locator('[data-op=start]');
      assert.ok(await start.isDisabled());
      const startStyle = () =>
        start.evaluate((b) => [
          getComputedStyle(b).getPropertyValue('--rim').trim(),
          getComputedStyle(b, '::before').maskImage !== 'none',
        ]);
      assert.deepEqual(await startStyle(), ['#68616b', true]);
      if (!(await saved()).utility.length) assert.equal(await page.locator('footer .piece').count(), 0);
      const mesh = await page.locator('[data-die=character-Hunter]').getAttribute('data-mesh');
      for (const name of ['Talia', 'Hunter', 'Stasi']) await click('select', name);
      assert.deepEqual(await startStyle(), ['#ff4d66', false]);
      if ((await saved()).utility.length) await capture('roster');
      await click('start');
      assert.equal((await saved()).luck, 3);
      assert.equal(await page.locator('output').textContent(), '');
      assert.equal(await page.locator('.stats .hud-icon').count(), 3);
      assert.equal(await page.locator('footer [data-die=character-Hunter]').getAttribute('data-mesh'), mesh);
      assert.equal(await page.locator('footer .character').count(), 3);
    };
    await page.goto(base + 'experiments.html');
    await activate(page, page.getByRole('button', { name: 'Play Challenge Dice', exact: true }));
    await page.waitForURL('**/isometric-challenge.html');
    await page.locator('#markers .vendor').waitFor();
    await page.evaluate(() =>
      localStorage.setItem('hell-prom.experiments.riso-1.expedition.v2', 'unrelated'),
    );
    await page.waitForFunction(
      () =>
        document
          .querySelector('#dice-layer')
          .getContext('webgl2')
          .getParameter(WebGL2RenderingContext.COLOR_CLEAR_VALUE)[3] === 0,
    );
    if (process.env.EXPERIMENTS_EVIDENCE) await page.waitForTimeout(800);
    await capture('lobby');
    // Fund the legacy shop route and select its original two-event mystery pool.
    await page.evaluate(
      ([k, r]) => localStorage.setItem(k, JSON.stringify(r)),
      [
        storage,
        {
          ...lobby({
            unlocks: [],
            gymWeight: 0,
            danceWeight: 0,
            bloodWeight: 0,
            detentionWeight: 0,
            darkroomWeight: 0,
          }),
          fractals: 155,
          cinder: 6,
          lifetimeEssence: 1,
        },
      ],
    );
    await page.reload();
    assert.equal(await page.locator('[data-op=talk]').count(), 3);
    await click('unlocks');
    assert.equal(await page.locator('[data-value=shop-stock]').count(), 0);
    for (const id of [
      ...names.filter((n) => !['Stasi', 'Hunter', 'Mirlande'].includes(n)).map((n) => 'join-' + n),
      'shop',
      'shop-stock',
      'shop-cleanse',
      'capacity-2',
      'capacity-3',
      'sanity-3',
      'sanity-4',
    ])
      await click('unlock', id);
    await click('close');
    for (const name of names) {
      await click('talk', name);
      assert.equal(await page.locator('.bond-path li').count(), 10);
      await click('close');
    }
    await click('vendor');
    assert.equal(await page.locator('[data-op=buy]').count(), 10);
    assert.equal(await page.locator('.price').count(), 10);
    assert.equal(await page.locator('.stock strong').count(), 0);
    await capture('vendor');
    const original = await page.locator('[data-die=stock-Fire]').getAttribute('data-mesh');
    assert.match(await page.locator('.fractals').innerText(), /2/);
    assert.equal(await page.locator('.price:has(.glyph-fractals)').filter({ hasText: '1' }).count(), 10);
    await activate(page, page.getByRole('button', { name: 'About Utility Dice' }));
    assert.equal(
      await page.locator('#utility-help p').textContent(),
      'Match a symbol and slot the die to use it. Some actions, like patching a shelter, only need you to own the symbol. Win to keep unused dice. Die or quit and you lose them.',
    );
    await capture('help');
    await activate(page, page.getByRole('button', { name: 'Got it' }));
    for (const value of ['Fire', 'Heal']) await click('buy', value);
    assert.equal((await saved()).fractals, 0);
    assert.equal(await page.locator('footer [data-die=utility-0]').getAttribute('data-mesh'), original);
    assert.equal(await page.locator('[data-op=buy]:disabled').count(), 10);
    assert.equal(await page.locator('[data-op=remove],[data-op=map],[data-op=kit]').count(), 0);
    await click('close');
    await click('talk', 'Hunter');
    assert.equal(await page.locator('footer .piece').count(), 2);
    await click('close');
    await choose();
    await click('enter', 'e');
    await capture('combat');
    assert.equal(await page.locator('.combat-hand .portrait').count(), 4);
    assert.equal(await page.locator('#encounter.fight .opponent').count(), 1);
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await page.locator('footer.parked').count(), 1);
    assert.equal(await page.locator('footer .piece').count(), 9);
    assert.equal(await page.locator('.stats > span').count(), 3);
    assert.equal(await page.locator('.resources .fractals').innerText(), '0');
    assert.doesNotMatch(await page.locator('header').innerText(), /HP|Luck|Fractals/i);
    await finish();
    await click('enter', 'n');
    await finish();
    const hurt = await saved();
    hurt.hp -= 10;
    hurt.sanity.pop();
    await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, hurt]);
    await page.reload();
    await click('enter', 'e');
    const fire = await page.locator('[data-die=utility-0]').getAttribute('data-mesh');

    await capture('check');
    await assertPanels(page);
    const dialog = page.locator('dialog');
    const world = page.locator('#encounter');
    assert.ok(await world.isVisible());
    assert.ok(!(await dialog.isVisible()));
    const fits = async () =>
      (await dialog.isVisible())
        ? dialog.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)
        : world.locator('.choices:not(.deck) > *, .choices.deck, .tabletop').evaluateAll((els) =>
            els.every((el) => {
              const b = el.getBoundingClientRect();
              return b.top >= 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
            }),
          );
    assert.ok(await fits());
    assert.equal(await world.locator('.reroll span').innerText(), '(-1 Luck)');
    assert.doesNotMatch(
      await world.innerText(),
      /placeholder|card preview|utility dice|luck remaining|walk away/i,
    );
    assert.equal(await page.locator('footer .piece').count(), 4);
    assert.equal(await page.locator('footer.parked').count(), 1);
    // Purify wounds is now available even without an affliction. Free its Heal die first.
    assert.deepEqual((await saved()).pending.slots, { '1/0': 'utility-0', '2/0': 'character-Talia' });
    await activate(page, page.locator('[data-socket="2/0"]'));
    const source = page.locator('.tray [data-roll=utility-0]'),
      target = page.locator('[data-socket="1/0"]');
    assert.equal(await target.locator('.anchor').getAttribute('data-mesh'), fire);
    await activate(page, target);
    assert.deepEqual((await saved()).pending.slots, {});
    assert.equal(await page.locator('.tray .rolled').count(), 4);
    assert.equal(await source.locator('.anchor').getAttribute('data-mesh'), fire);
    assert.equal(await page.locator('[data-op=leave]').count(), 0);
    assert.equal(await page.locator('[data-op=accept]:enabled').count(), 1);
    await source.hover();
    assert.equal(await source.evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
    await activate(page, source);
    assert.equal(await source.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    await capture('active');
    await activate(page, source);
    // Drag onto the wrong socket, then a matching one. Tap works too.
    if (width === 1280) {
      await source.dragTo(page.locator('[data-socket="2/0"]'));
      assert.deepEqual((await saved()).pending.slots, {});
      await source.dragTo(target);
      await target.dragTo(page.locator('[data-socket="0/0"]'));
      assert.deepEqual((await saved()).pending.slots, { '1/0': 'utility-0' });
      assert.doesNotMatch(await world.innerText(), /Spends Utility Die/i);
      await target.press('Enter');
      await source.press('Enter');
      await target.press('Enter');
    } else {
      await activate(page, source);
      await activate(page, target);
    }
    assert.equal(await target.locator('.anchor').getAttribute('data-mesh'), fire);
    await capture('placed');
    assert.equal(await page.locator('[data-op=accept]:enabled').count(), 2);
    const rolled = await saved();
    await page.reload();
    await target.locator('.anchor').waitFor();
    assert.deepEqual(await saved(), rolled);
    await click('reroll');
    assert.equal((await saved()).luck, 2);
    assert.deepEqual((await saved()).pending.dice[2], rolled.pending.dice[2]);
    await activate(page, target);
    assert.ok(!(await saved()).pending.slots['1/0']);
    await click('accept', 3);
    await capture('sanity');
    await assertPanels(page);
    await page.locator('#encounter .finish.match').click();
    await click('continue');
    await click('enter', 'n');

    await click('accept', 3);
    await page.locator('#encounter .finish.match').click();
    await click('continue');
    const hallucination = page.locator('[data-op=hallucination][data-value=""]');
    assert.match(await hallucination.getAttribute('aria-label'), /^Crate in room /);
    await hallucination.hover();
    assert.equal(await hallucination.evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
    await click('enter', 'e');
    assert.equal((await saved()).pending, null);
    assert.equal(await dialog.isVisible(), false);
    const bed = page.locator('[data-op=rest]');
    await bed.hover();
    assert.equal(await bed.evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
    const injured = await saved();
    injured.hp -= 5;
    await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, injured]);
    await page.reload();
    await bed.waitFor();
    await capture('bed');
    if (width === 1280) {
      const { x, y, width: w, height: h } = await bed.boundingBox();
      await page.mouse.click(x + w / 2 - 40, y + h / 2 - 12);
    } else await click('rest');
    await capture('rest');
    await assertPanels(page);
    assert.equal(await world.locator('img,small,.deck-card').count(), 0);
    assert.equal(await world.locator('button').count(), 3);
    await click('leave');
    assert.equal((await saved()).rooms[5].rest, true);
    await click('rest');
    await click('restore', 'hp');
    assert.equal((await saved()).hp, 48);
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await bed.count(), 0);
    // Zoom out and walk to a crate across a previously opened door.
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 1200);
    await capture('floor');
    const before = await saved();
    await click('hallucination', 4);
    await capture('hallucination');
    const collected = await saved();
    assert.equal(collected.current, 4);
    assert.equal(collected.pending, null);
    assert.equal(collected.rolls, before.rolls);
    assert.equal(collected.luck, before.luck);
    assert.deepEqual(collected.utility, before.utility);
    assert.ok(collected.fractals - before.fractals >= 1 && collected.fractals - before.fractals <= 3);
    assert.equal(await world.isVisible(), false);
    assert.equal(await dialog.isVisible(), false);
    assert.ok(!collected.rooms[4].hallucination);
    await click('enter', 'w');
    await capture('forge');
    await assertPanels(page);
    assert.ok(await fits());
    assert.equal(await world.locator('.story,[data-op=leave],[data-op=smith]').count(), 0);
    assert.equal(await world.locator('.finish').count(), 4);
    assert.equal(await world.locator('[data-need=Fire]').count(), 1);
    assert.doesNotMatch(await world.innerText(), /Salvage a card|Reforge by hand/);
    assert.ok(await world.getByText('Fish something shiny out').isVisible());
    assert.ok(await world.getByText('Reach into the flames').isVisible());
    assert.equal(await world.locator('.socket').count(), 3);
    await click('accept', 3);
    assert.equal((await saved()).silver, collected.silver + 15);
    assert.equal((await saved()).hp, collected.hp - 8);
    await click('enter', '5/e');
    await finish();
    await click('enter', 'e');
    const shop = await saved();
    assert.equal(shop.silver, 15);
    assert.ok(await dialog.isHidden());
    assert.equal(await world.locator('.wares .witch.painted').count(), 6);
    assert.equal(await world.locator('.wares :is(h2,h3,p)').count(), 0);
    assert.equal(await world.locator('.stock .piece:enabled').count(), 3);
    shop.silver = 44;
    shop.deck[2].obstruction = 'curse';
    await page.evaluate(([key, r]) => localStorage.setItem(key, JSON.stringify(r)), [storage, shop]);
    await page.reload();
    await world.locator('.offers').waitFor();
    assert.equal(await page.locator('.stats .silver').innerText(), String(shop.silver));
    assert.equal(await world.locator('.stock .price').count(), 3);
    assert.equal(await world.locator('.offers [data-op=buyCard]').count(), 4);
    assert.equal(await world.locator('.stock strong').count(), 0);
    assert.doesNotMatch(await world.innerText(), /gold|suppl(y|ies)/i);
    await capture('shop');
    assert.ok(
      await world.locator('.wares button,.wares .portrait').evaluateAll((els) =>
        els.every((el) => {
          const b = el.getBoundingClientRect();
          return b.top >= 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
        }),
      ),
    );
    await click('buy', 'Hammer');
    assert.equal((await saved()).silver, shop.silver - 15);
    assert.equal(await world.locator('.stock [data-op=buy]:disabled').count(), 3);
    await click('cleanse');
    assert.equal((await saved()).silver, shop.silver - 30);
    assert.ok(await world.locator('[data-op=cleanse]').isDisabled());
    await click('continue');
    await click('enter', '6/n');
    assert.equal(await dialog.isVisible(), false);
    await capture('chest');
    await click('treasure');
    await capture('treasure');
    assert.equal(await world.locator('.portrait').count(), 3);
    assert.equal(await world.locator('.deck-card,img,small').count(), 0);
    assert.equal(await world.locator('[data-op=card]').count(), 3);
    await click('leave');
    await click('treasure');
    await click('card', (await saved()).pending.cards[1]);
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await page.locator('[data-op=treasure]').count(), 0);
    await capture('portal');
    await click('menu');
    const originalSeed = (await saved()).settings.seed;
    assert.deepEqual(await dialog.locator('nav button').allTextContents(), [
      'Restart same seed',
      'New seed',
      'Card gallery',
      'Test Chamber',
      'Test a copy',
      'Tune experiment',
      'Experiments',
      'Main Menu',
      'Reset all progress',
    ]);
    assert.equal(await dialog.locator('p, a').count(), 0);
    const balance = (await saved()).fractals;
    await click('reset');
    assert.equal((await saved()).status, 'lobby');
    assert.equal((await saved()).settings.seed, originalSeed);
    assert.equal((await saved()).fractals, balance);
    await click('vendor');
    await click('buy', 'Fire');
    await click('close');
    const kit = await saved();
    await click('simulator');
    assert.deepEqual(
      await dialog.locator('[data-op=simulate]').evaluateAll((els) => els.map((b) => b.dataset.value)),
      ['win', 'death-3', 'death-2', 'death-1'],
    );
    await capture('simulator');
    await click('close');
    assert.deepEqual(await saved(), kit);
    await click('simulator');
    await click('simulate', 'win');
    const simulated = await saved();
    assert.equal(simulated.status, 'lobby');
    assert.ok(simulated.fractals > kit.fractals);
    assert.equal(await page.locator('footer .piece').count(), 0);
    assert.equal(
      (await page.locator('output').innerText()).trim().replace(/\s+/g, ' '),
      '+' +
        (simulated.fractals - kit.fractals) +
        (simulated.cinder > kit.cinder ? ' +' + (simulated.cinder - kit.cinder) : '') +
        ' +1 +3',
    );
    await page.reload();
    await page.locator('#markers .simulator').waitFor();
    assert.equal(await page.locator('.fractals').innerText(), String(simulated.fractals));
    assert.deepEqual((await saved()).utility, []);
    await click('menu');
    await click('settings');
    const fill = (name, v) => page.locator('[name="' + name + '"]').fill(String(v));
    assert.equal(await dialog.locator('[name=hallucinations]').inputValue(), '10');
    assert.equal(await dialog.locator('[name=silverPiles]').inputValue(), '');
    await fill('rooms', 4);
    await page.locator('[type=submit]').click();
    assert.match(await page.locator('.error').innerText(), /Too many/);
    for (const k of ['combat', 'shop', 'treasure', 'mystery', 'rest']) await fill(k, 0);
    await fill('silverPiles', 2);
    await fill('hallucinations', 3);
    await fill('threshold', 4);
    await fill('sanity', 4);
    await fill('seed', 'short');
    await page.locator('[type=submit]').click();
    await choose();
    assert.equal((await saved()).rooms.filter((r) => r.silverPile).length, 2);
    assert.equal((await saved()).rooms.filter((r) => r.hallucination).length, 3);
    assert.equal(await page.locator('footer .sanity').count(), 4);
    assert.ok(
      await page.locator('footer .piece').evaluateAll((els) =>
        els.every((el) => {
          const box = el.getBoundingClientRect();
          return box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
        }),
      ),
    );
    for (const route of ['eennn', 'nnwwn', 'nwwnn']) {
      for (const dir of route) await click('enter', dir);
      assert.equal((await saved()).pending.kind, 'boss');
      if (route === 'eennn') await capture('boss');
      await finish();
    }
    for (const id of ['mannequin', 'blinkfang', 'bell-ringer'])
      assert.ok(sprites.has(base + 'assets/challenge/' + id + '.webp'), id);
    assert.equal((await saved()).status, 'won');
    assert.equal(await page.locator('dialog h2').innerText(), 'Run complete');
    await click('lobby');
    await page.reload();
    await page.locator('#markers .vendor').waitFor();
    assert.equal((await saved()).settings.seed, 'short');
    assert.equal(
      await page.evaluate(() => localStorage.getItem('hell-prom.experiments.riso-1.expedition.v2')),
      'unrelated',
    );
    await page.close();
    console.log('Challenge Dice passed at ' + width + ' × ' + height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}

async function finishFixture(page, run) {
  // One-HP fixture, independent of the opening hand or boss move.
  const b = run.pending.combat.battle;
  // This exploration fixture always resumes at the final enemy.
  for (const e of b.enemies) e.hp = e.id === 0 ? 1 : 0;
  b.target = 0;
  b.hand[0] = { ...run.deck[1], id: 100, statuses: [], sockets: [[]], progress: [0] };
  await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, run]);
  await page.reload();
  await activate(page, page.locator('.pip').first());
  await activate(page, page.locator('.socket-hit').first());
}

// Check both halves of a level swap, including the direct handoff from
// a boss fight. Record the completed phases so slow frames cannot skip a check.
async function levelChecks() {
  const { step } = await import('../challenge/run.mjs');
  const page = await browser.newPage({
    viewport: { width: 960, height: 640 },
    reducedMotion: 'no-preference',
  });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('dialog', (d) => d.accept());
  const click = (op, value = '') =>
    page.locator('[data-op="' + op + '"][data-value="' + value + '"]').click();
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
  const phases = () => page.evaluate(() => window.transitions.splice(0));
  const ready = (selector) =>
    page
      .locator('#markers:not([inert]) ' + selector)
      .first()
      .waitFor();
  const setup = lobby({
    party: ['Talia', 'Hunter', 'Stasi'],
    seed: 'short',
    rooms: 4,
    threshold: 4,
    combat: 0,
    shop: 0,
    mystery: 0,
    treasure: 0,
    rest: 0,
  });
  await page.addInitScript(
    ([key, initial]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(initial));
      window.transitions = [];
      new MutationObserver((changes) => {
        for (const change of changes) if (change.oldValue) window.transitions.push(change.oldValue);
      }).observe(document, {
        attributes: true,
        subtree: true,
        attributeOldValue: true,
        attributeFilter: ['data-framing'],
      });
    },
    [storage, setup],
  );
  await page.goto(base + 'isometric-challenge.html');
  await ready('.vendor');
  assert.deepEqual(await phases(), ['level-in']);
  await click('depart');
  await click('start');
  await ready('.exit');
  assert.deepEqual(await phases(), ['level-out', 'level-in']);
  for (const [current, mode] of [
    [1, 'Doorway'],
    [2, 'Room center'],
  ]) {
    await page.keyboard.press('t');
    await page.locator('#t-roomReveal').selectOption(mode);
    await page.keyboard.press('t');
    await click('enter', 'e');
    await page.waitForFunction(
      ([k, id]) => JSON.parse(localStorage.getItem(k)).current === id,
      [storage, current],
    );
    await ready('.exit');
    assert.deepEqual(await phases(), []);
  }
  // Stop the walk after its threshold save so the final save cannot overwrite the combat fixture.
  await click('menu');
  let run = await saved();
  for (const dir of 'nnn') run = step(run, { type: 'enter', value: dir });
  await finishFixture(page, run);
  await ready('.exit');
  assert.equal((await saved()).act, 1);
  assert.deepEqual(await phases(), ['defeat', 'level-out', 'level-in']);
  await page.keyboard.press('Escape');
  await click('new');
  await ready('.vendor');
  assert.notEqual((await saved()).settings.seed, run.settings.seed);
  assert.deepEqual(await phases(), ['level-out', 'level-in']);
  await page.close();
  console.log('Lobby, new rooms, direct boss-to-act handoff and return to lobby passed');
}

// Exercise a moving lens, a purchase interrupted by closing the vendor,
// and a ground pick two rooms away with the normal animation clock.
async function motionChecks() {
  const page = await browser.newPage({
    viewport: { width: 960, height: 640 },
    reducedMotion: 'no-preference',
    hasTouch: true,
  });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const click = (op, value = '') =>
    page.locator('[data-op="' + op + '"][data-value="' + value + '"]').click();
  await page.goto(base + 'isometric-challenge.html');
  const vendor = page.locator('.vendor');
  await vendor.waitFor();
  // Measure actual alpha coverage in the texture supplied to the shader.
  const tiles = await page.evaluate(async () => {
    const { atlas } = await import('./challenge/atlas.mjs');
    const texture = await atlas();
    const ctx = texture.image.getContext('2d');
    const ink = Array.from({ length: 30 }, (_, index) => {
      const pixels = ctx.getImageData((index % 8) * 128, Math.floor(index / 8) * 128, 128, 128).data;
      let area = 0;
      for (let i = 3; i < pixels.length; i += 4) area += pixels[i] / 255;
      return area;
    });
    texture.dispose();
    return ink;
  });
  assert.deepEqual(tiles.slice(0, 2), [0, 0]);
  for (let value = 1; value <= 6; value++) assert.ok(Math.abs(tiles[value + 1] / value - tiles[2]) < 1);
  assert.ok(tiles.slice(8).every((area) => area > 500));
  const x = () => vendor.evaluate((el) => parseFloat(el.style.left));
  await page.waitForFunction(() => document.querySelector('.vendor')?.style.left);
  const start = await x();
  await page.mouse.move(620, 390);
  await page.evaluate(() => {
    window.samples = [];
    new MutationObserver(() => window.samples.push(document.querySelector('.vendor').style.left)).observe(
      document.querySelector('.vendor'),
      { attributes: true },
    );
  });
  // Tiny and large deltas each move one stop. Bursts in either direction
  // early in the ease must not redirect the lens or queue another step.
  const scroll = async (...deltas) => {
    await page.locator('main > canvas').evaluate((canvas, values) => {
      for (const deltaY of values)
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
    }, deltas);
    await page.waitForTimeout(1000);
    return x();
  };
  const near = await scroll(-1, 100, 100);
  assert.ok(near < start);
  assert.equal(await scroll(-1600), near);
  assert.equal(await scroll(1600, 1600, -100), start);
  await page.mouse.wheel(0, 1);
  await page.waitForTimeout(1200);
  const far = await x();
  assert.ok(far > start);
  assert.ok(await page.evaluate(() => new Set(window.samples).size > 2));
  assert.equal(await scroll(800), far);
  // Chain far -> default -> near while the vendor is still moving toward its default position.
  await page.mouse.wheel(0, -1);
  await page.waitForFunction(
    ([far, start]) => {
      const remaining = (parseFloat(document.querySelector('.vendor').style.left) - start) / (far - start);
      if (remaining <= 0 || remaining > 0.02) return false;
      document
        .querySelector('main > canvas')
        .dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true }));
      return true;
    },
    [far, start],
  );
  await page.waitForFunction(
    (near) => parseFloat(document.querySelector('.vendor').style.left) === near,
    near,
  );
  assert.equal(await scroll(1600, 1600), start);
  assert.equal(await scroll(1600), far);
  await click('vendor');
  const hammer = page.locator('[data-die=stock-Hammer]');
  const mesh = await hammer.getAttribute('data-mesh');
  await page.locator('[data-value=Hammer]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  const held = page.locator('footer [data-die=utility-0]');
  assert.equal(await held.getAttribute('data-mesh'), mesh);
  assert.equal(await x(), far);
  await page.setViewportSize({ width: 900, height: 600 });
  await held.hover();
  assert.equal(await held.getAttribute('data-mesh'), mesh);
  await page.setViewportSize({ width: 960, height: 640 });
  await page.mouse.move(800, 450);
  await page.mouse.down();
  await page.mouse.move(830, 465, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.ok((await x()) > far + 20);
  const { step } = await import('../challenge/run.mjs');
  const fixture = step(
    lobby({
      party: ['Stasi', 'Hunter', 'Ryan'],
      seed: 'short',
      rooms: 4,
      threshold: 6,
      combat: 0,
      shop: 0,
      mystery: 0,
      treasure: 0,
      rest: 0,
      sanity: 1,
    }),
    { type: 'start' },
  );
  fixture.visited = [0, 1, 2, 3, 4];
  fixture.metrics.rooms = 4;
  await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, fixture]);
  await page.reload();
  await page.locator('.boss').waitFor();
  await page.mouse.move(512, 330);
  await page.mouse.wheel(0, 1400);
  await page.waitForTimeout(1150);
  // Project the center of room 2 from the entrance with the same far lens.
  const [px, py] = await page.evaluate(async () => {
    const T = await import('./isometric/three.mjs');
    const { framing } = await import('./isometric/camera.mjs');
    const { pitch, dist, height } = framing(-1, innerWidth / innerHeight, 1);
    const angle = (pitch * Math.PI) / 180,
      axis = dist * Math.cos(angle) * Math.SQRT1_2;
    const camera = new T.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 600);
    camera.position.set(4 + axis, height + dist * Math.sin(angle), 4 + axis);
    camera.lookAt(4, height, 4);
    camera.updateMatrixWorld();
    const p = new T.Vector3(20, 0, 4).project(camera);
    return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
  });
  await page.mouse.click(px, py);
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
  assert.equal((await saved()).current, 0);
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).current === 2, storage);
  assert.deepEqual((await saved()).visited, fixture.visited);
  await click('enter', '4/n');
  await page.locator('#encounter [data-op=roll]').waitFor();
  assert.equal(await page.locator('#encounter .finish:disabled').count(), 2);
  assert.equal(await page.locator('#encounter .unrolled').count(), 1);
  async function destruction(name) {
    await page.locator('[data-destroying=shake]').waitFor();
    const burst = page.waitForFunction(
      () => document.querySelector('#encounter')?.dataset.destroying === 'dust',
    );
    if (process.env.EXPERIMENTS_EVIDENCE) {
      await page.waitForTimeout(290);
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + name + '-shake.png' });
    }
    await burst;
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + name + '-dust.png' });
    await page.locator('[data-destroying]').waitFor({ state: 'detached' });
  }
  await click('roll');
  await click('accept', 1);
  await destruction('sanity');
  assert.equal((await saved()).status, 'sanity');
  assert.equal(await page.locator('footer .piece').count(), 0);

  const loot = step(lobby({ party: ['Stasi', 'Hunter', 'Ryan'], loadout: ['Hammer'], seed: 'first-bell' }), {
    type: 'start',
  });
  loot.rooms[0].hallucination = true;
  loot.rooms[0].silverPile = true;
  loot.rooms[0].rest = true;
  loot.rooms[0].treasure = true;
  loot.resources = { Greenery: 2, Indulgence: 1 };
  await page.evaluate(([key, r]) => localStorage.setItem(key, JSON.stringify(r)), [storage, loot]);
  await page.reload();
  await page.locator('[data-op=hallucination]').waitFor();
  if (process.env.EXPERIMENTS_EVIDENCE) {
    await page.waitForTimeout(450);
    await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/all-features.png' });
  }
  await page.evaluate(() => {
    window.pickupTransitions = [];
    const world = document.querySelector('#encounter');
    new MutationObserver((records) => {
      for (const record of records) {
        // Normal HUD refreshes reapply hidden even when it never changed.
        if (record.attributeName === 'hidden' && record.oldValue != null && world.hidden) continue;
        window.pickupTransitions.push(record.attributeName);
      }
    }).observe(world, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['data-framing', 'data-rolling', 'hidden'],
    });
  });
  for (const [source, currency, low, high] of [
    ['hallucination', 'fractals', 1, 3],
    ['silverPile', 'silver', 12, 18],
  ]) {
    const before = await saved();
    await click(source);
    await page.locator('[data-op=' + source + ']').waitFor({ state: 'detached' });
    const after = await saved();
    const delta = after[currency] - before[currency];
    assert.ok(delta >= low && delta <= high);
    assert.equal(after.pending, null);
    assert.equal(after.rolls, before.rolls);
    assert.equal(after.luck, before.luck);
    assert.deepEqual(after.utility, before.utility);
    assert.equal(await page.locator('footer:not(.parked) [data-die=utility-0]').count(), 1);
    assert.equal(await page.locator('output').innerText(), '');
    const gain = page.locator('.pickup-gain').filter({ has: page.locator('.glyph-' + currency) });
    await gain.waitFor();
    assert.equal((await gain.innerText()).trim(), '+' + delta);
    const startY = (await gain.boundingBox()).y;
    await page.waitForFunction((c) => {
      const n = document.querySelector('.pickup-gain .glyph-' + c);
      return n && n.getBoundingClientRect().y < window.innerHeight * 0.8;
    }, currency);
    await page.waitForTimeout(90);
    assert.ok((await gain.boundingBox()).y < startY);
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/gain-' + source + '.png' });
    assert.equal(await page.locator('#hud .' + currency).innerText(), String(after[currency]));
  }
  assert.deepEqual(await page.evaluate(() => window.pickupTransitions), []);
  assert.equal(await page.locator('[data-op=rest]').count(), 1);
  const paid = await saved();
  await page.reload();
  await page.locator('.stats .silver').waitFor();
  assert.deepEqual(await saved(), paid);
  assert.equal(await page.locator('[data-op=hallucination],[data-op=silverPile]').count(), 0);
  for (const [width, height] of [
    [960, 640],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(450);
    assert.ok(await page.locator('header').evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (process.env.EXPERIMENTS_EVIDENCE)
      await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + width + '-loot.png' });
  }
  await page.setViewportSize({ width: 960, height: 640 });
  loot.silver = 150;
  loot.rooms[1].kind = 'shop';
  const shop = step(loot, { type: 'enter', value: 'e' });
  await page.evaluate(([key, r]) => localStorage.setItem(key, JSON.stringify(r)), [storage, loot]);
  await page.reload();
  await click('enter', 'e');
  await page.locator('#encounter.shop[data-framing=enter]').waitFor();
  assert.ok(await page.locator('.wares').isHidden());
  await page.locator('#encounter.shop:not([data-framing])').waitFor();
  const buyCard = page.locator('[data-op=buyCard]').first();
  await buyCard.click();
  const spent = await saved();
  assert.equal(spent.silver, 150 - shop.pending.offers[0].cost);
  assert.equal(spent.deck.length, 10);
  await page.reload();
  await buyCard.waitFor();
  assert.ok(await buyCard.isDisabled());
  assert.deepEqual(await saved(), spent);
  const stockId = await page.locator('[data-die=stock-Heal]').getAttribute('data-mesh');
  await click('buy', 'Heal');
  assert.equal((await saved()).silver, spent.silver - 15);
  assert.equal(await page.locator('footer [data-die=utility-1]').getAttribute('data-mesh'), stockId);
  await click('continue');
  const smith = step(lobby({ party: ['Stasi', 'Hunter', 'Ryan'], loadout: ['Hammer'], seed: 'first-bell' }), {
    type: 'start',
  });
  smith.settings.autoSlot = false;
  Object.assign(smith.rooms[1], { kind: 'mystery', event: 'forge' });
  await page.evaluate(([key, r]) => localStorage.setItem(key, JSON.stringify(r)), [storage, smith]);
  await page.reload();
  // Track rendered sprites so a late spawn or a second copy during framing fails.
  await page.evaluate(async () => {
    const { Sprite } = await import('./isometric/three.mjs');
    const draw = Sprite.prototype.onBeforeRender;
    window.forgeFrames = [];
    Sprite.prototype.onBeforeRender = function (...args) {
      if (this.material.map?.image?.src?.endsWith('/challenge/forge.webp')) {
        const encounter = document.querySelector('#encounter');
        window.forgeFrames.push({ id: this.id, room: encounter.hidden, height: this.scale.y });
      }
      return draw.apply(this, args);
    };
  });
  await click('enter', 'e');
  const rolling = page.locator('#encounter[data-rolling]');
  await rolling.waitFor();
  if (process.env.EXPERIMENTS_EVIDENCE) {
    await page.waitForTimeout(270);
    await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/toss.png' });
  }
  await rolling.waitFor({ state: 'detached' });
  const forgeFrames = await page.evaluate(() => window.forgeFrames);
  assert.ok(forgeFrames[0].room && !forgeFrames.at(-1).room);
  assert.ok(forgeFrames.every(({ id, height }) => id === forgeFrames[0].id && height > 0));
  const beforeSmith = await saved();
  assert.equal(beforeSmith.pending.type, 'check');
  assert.equal((await saved()).rolls, beforeSmith.rolls);
  assert.deepEqual((await saved()).pending.dice, beforeSmith.pending.dice);
  const upgrade = page.locator('[data-op="accept"][data-value="0"]');
  assert.ok(await upgrade.isDisabled());
  const input = await page.context().newCDPSession(page);
  const center = async (locator) => {
    const { x, y, width, height } = await locator.boundingBox();
    return { x: x + width / 2, y: y + height / 2 };
  };
  const from = await center(page.locator('.tray [data-roll="utility-0"]')),
    to = await center(page.locator('[data-socket="0/0"]'));
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= 5; i++) {
    const x = from.x + ((to.x - from.x) * i) / 5,
      y = from.y + ((to.y - from.y) * i) / 5;
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  }
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const placed = (await saved()).pending;
  assert.equal(placed.slots['0/0'], 'utility-0');
  assert.ok(await upgrade.isEnabled());
  assert.ok(await page.locator('[data-op=reroll]').isEnabled());
  const rerolled = (await saved()).pending;
  assert.deepEqual(rerolled.dice[0], placed.dice[0]);
  assert.deepEqual(rerolled.slots, placed.slots);
  if (process.env.EXPERIMENTS_EVIDENCE)
    await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/hammer.png' });
  await click('accept', 0);
  const prints = page.locator('.catalogue button.portrait[data-op=card]');
  const preview = page.getByRole('checkbox', { name: 'View upgrades' });
  const copies = () => prints.evaluateAll((els) => els.map((el) => JSON.parse(el.dataset.print)));
  assert.equal(await prints.count(), 9);
  assert.equal(await preview.isChecked(), false);
  const baseCards = await copies();
  await page.setViewportSize({ width: 390, height: 844 });
  const first = await prints.first().boundingBox();
  const third = await prints.nth(2).boundingBox();
  assert.ok(third.y >= first.y + first.height);
  await page.setViewportSize({ width: 960, height: 640 });
  const choosing = await saved();
  await preview.check();
  assert.deepEqual(
    await copies(),
    baseCards.map((c) => ({ ...c, up: true })),
  );
  assert.deepEqual(await saved(), choosing);
  await preview.uncheck();
  assert.deepEqual(await copies(), baseCards);
  await click('back');
  await click('accept', 0);
  assert.deepEqual((await saved()).utility, smith.utility);
  await preview.check();
  await prints.first().tap();
  await destruction('hammer');
  await page.reload();
  await page.locator('[data-op=menu]').waitFor();
  assert.deepEqual((await saved()).utility, []);
  assert.equal((await saved()).deck[0].up, true);
  await page.close();
  console.log(
    'Animated purchase, zoom, pan, floor picking, remote gate, Sanity loss and touch smithing passed',
  );
}

async function glowChecks() {
  const { step } = await import('../challenge/run.mjs');
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  const run = step(
    lobby({
      party: ['Talia', 'Hunter', 'Stasi'],
      seed: 'first-bell',
      loadout: ['Heal', 'Fire'],
      autoSlot: false,
    }),
    { type: 'start' },
  );
  Object.assign(run.rooms[1], { kind: 'mystery', event: 'campfire' });
  run.rolls = 86; // Sneak, Hammer, Heal, Fire. Only Sneak has no matching slot.
  await page.addInitScript(([key, r]) => localStorage.setItem(key, JSON.stringify(r)), [storage, run]);
  await page.goto(base + 'isometric-challenge.html');
  await page.evaluate(async () => {
    const { Scene } = await import('./isometric/three.mjs');
    const draw = Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender = function (renderer, ...args) {
      if (renderer.domElement.id === 'dice-layer') window.diceScene = this;
      return draw.call(this, renderer, ...args);
    };
  });
  await page.locator('[data-op=enter][data-value=e]').click();
  const sneak = page.locator('.rolled[data-roll=character-Talia]');
  await sneak.waitFor();
  assert.match(await sneak.getAttribute('aria-label'), /Sneak/);
  const glows = () =>
    page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return Object.fromEntries(
        Array.from(document.querySelectorAll('#encounter [data-mesh][data-die]'), (el) => {
          const body = window.diceScene.getObjectById(Number(el.dataset.mesh));
          const halo = body.parent.children.find((mesh) => mesh !== body && mesh.material.uniforms.activeDie);
          return [el.dataset.die, halo.visible || !!body.parent.userData.active];
        }),
      );
    });
  const expected = {
    'character-Talia': false,
    'character-Hunter': true,
    'utility-0': true,
    'utility-1': true,
  };
  assert.deepEqual(await glows(), expected);
  await sneak.click();
  assert.deepEqual(await glows(), expected);
  await page.locator('.rolled[data-roll=character-Hunter]').click();
  await page.locator('[data-socket="0/0"]').click();
  assert.deepEqual(await glows(), expected);
  for (const [row, id] of [
    [1, 'utility-1'],
    [2, 'utility-0'],
  ]) {
    await page.locator('.rolled[data-roll="' + id + '"]').click();
    await page.locator('[data-socket="' + row + '/0"]').click();
  }
  assert.equal(await page.locator('#encounter [data-op=accept]:enabled').count(), 4);
  await page.locator('[data-op=accept][data-value="2"]').click();
  await page.locator('#encounter').waitFor({ state: 'hidden' });
  const done = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storage);
  assert.equal(done.pending, null);
  assert.equal(done.hp, run.settings.hp);
  assert.deepEqual(done.sanity, run.sanity);
  assert.deepEqual(done.utility, [run.utility[1]]);
  await page.close();
  console.log('Campfire only highlights usable rolled faces, including after selection and placement');
}

async function tuningChecks() {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'no-preference',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  const { step } = await import('../challenge/run.mjs');
  const fixture = step(lobby({ party: ['Stasi', 'Talia', 'Ryan'], seed: 'practice0' }), {
    type: 'start',
  });
  fixture.party = ['Holleigh', 'Wendy', 'Ryan'];
  delete fixture.deck;
  delete fixture.lastCard;
  await page.goto(base + 'isometric-challenge.html');
  await page.evaluate(
    ([k, r]) => localStorage.setItem(k, JSON.stringify(r)),
    [storage, { ...fixture, version: 9 }],
  );
  await page.reload();
  const dummy = page.locator('[data-op=dummy]');
  await page.locator('#markers .exit').first().waitFor();
  assert.equal(await dummy.count(), 0);
  const migrated = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage);
  assert.deepEqual(migrated.party, fixture.party);
  assert.equal(migrated.deck.length, 9);
  // Changing the middle stop updates the map in place and survives a reload.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const exitPosition = () =>
    page
      .locator('#markers .exit')
      .first()
      .evaluate((e) => [e.style.left, e.style.top]);
  const initialZoom = await exitPosition();
  await page.keyboard.press('t');
  const midZoom = page.locator('#t-midZoom');
  assert.equal(await midZoom.inputValue(), '62.5');
  await midZoom.fill('75');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const closer = await exitPosition();
  assert.notDeepEqual(closer, initialZoom);
  await page.reload();
  await page.locator('#markers .exit').first().waitFor();
  assert.deepEqual(await exitPosition(), closer);
  await page.keyboard.press('t');
  assert.equal(await midZoom.inputValue(), '75');
  await page.locator('#tuning .reset').click();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  assert.deepEqual(await exitPosition(), initialZoom);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const practice = lobby({ seed: 'practice1', loadout: ['Boot'] });
  await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [storage, practice]);
  await page.reload();
  await dummy.waitFor();
  assert.match(await dummy.getAttribute('aria-label'), /Test dummy/);
  assert.equal(await dummy.textContent(), '');
  assert.equal(await dummy.locator('span').count(), 0);
  const snap = async (name) => {
    if (!process.env.EXPERIMENTS_EVIDENCE) return;
    await page.mouse.move(0, 0);
    await page.waitForTimeout(480);
    await page.screenshot({ path: process.env.EXPERIMENTS_EVIDENCE + '/' + name + '.png' });
  };
  const toggle = () => page.keyboard.press('t');
  const panel = page.locator('#tuning');
  const copy = panel.locator('.primary');
  await snap('dummy-lobby');
  await toggle();
  // The same camera slider moves the lobby at its middle stop.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dummyX = () => dummy.evaluate((el) => parseFloat(el.style.left));
  const lobbyMid = await dummyX();
  await midZoom.fill('75');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  assert.ok((await dummyX()) > lobbyMid);
  await panel.locator('.reset').click();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  assert.equal(await dummyX(), lobbyMid);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await panel.locator('summary').click();
  assert.ok(await panel.locator('#t-popMs').isHidden());
  await panel.locator('summary').click();
  assert.ok(await copy.isDisabled());
  await panel.locator('#t-popMs').fill('900');
  await panel.locator('#t-sweepWidth').fill('3.5');
  assert.equal(await panel.locator('#t-brushSize').inputValue(), '5');
  assert.equal(await panel.locator('#t-staggerPercent,#t-propsPercent').count(), 0);
  await panel.locator('#t-moveEase').selectOption('Linear');
  await panel.locator('#t-moveMs').fill('640');
  await panel.locator('#t-moveMs').fill('570');
  assert.deepEqual(await panel.locator('.tune-times b').allTextContents(), [
    '126 ms',
    '846 ms',
    '1416 ms',
    '1416 ms',
  ]);
  await snap('tuning');
  await copy.click();
  await panel.getByText('Copied!', { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    'Environment Transition\nSweep duration  720 ms → 900 ms\nBrush edge width  2 → 3.5\nTravel easing  Smooth → Linear',
  );
  await toggle();
  await panel.waitFor({ state: 'detached' });
  await page.reload();
  await dummy.waitFor();
  await toggle();
  assert.equal(await panel.locator('#t-popMs').inputValue(), '900');
  assert.equal(await panel.locator('#t-sweepWidth').inputValue(), '3.5');
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await page.evaluate(() => {
    const w = document.querySelector('#encounter');
    new MutationObserver(() => {
      if (w.dataset.framing === 'enter') window.t0 = performance.now();
      if (w.hasAttribute('data-rolling')) window.delay = performance.now() - window.t0;
    }).observe(w, { attributes: true, attributeFilter: ['data-framing', 'data-rolling'] });
  });
  for (const id of [0, 1]) {
    const accessible = page.locator('#markers:not([inert]) [data-op=dummy]');
    if (id === 0) await accessible.click();
    else await accessible.press('Enter');
    const rolling = page.locator('#encounter[data-rolling]');
    await rolling.waitFor();
    if (!id) assert.ok(await page.evaluate(() => window.delay >= 1350));
    await rolling.waitFor({ state: 'detached' });
    assert.equal(await page.locator('#encounter .finish:enabled').getAttribute('data-value'), String(id));
    assert.equal(await page.locator('.tray [data-mesh]').getAttribute('data-die'), 'sanity-0');
    assert.equal(await page.locator('.socket, [data-op=reroll], [data-op=freeze]').count(), 0);
    assert.match(await page.locator('.tabletop .hint').innerText(), /Target 1/);
    await assertPanels(page);
    await snap(id === 0 ? 'dummy' : 'dummy-mobile');
    await page.locator('.finish[data-value="' + id + '"]').click();
    await accessible.waitFor();
    assert.deepEqual(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage), {
      ...practice,
      practiceRolls: id + 1,
    });
    if (!id) {
      await page.setViewportSize({ width: 390, height: 844 });
      await toggle();
      await panel.locator('.reset').click();
      assert.ok(await copy.isDisabled());
      await snap('tuning-mobile');
      assert.ok(await panel.locator('.tune-body').evaluate((el) => el.scrollWidth <= el.clientWidth));
      await toggle();
    }
  }
  await page.locator('[data-op=depart]').click();
  await page.locator('.roster').first().waitFor();
  await page.close();
  console.log('Tuning toggle, changed values, clipboard, persistence and repeat practice passed');
}
