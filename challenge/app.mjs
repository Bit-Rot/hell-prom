import { createScene } from './scene.mjs';
import { lobby, step } from './run.mjs';
import { configure, defaults, rules, emptyCount } from './floor.mjs';
import * as ui from './ui.mjs';
const { btn, head, esc } = ui;
const key = 'hell-prom.experiments.challenge.v1';
const find = (s) => document.querySelector(s);
const panel = find('dialog'),
  hud = find('#hud'),
  notice = find('output');
let stage,
  state,
  page = '',
  timer;
function notify(message) {
  clearTimeout(timer);
  notice.textContent = message;
  timer = setTimeout(() => (notice.textContent = ''), 4000);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    notify('Storage unavailable. This session is temporary.');
  }
}
function resume() {
  try {
    const r = JSON.parse(localStorage.getItem(key));
    if (!r) return lobby();
    if (r.version !== 1 || !['lobby', 'playing', 'hp', 'sanity', 'abandoned', 'won'].includes(r.status))
      throw Error();
    configure(r.settings);
    if (r.status !== 'lobby' && !r.rooms?.[r.current]) throw Error();
    return r;
  } catch {
    notify('Could not read the saved experiment. Opening a fresh lobby.');
    return lobby();
  }
}
function menu() {
  return (
    head('Experiment menu', 'Seed / ' + esc(state.settings.seed)) +
    '<nav>' +
    btn('Resume', 'close', '', 'primary') +
    btn('Tune experiment', 'settings') +
    btn('Restart same seed', 'reset') +
    btn('New seed', 'new') +
    (state.status === 'playing' ? btn('Abandon run', 'quit', '', 'danger') : '') +
    '<a href="./experiments.html">Experiments</a><a href="./index.html">Main menu</a></nav>'
  );
}
function dialog(content, mode = '') {
  if (!content) {
    if (panel.open) panel.close();
    return;
  }
  const scroll = panel.scrollTop;
  panel.className = mode;
  panel.innerHTML =
    '<div class="corner">' +
    (mode === 'required' || mode === 'fight'
      ? ui.menuButton()
      : btn('×', 'close', '', 'square', false, 'aria-label="Close"')) +
    '</div>' +
    content;
  if (!panel.open) panel.showModal();
  panel.scrollTop = page === 'vendor' || page === 'depart' ? scroll : 0;
  panel.querySelector('.here')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function render(from) {
  stage.show(state, from);
  hud.innerHTML = ui.hud(state);
  switch (page) {
    case 'depart':
      return dialog(ui.depart(state), 'wide');
    case 'vendor':
      return dialog(ui.vendor(state), 'wide');
    case 'settings':
      return dialog(ui.settingsView(state.settings), 'wide');
    case 'menu':
      return dialog(menu());
    case 'kit':
      return dialog(ui.kit(state));
    case 'map':
      return dialog(ui.mapView(state), 'wide');
  }
  if (state.pending)
    return dialog(ui.encounterPanel(state), state.pending.type === 'fight' ? 'fight' : 'required');
  if (!['lobby', 'playing'].includes(state.status)) return dialog(ui.summary(state), 'required');
  dialog('');
}
function reset(settings) {
  if (!confirm('Reset this experiment and return to an empty lobby loadout?')) return;
  state = lobby(settings);
  page = '';
  save();
  render();
}
function handle(op, value) {
  if (['menu', 'depart', 'vendor', 'kit', 'map', 'settings', 'close'].includes(op)) {
    page = op === 'close' ? '' : op;
    render();
    return;
  }
  switch (op) {
    case 'talk':
      return dialog(ui.talk(value), 'talk');
    case 'in':
      return stage.magnify(1.15);
    case 'out':
      return stage.magnify(1 / 1.15);
    case 'center':
      return stage.reset();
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
  if (value !== '') action.value = ['remove', 'travel', 'accept', 'freeze'].includes(op) ? Number(value) : value;
  const old = state;
  state = step(state, action);
  if (!['buy', 'remove', 'select'].includes(op)) page = '';
  save();
  render(op === 'enter' ? value : null);
  if ((op === 'roll' || op === 'reroll') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const die of panel.querySelectorAll('.die:not(.chosen)'))
      die.animate(
        [{ transform: 'translateY(-10px) rotate(-12deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }],
        { duration: 260 },
      );
  }
  if (state.status === 'playing' && old.act !== state.act)
    notify('Act ' + (state.act + 1) + ' · Find the boss door');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-op]');
  if (b && !b.disabled && stage) handle(b.dataset.op, b.dataset.value ?? '');
});
panel.addEventListener('cancel', (e) => {
  e.preventDefault();
  page = '';
  render();
});
panel.addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    reset(configure(ui.readSettings(e.target)));
  } catch (error) {
    find('.error').textContent = error.message;
  }
});
panel.addEventListener('input', (e) => {
  const s = ui.readSettings(e.target.form);
  find('.error').textContent = '';
  s.acts.forEach((_, i) => (find('#count' + i).textContent = emptyCount(rules(s, i)) + ' empty'));
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.open && stage) {
    e.preventDefault();
    page = 'menu';
    render();
  }
});
try {
  stage = await createScene(find('canvas'), find('#markers'));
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
