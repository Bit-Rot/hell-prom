// Fixed presentation fixtures. Exercise the same die + socket gesture in
// all three clients and observe contact before the reward/dissolve.
import assert from 'node:assert/strict';
import { openHarness, activate } from '../tools/browser-harness.mjs';
import { lobby, step } from '../challenge/run.mjs';
import { beginFight } from '../challenge/combat.mjs';

const { browser, server, base } = await openHarness();
const root = process.env.EXPERIMENTS_EVIDENCE;
const errors = [];
try {
  for (const [mode, width, height, card, die, labels, still = false] of [
    [undefined, 1280, 800, 'hammer', 6, ['−12']],
    ['numeric-dice', 390, 844, 'uppercut', 5, ['−1', '−1', '−1']],
    ['isometric-inventory', 740, 360, 'wide-arc', 4, ['−4', '−4']],
    ['numeric-dice', 320, 568, 'strike', 5, ['Block']],
    ['isometric-inventory', 390, 844, 'strike', 5, ['−5'], true],
  ]) {
    const run = step(lobby({ mode, seed: 'duel-3', party: ['Stasi', 'Mirlande', 'Hunter'] }), {
      type: 'start',
    });
    const sweep = card === 'wide-arc';
    beginFight(run, 'combat', sweep ? ['amber-darter', 'slate-hewn'] : ['slate-hewn']);
    const battle = run.pending.combat.battle;
    battle.hand.find((c) => c.id === 1).key = card;
    battle.dice[0].value = die;
    if (sweep) for (const e of battle.enemies) e.hp = 4;
    if (labels[0] === 'Block') battle.enemies[0].block = 6;
    const key = 'hell-prom.experiments.' + (mode ?? 'challenge') + '.v1';
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 600,
      reducedMotion: still ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(18000);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    await page.addInitScript(
      ([key, run]) => {
        localStorage.setItem(key, JSON.stringify(run));
        window.trace = { tones: 0, flash: 0, numbers: [], hp: [] };
        const positions = new Set();
        const tone = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
          if (document.querySelector('#combat-impact')) trace.tones++;
          return tone.apply(this, args);
        };
        for (const method of ['drawImage', 'fillText']) {
          const draw = CanvasRenderingContext2D.prototype[method];
          CanvasRenderingContext2D.prototype[method] = function (...args) {
            if (this.canvas.id === 'combat-impact') {
              if (method === 'drawImage') trace.flash++;
              else {
                const hp = Array.from(
                  document.querySelectorAll('.opponent .health > b'),
                  (el) => el.textContent,
                ).join();
                if (trace.hp.at(-1) !== hp) {
                  trace.hp.push(hp);
                  positions.clear();
                }
                // Each label is drawn twice for its colored shadow. Count the
                // first frame's distinct targets at each change in HP.
                if (positions.size < document.querySelectorAll('.opponent').length) {
                  const x = this.getTransform().e;
                  if (!positions.has(x)) trace.numbers.push(args[0]);
                  positions.add(x);
                }
              }
            }
            return draw.apply(this, args);
          };
        }
      },
      [key, run],
    );
    await page.goto((process.env.EXPERIMENTS_URL ?? base) + (mode ?? 'isometric-challenge') + '.html');
    const get = (s) => page.locator(s);
    await get('#encounter.fight:not([data-framing])').waitFor();
    console.log('Loaded', width, mode ?? 'challenge', card);
    if (still) {
      await activate(page, get('[data-op=menu]'));
      await activate(page, get('[data-op=sound]'));
      await activate(page, get('[data-op=close]'));
    }
    await activate(page, get('[data-combat-die="10"]'));
    await activate(page, get('[data-place=":1:0"]'));
    await page.waitForFunction(() => window.trace.hp.length > 0);
    if (root) await page.screenshot({ path: root + '/' + width + '-' + card + '.jpg', quality: 90 });
    await get('#combat-impact').waitFor({ state: 'detached' });
    await get(sweep ? '#encounter.reward' : '#encounter.fight:not([inert])').waitFor();
    const trace = await page.evaluate(() => window.trace);
    console.log(trace);
    assert.equal(trace.tones > 0, !still);
    assert.equal(trace.flash > 0, !still);
    assert.deepEqual(trace.numbers, labels);
    if (sweep) assert.deepEqual(trace.hp, ['0/8 HP,0/13 HP']);
    if (card === 'uppercut') assert.deepEqual(trace.hp, ['12/13 HP', '11/13 HP', '10/13 HP']);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
