import { dialogueFrames } from './dialogue-frames.mjs';
import { installTuning, tuning } from './tuning.mjs?v=5';
import { createScene } from './scene.mjs?v=16';
import { inWorld, quickPickup } from './dice.mjs?v=13';
import { placement } from './placement.mjs';
import { diceLayer } from './dice-layer.mjs?v=3';
import { lobby, resolveCombat, step, resumeSave, saveVersion } from './run.mjs?v=13';
import { configure, defaults, rules, emptyCount } from './floor.mjs';
import * as ui from './ui.mjs?v=14';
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
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function flyReward(source, amount) {
  const silver = source === 'silverPile';
  const label = '+' + amount + (silver ? ' [Silver]' : ' [Fractal]');
  if (reduced()) {
    notify(label);
    return;
  }
  const target = hud
    .querySelector(silver ? '.stats .silver' : '.resources .fractals')
    .getBoundingClientRect();
  const x = parseFloat(world.style.getPropertyValue('--pin-x'));
  const y = parseFloat(world.style.getPropertyValue('--pin-y'));
  const chip = document.createElement('div');
  chip.className = 'pickup-reward';
  chip.setAttribute('aria-hidden', 'true');
  chip.innerHTML = ui.richText(label);
  document.body.append(chip);
  const at = (px, py, size) =>
    'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%) scale(' + size + ')';
  const flight = chip.animate(
    [
      { transform: at(x, y, 0.72) },
      { transform: at(x, y - 30, 1.1), offset: 0.36 },
      { transform: at(target.left + target.width / 2, target.top + target.height / 2, 0.68), opacity: 0 },
    ],
    { duration: tuning.quickRewardMs, easing: 'ease-in' },
  );
  flight.onfinish = () => chip.remove();
}
// Show both payouts on the walk, without exposing the die result or moving
// any dice out of the HUD until the character arrives.
function previewPickup(r) {
  world.hidden = false;
  world.inert = true;
  world.className = 'quick approaching';
  world.innerHTML = ui.pickupView({ ...r, pending: { ...r.pending, slots: {} } });
  layout();
  frameChoices();
  return world.querySelector('.choices').animate(
    [
      { scale: 0.62, opacity: 0 },
      { scale: 1.04, offset: 0.75 },
      { scale: 1, opacity: 1 },
    ],
    { duration: tuning.quickOpenMs, easing: 'ease-out' },
  ).finished;
}

async function highlightPickup(index) {
  world.inert = true;
  world.classList.add('resolved');
  const rows = world.querySelectorAll('.outcome');
  const winner = rows[index];
  winner.classList.add('winner');
  const duration = tuning.quickHoldMs;
  rows[1 - index].animate([{ opacity: 1 }, { opacity: 0.32 }], {
    duration: duration * 0.6,
    easing: 'ease-out',
    fill: 'forwards',
  });
  if (index === 1 && rows[0].classList.contains('impossible')) {
    for (const socket of rows[0].querySelectorAll('.socket')) {
      socket.animate(
        [
          { backgroundColor: '#ad1e40', borderColor: '#ff6670', color: '#fff' },
          { backgroundColor: '#150d22', borderColor: '#ff5268', color: '#ff8992' },
        ],
        { duration: duration * 0.8, fill: 'forwards' },
      );
    }
  }
  const glow = index === 0 ? '#51f4b8' : '#ffca57';
  await winner.animate(
    [
      { filter: 'brightness(1) drop-shadow(0 0 0 transparent)' },
      { filter: 'brightness(1.38) drop-shadow(0 0 9px ' + glow + ')', offset: 0.32 },
      { filter: 'brightness(1) drop-shadow(0 0 2px ' + glow + ')' },
    ],
    { duration, easing: 'ease-out', fill: 'forwards' },
  ).finished;
}

