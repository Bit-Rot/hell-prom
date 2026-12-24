import { dialogueFrames } from './dialogue-frames.mjs';
import { installTuning } from './tuning.mjs?v=3';
import { createScene } from './scene.mjs?v=19';
import { inWorld } from './dice.mjs?v=16';
import { placement } from './placement.mjs';
import { diceLayer } from './dice-layer.mjs?v=2';
import { lobby, resolveCombat, step, resumeSave, saveVersion } from './run.mjs?v=16';
import { configure, defaults, rules, emptyCount } from './floor.mjs?v=15';
import * as ui from './ui.mjs?v=16';
import { autoTurn, autoBattle } from '../combat-ai.mjs';
import { targeting } from './targeting.mjs?v=2';
import { gallery, combatInput } from './card-ui.mjs';
let upgraded = false,
  resetCombat,
  animating = false;
const shortcuts = { autoTurn, autoBattle, winFight: (game) => game.winFight() };
const { btn, head, esc } = ui;
const key = 'hell-prom.experiments.challenge.v1';
const find = (s) => document.querySelector(s);
const panel = find('dialog'),
  hud = find('#hud'),
  world = find('#encounter'),
  notice = find('output');
const frameChoices = dialogueFrames(world);
let stage,
  layer,
  slots,
  state,
  page = '',
  timer;
