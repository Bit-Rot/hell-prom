import { installTuning } from './tuning.mjs';
import { createScene } from './scene.mjs';
import { inWorld } from './dice.mjs';
import { placement } from './placement.mjs';
import { diceLayer } from './dice-layer.mjs';
import { lobby, step, resumeSave, saveVersion } from './run.mjs';
import { configure, defaults, rules, emptyCount } from './floor.mjs';
import * as ui from './ui.mjs';
const { btn, head, esc } = ui;
const key = 'hell-prom.experiments.challenge.v1';
const find = (s) => document.querySelector(s);
const panel = find('dialog'),
  hud = find('#hud'),
  world = find('#encounter'),
  notice = find('output');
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
}
function layout() {
  document.documentElement.style.setProperty('--bottom', (find('footer')?.offsetHeight || 0) + 20 + 'px');
}
function render(purchase, toss = false, previousSlots = {}) {
  const active = inWorld(state.pending);
  const check = active && state.pending.dice ? state.pending : null;
  const entering = stage.show(state);
  showPanel();
  find('main').inert = active || panel.open;
  world.hidden = !active || !!page;
  world.className = active ? state.pending.type : '';
  // Keep the old HUD anchors live until the paper has settled. Show empty
  // sockets during the entrance and the roll, even when auto-slotting.
  const animateSlots =
    toss &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    Object.keys(check.slots).length > Object.keys(previousSlots).length;
  const pending = animateSlots ? { ...check, slots: previousSlots } : state.pending;
  world.innerHTML = world.hidden ? '' : ui.encounterPanel({ ...state, pending });
  const startDice = () => {
    world.inert = false;
    hud.innerHTML = ui.hud(state, !!page);
    layout();
    const settled = animateSlots
      ? () => {
          world.innerHTML = ui.encounterPanel(state);
          layer.sync(ui.definitions(state), null, check);
          slots.reset();
        }
      : undefined;
    layer.sync(
      ui.definitions(state),
      purchase,
      world.hidden || !pending?.dice ? null : pending,
      toss,
      settled,
    );
    slots.reset();
  };
  if (entering) {
    world.inert = true;
    entering.then(startDice);
  } else startDice();
}
function showPanel() {
  switch (page) {
    case 'depart':
      return dialog(ui.depart(state), 'wide selection');
    case 'vendor':
      return dialog(ui.vendor(state), 'wide market');
    case 'settings':
      return dialog(ui.settingsView(state.settings), 'wide');
    case 'menu':
      return dialog(menu());
  }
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
  if (stage.busy() || layer.rolling()) return;
  if (['menu', 'depart', 'vendor', 'settings', 'close'].includes(op)) {
    page = op === 'close' ? '' : op;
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
  const old = state;
  const next = step(state, action);
  if (op === 'accept' && next.sanity.length < old.sanity.length) {
    // Save the loss before the animation so reloading cannot refund the die.
    save(next);
    await layer.destroy([old.sanity.at(-1).id]);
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
  if (op === 'accept') {
    const silver = state.silver - old.silver;
    const fractals = state.fractals - old.fractals;
    if (silver) notify('+' + silver + ' [Silver]');
    if (fractals) notify('+' + fractals + (fractals === 1 ? ' [Fractal]' : ' [Fractals]'));
  }
}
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
    page = panel.open ? '' : 'menu';
    render();
  }
});
try {
  installTuning();
  [layer, stage] = await Promise.all([
    diceLayer(find('#dice-layer'), panel, world),
    createScene(find('main canvas'), find('#markers'), handle, world),
  ]);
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