async function closePickup(next) {
  // Send the meshes back while the dialogue collapses. Credit the counters
  // when the reward starts flying, after the result has been visible.
  for (const anchor of world.querySelectorAll('[data-slot]')) anchor.removeAttribute('data-slot');
  hud.innerHTML = ui.hud({ ...state, utility: next.utility, pending: null });
  layer.sync(ui.definitions(next));
  await world.querySelector('.choices').animate(
    [
      { scale: 1, opacity: 1 },
      { scale: 0.68, opacity: 0 },
    ],
    { duration: tuning.quickExitMs, easing: 'ease-in', fill: 'forwards' },
  ).finished;
}
function layout() {
  const stack = world.querySelector('.pickup-stack');
  if (stack) {
    const edge = Math.max(
      ...Array.from(hud.querySelectorAll('header > *'), (el) => el.getBoundingClientRect().bottom),
    );
    world.style.setProperty('--pickup-top', edge + 12 + 'px');
    world.style.setProperty('--stack-height', stack.offsetHeight + 'px');
  }
  document.documentElement.style.setProperty('--bottom', (find('footer')?.offsetHeight || 0) + 20 + 'px');
}
function render(purchase, toss = false, previousSlots = {}, automatic = false) {
  const focus = document.activeElement;
  const restore = world.contains(focus) ? [focus.dataset.op, focus.dataset.value] : null;
  const active = inWorld(state.pending);
  const check = active && state.pending.dice ? state.pending : null;
  const entering = stage.show(state, startDice);
  showPanel();
  find('main').inert = active || panel.open;
  world.hidden = !active;
  const quick = quickPickup(state.pending);
  world.className = quick ? (automatic ? 'quick collecting' : 'quick') : active ? state.pending.type : '';
  // Lay out the final sockets once. Newly assigned dice roll through the tray
  // on their way there, while previously placed dice stay locked on rerolls.
  const keepTable = active && !!page && world.hasChildNodes();
  if (!keepTable)
    world.innerHTML = world.hidden ? '' : quick ? ui.pickupView(state) : ui.encounterPanel(state);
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
  let automatic;
  const next = Object.hasOwn(shortcuts, op)
    ? resolveCombat(state, shortcuts[op])
    : step(state, action, {
        autoCollect: tuning.autoCollect === 'On',
        onAutoRoll: (rolled) => (automatic = rolled),
      });
  if (
    (op === 'combat' || state.pending?.type === 'reward') &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    const before = state.pending.combat?.battle.hand ?? [],
      after = next.pending?.combat?.battle.hand ?? [];
    const animations = [];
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
      for (const el of world.querySelectorAll('.piles,.combat-tools,.combat-dice,.picker'))
        animations.push(
          el.animate([{ translate: '0 0' }, { translate: '0 105vh' }], { duration: 190, easing: 'ease-in' })
            .finished,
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
  const manualPickup = op === 'accept' && quickPickup(old.pending);
  if (manualPickup && !reduced()) {
    animating = true;
    save(next);
    await highlightPickup(action.value);
  }
  if (op === 'accept' || (op === 'card' && old.pending?.type === 'smith')) {
    const removed = old.utility.filter((d) => !next.utility.some((u) => u.id === d.id)).map((d) => d.id);
    if (next.sanity.length < old.sanity.length) removed.push(old.sanity.at(-1).id);
    if (removed.length) {
      // Save the loss before the animation so reloading cannot refund the die.
      save(next);
      if (quickPickup(old.pending)) removed.forEach(layer.spend);
      else await layer.destroy(removed);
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
    const destination = automatic ?? next;
    const preview = quickPickup(destination.pending) && !reduced() ? previewPickup(destination) : null;
    if (preview) animating = true;
    await Promise.all([stage.travel(action, destination, point), preview]);
    if (preview) animating = false;
  }
  if (automatic) {
    // Commit once before showing the roll, including on a mid-flight reload.
    save(next);
    animating = true;
    state = automatic;
    render(null, true, {}, true);
    await layer.afterRoll();
    if (!reduced()) await highlightPickup(Object.keys(state.pending.slots).length ? 0 : 1);
  }
  if (automatic || manualPickup) {
    if (!reduced()) await closePickup(next);
    animating = false;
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
  if (automatic || manualPickup) {
    const source = (automatic ?? old).pending.source;
    flyReward(source, source === 'silverPile' ? state.silver - old.silver : state.fractals - old.fractals);
  } else if (op === 'accept' || op === 'card') {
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