function notify(message) {
  clearTimeout(timer);
  notice.innerHTML = ui.richText(message);
  if (message) timer = setTimeout(() => (notice.textContent = ''), 4000);
}
function save(data = state) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    notify('Storage unavailable. This session is temporary.');
  }
}
function resume() {
  try {
    const r = JSON.parse(localStorage.getItem(key));
    if (!r) return lobby();
    const migrate = r.version < saveVersion;
    const restored = resumeSave(r);
    if (migrate) save(restored);
    return restored;
  } catch {
    notify('Could not read the saved experiment. Opening a fresh lobby.');
    return lobby();
  }
}
function menu() {
  return (
    head('Experiment menu') +
    '<p>Seed ' +
    esc(state.settings.seed) +
    '</p>' +
    '<nav>' +
    btn('Resume', 'close', '', 'primary') +
    btn('Card gallery', 'gallery') +
    '<div class="labs"><a href="./challenge-art.html" target="_blank" rel="noopener">Art gallery ↗</a>' +
    '<a href="./challenge-frames.html" target="_blank" rel="noopener">Frame gallery ↗</a></div>' +
    (state.deck ? btn('Deck · ' + state.deck.length, 'deck') : '') +
    btn(
      'Auto-slot dice · ' + (state.settings.autoSlot ? 'On' : 'Off'),
      'autoSlot',
      '',
      '',
      false,
      'aria-pressed="' + state.settings.autoSlot + '"',
    ) +
    btn('Tune experiment', 'settings') +
    btn('Restart same seed', 'reset') +
    btn('New seed', 'new') +
    (state.status === 'playing' ? btn('Abandon run', 'quit', '', 'danger') : '') +
    '<a href="./experiments.html">Experiments</a><a href="./index.html">Main menu</a></nav>'
  );
}
function dialog(content, mode = '') {
  find('main').inert = !!content;
  find('#shade').hidden = !content;
  if (!content) {
    if (panel.open) panel.close();
    panel.replaceChildren();
    return;
  }
  const scroll = panel.scrollTop;
  const shelf = panel.querySelector('.catalogue')?.scrollTop;
  const keepScroll = panel.open && panel.className === mode;
  panel.className = mode;
  const focus = panel.contains(document.activeElement) ? document.activeElement.dataset : null;
  panel.innerHTML =
    (mode.startsWith('required')
      ? ''
      : '<div class="corner">' +
        (page === 'vendor'
          ? '<button class="square" popovertarget="utility-help" aria-label="About Utility Dice">?</button>'
          : '') +
        btn('×', 'close', '', 'square', false, 'aria-label="Close"') +
        '</div>') + content;
  panel.querySelector('h2').id = 'panel-title';
  if (!panel.open) panel.show();
  if (focus?.op)
    Array.from(panel.querySelectorAll('button'))
      .find((el) => el.dataset.op === focus.op && el.dataset.value === focus.value)
      ?.focus({ preventScroll: true });
  panel.scrollTop = keepScroll ? scroll : 0;
  if (keepScroll && shelf) panel.querySelector('.catalogue').scrollTop = shelf;
}
function layout() {
  document.documentElement.style.setProperty('--bottom', (find('footer')?.offsetHeight || 0) + 20 + 'px');
}
function render(purchase, toss = false, previousSlots = {}) {
  const focus = document.activeElement;
  const restore = world.contains(focus) ? [focus.dataset.op, focus.dataset.value] : null;
  const active = inWorld(state.pending);
  const check = active && state.pending.dice ? state.pending : null;
  const entering = stage.show(state, startDice);
  showPanel();
  find('main').inert = active || panel.open;
  world.hidden = !active;
  world.className = active ? state.pending.type : '';
  // Lay out the final sockets once. Newly assigned dice roll through the tray
  // on their way there, while previously placed dice stay locked on rerolls.
  const keepTable = active && !!page && world.hasChildNodes();
  if (!keepTable) world.innerHTML = world.hidden ? '' : ui.encounterPanel(state);
  if (toss && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const socket of world.querySelectorAll('.socket[data-roll]')) {
      if (!previousSlots[socket.dataset.socket]) socket.classList.add('incoming');
    }
  }
  if (!keepTable) frameChoices();
  resetCombat();
  if (restore?.[0])
    [...world.querySelectorAll('[data-op]')]
      .find((el) => el.dataset.op === restore[0] && el.dataset.value === restore[1])
      ?.focus({ preventScroll: true });
  layer.cards.sync();
  function startDice() {
    world.inert = !!page || !!world.dataset.framing;
    hud.innerHTML = ui.hud(state);
    layout();
    layer.sync(ui.definitions(state), purchase, world.hidden ? null : check, toss, previousSlots);
    slots.reset();
  }
  if (entering) world.inert = true;
  else startDice();
}
function showPanel() {
  switch (page) {
    case 'gallery':
    case 'draw':
    case 'discardPile':
    case 'deck':
      return dialog(gallery(state, page, upgraded), 'wide collection');
    case 'depart':
      return dialog(ui.depart(state), 'wide selection');
    case 'vendor':
      return dialog(ui.vendor(state), 'wide market');
    case 'settings':
      return dialog(ui.settingsView(state.settings), 'wide');
    case 'menu':
      return dialog(menu());
  }
  if (state.pending?.type === 'replace') return dialog(ui.depart(state), 'required wide selection');
  if (inWorld(state.pending)) return dialog('');
  if (state.pending) return dialog(ui.encounterPanel(state), 'required wide shop');
  if (!['lobby', 'playing'].includes(state.status)) return dialog(ui.summary(state), 'required');
  dialog('');
}
function reset(settings) {
  if (!confirm('Reset this experiment and return to an empty lobby loadout?')) return;
  notify('');
  state = lobby(settings);
  page = '';
  save();
  render();
}
async function handle(op, value = '', point) {
  if (animating || stage.busy() || layer.rolling()) return;
  if (op === 'versions') {
    upgraded = !upgraded;
    render();
    return;
  }
  if (
    ['gallery', 'deck', 'draw', 'discardPile', 'menu', 'depart', 'vendor', 'settings', 'close'].includes(op)
  ) {
    page = op === 'close' ? '' : op;
    upgraded = false;
    render();
    return;
  }
  switch (op) {
    case 'autoSlot':
      state.settings.autoSlot = !state.settings.autoSlot;
      save();
      render();
      return;
    case 'talk':
      return dialog(ui.talk(value), 'talk');
    case 'defaults':
      return dialog(ui.settingsView(defaults), 'wide');
    case 'reset':
      return reset(state.settings);
    case 'new':
      return reset({ ...state.settings, seed: crypto.getRandomValues(new Uint32Array(1))[0].toString(36) });
    case 'quit':
      if (!confirm('End the current run?')) return;
      op = 'abandon';
      break;
  }
  const action = { type: op };
  if (value !== '')
    action.value = [
      'hallucination',
      'silverPile',
      'rest',
      'treasure',
      'dummy',
      'travel',
      'accept',
      'freeze',
    ].includes(op)
      ? Number(value)
      : value;
  if (op === 'card' && state.pending?.type === 'smith') action.value = Number(value);
  const old = state;
  const next = Object.hasOwn(shortcuts, op) ? resolveCombat(state, shortcuts[op]) : step(state, action);
  const victory =
    old.pending?.type === 'fight' &&
    (next.pending?.type === 'reward' || next.act !== old.act || next.status === 'won');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const defeat = victory && stage.defeat();
  if ((victory || op === 'combat' || state.pending?.type === 'reward') && !reduced) {
    const before = state.pending.combat?.battle.hand ?? [],
      after = next.pending?.combat?.battle.hand ?? [];
    const animations = [];
    if (victory) {
      animations.push(defeat);
      for (const el of world.querySelectorAll('.fighter,.battle-status'))
        animations.push(
          el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }).finished,
        );
    }
    for (const [index, c] of before.entries()) {
      if (!c) continue;
      const cast = value === 'play:' + c.id;
      if (!cast && after.some((other) => other?.id === c.id)) continue;
      const el = world.querySelector('.combat-hand')?.children[index];
      if (!el) continue;
      animations.push(
        el.animate(
          [{ translate: '0 0' }, { translate: cast ? '0 -42%' : '-18% 65%', scale: cast ? 1.1 : 0.6 }],
          { duration: 160, easing: 'ease-in' },
        ).finished,
      );
    }
    if (next.pending?.type !== 'fight') {
      for (const el of world.querySelectorAll('.piles,.combat-tools,.combat-dice,.combat-hand,.picker'))
        animations.push(
          el.animate([{ translate: '0 0' }, { translate: '0 105vh' }], {
            duration: 190,
            easing: 'ease-in',
            fill: 'forwards',
          }).finished,
        );
    }
    if (animations.length) {
      animating = true;
      save(next);
      world.inert = true;
      layer.refresh();
      await Promise.allSettled(animations);
      animating = false;
    }
  }
  if (op === 'accept' || (op === 'card' && old.pending?.type === 'smith')) {
    const removed = old.utility.filter((d) => !next.utility.some((u) => u.id === d.id)).map((d) => d.id);
    if (next.sanity.length < old.sanity.length) removed.push(old.sanity.at(-1).id);
    if (removed.length) {
      // Save the loss before the animation so reloading cannot refund the die.
      save(next);
      await layer.destroy(removed);
    }
  }
  if (
    ['enter', 'travel', 'hallucination', 'silverPile', 'rest', 'treasure', 'dummy'].includes(op) ||
    (op === 'accept' && next.current !== state.current)
  ) {
    if (op === 'accept') {
      // Put the Sanity dice away before crossing the opened boss threshold.
      world.hidden = true;
      world.replaceChildren();
      hud.innerHTML = ui.hud(next);
      layer.sync(ui.definitions(next));
    }
    await stage.travel(action, next, point);
    if (op === 'silverPile' || op === 'hallucination') {
      const silver = op === 'silverPile';
      const amount = silver ? next.silver - old.silver : next.fractals - old.fractals;
      stage.collect(next.current, op, ui.richText('+' + amount + (silver ? ' [Silver]' : ' [Fractal]')));
    }
  }
  state = next;
  if (op === 'start' || op === 'lobby') notify('');
  if (!['buy', 'select'].includes(op)) page = '';
  save();
  render(
    op === 'buy' ? state.utility.at(-1) : null,
    !!state.pending?.dice?.length && (old.rolls !== state.rolls || old.practiceRolls !== state.practiceRolls),
    op === 'reroll' ? old.pending.slots : {},
  );
  if (op === 'accept' || op === 'card') {
    const silver = state.silver - old.silver;
    const fractals = state.fractals - old.fractals;
    if (silver) notify('+' + silver + ' [Silver]');
    if (fractals) notify('+' + fractals + (fractals === 1 ? ' [Fractal]' : ' [Fractals]'));
  }
}
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-op]');
  if (b && !b.disabled && stage) handle(b.dataset.op, b.dataset.value ?? '');
});
panel.addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    reset(configure({ ...ui.readSettings(e.target), autoSlot: state.settings.autoSlot }));
  } catch (error) {
    find('.error').textContent = error.message;
  }
});
panel.addEventListener('input', (e) => {
  const s = ui.readSettings(e.target.form);
  find('.error').textContent = '';
  s.acts.forEach(
    (_, i) => (find('#count' + i).textContent = emptyCount(rules(s, i)) + ' without encounters'),
  );
});
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    stage &&
    !stage.busy() &&
    !layer.rolling() &&
    !find('#utility-help').matches(':popover-open')
  ) {
    e.preventDefault();
    handle(panel.open ? 'close' : 'menu');
  }
});
try {
  installTuning();
  [layer, stage] = await Promise.all([
    diceLayer(find('#dice-layer'), panel, world),
    createScene(find('main canvas'), find('#markers'), handle, world),
  ]);
  const clearDice = combatInput(world, handle, layer.refresh);
  const clearAim = targeting(world, handle, clearDice, layer.refresh);
  resetCombat = () => {
    clearAim();
    clearDice();
  };
  slots = placement(world, layer, () => state?.pending, handle);
  window.addEventListener('resize', layout);
  notice.textContent = '';
  state = resume();
  if (new URLSearchParams(location.search).has('setup')) {
    page = 'settings';
    history.replaceState(null, '', location.pathname);
  }
  render();
} catch (error) {
  console.error(error);
  notice.innerHTML = 'Could not open the 3D room. Check WebGL 2 and <a href="">retry</a>.';
}
