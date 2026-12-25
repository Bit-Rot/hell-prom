import { balance } from './inventory.mjs';
import { lootInput, transfer } from './loot-input.mjs?v=73';
import { pack } from './pack-ui.mjs?v=73';
import { dialogueFrames } from './dialogue-frames.mjs';
import { installTuning } from './tuning.mjs?v=70';
import { createScene } from './scene.mjs?v=72';
import { watchHits } from './impact.mjs?v=72';
import { inWorld } from './dice.mjs?v=71';
import { placement } from './placement.mjs?v=61';
import { diceLayer } from './dice-layer.mjs?v=71';
import { sanityLimit, has } from './unlocks.mjs?v=70';
import {
  featureKeys,
  recipients,
  lobby,
  restart,
  resolveCombat,
  step,
  resumeSave,
  saveVersion,
} from './run.mjs?v=73';
import { configure, defaults, rules, emptyCount } from './floor.mjs?v=61';
import * as ui from './ui.mjs?v=71';
import { autoTurn } from '../combat-ai.mjs';
import { endFight, placeAndCast, takeMove } from './combat.mjs?v=70';
import { gallery, combatInput } from './card-ui.mjs?v=65';
let chamber,
  opening = false;
let speaker;
let hideEarned = false,
  category = 'All';
let upgraded = false,
  resetCombat,
  animating = false;
const shortcuts = { autoTurn, endFight, winFight: (game) => game.winFight() };
const { btn, head } = ui;
const mode = document.documentElement.dataset.mode;
const key = 'hell-prom.experiments.' + (mode ?? 'challenge') + '.v1';
let selectedItem,
  selectedLoot = 0;
function archive(status) {
  if (!mode || !state.metrics) return;
  try {
    const history = JSON.parse(localStorage.getItem(key + '.metrics') ?? '[]');
    const entry = {
      ...state.metrics,
      status,
      settings: state.settings,
      hearts: state.hearts,
      unlocks: state.unlocks,
      ...(status === 'restart' ? { bag: state.bag, equipped: state.equipped } : {}),
    };
    localStorage.setItem(key + '.metrics', JSON.stringify([...history.slice(-19), entry]));
  } catch {
    notify('Could not save metrics.');
  }
}
const soundKey = 'hell-prom.experiments.sound';
const hideUnlockedKey = key + '.hideUnlocked';
function setHideUnlocked(checked) {
  hideEarned = checked;
  try {
    if (checked) localStorage.setItem(hideUnlockedKey, 'true');
    else localStorage.removeItem(hideUnlockedKey);
  } catch {
    // Keep the choice for this session when browser storage is unavailable.
  }
}
const find = (s) => document.querySelector(s);
const panel = find('dialog'),
  hud = find('#hud'),
  world = find('#encounter'),
  notice = find('output');
const frameChoices = dialogueFrames(document.body);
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
  if (chamber) return chamber.save(data);
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    notify('Storage unavailable. This session is temporary.');
  }
}
function resume() {
  try {
    stage.sound = localStorage.getItem(soundKey) !== 'off';
    hideEarned = localStorage.getItem(hideUnlockedKey) === 'true';
    const r = JSON.parse(localStorage.getItem(key));
    if (!r || r.mode !== mode) return lobby({ mode });
    const migrate = r.version < saveVersion;
    const restored = resumeSave(r);
    if (migrate) save(restored);
    return restored;
  } catch {
    notify('Could not read the saved experiment. Opening a fresh lobby.');
    return lobby({ mode });
  }
}
async function switchChamber(chamberMode) {
  if (state?.mode || opening || !stage || animating || stage.busy() || layer.rolling()) return;
  stage.stopWalking();
  if (chamber) return chamber.exit();
  const original = state;
  const url = new URL(location.href);
  function replace(next, reset, layout) {
    stage.stopWalking();
    if (reset) stage.reset(layout);
    page = '';
    state = next;
    notify('');
    render();
  }
  function exit() {
    chamber.dispose();
    chamber = null;
    url.searchParams.delete('chamber');
    history.replaceState(null, '', url);
    replace(original, true);
  }
  opening = true;
  try {
    const { mount } = await import('./chamber/controller.mjs');
    const ready = () => !animating && !stage.busy() && !layer.rolling();
    chamber = mount({ original, mode: chamberMode, replace, ready, exit });

    url.searchParams.set('chamber', '1');
    history.replaceState(null, '', url);
    chamber.update();
  } catch (error) {
    if (chamber) exit();
    console.error(error);
    notify('Could not open the Test Chamber.');
  } finally {
    opening = false;
  }
}
function menu() {
  const sound = btn(
    stage.sound ? 'Sound on' : 'Sound off',
    'sound',
    '',
    'witch',
    false,
    'aria-pressed="' + stage.sound + '"',
  );
  if (chamber)
    return (
      head('Test Chamber') +
      '<nav>' +
      sound +
      btn('Inspector', 'inspect') +
      btn('Card gallery', 'gallery') +
      btn('Exit chamber', 'chamber') +
      '</nav>'
    );
  return (
    head('Experiment menu') +
    '<nav>' +
    btn('Restart same seed', 'reset') +
    btn('New seed', 'new') +
    btn('Card gallery', 'gallery') +
    (mode ? '' : btn('Test Chamber', 'chamber')) +
    (state.status === 'playing'
      ? mode
        ? btn('Abandon run', 'abandon')
        : btn('Test a copy', 'testCopy')
      : '') +
    sound +
    btn('Tune experiment', 'settings') +
    btn('Experiments', 'experiments') +
    btn('Main Menu', 'mainMenu') +
    btn('Reset all progress', 'wipe', '', 'witch wipe') +
    '</nav>'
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
  const listScroll = panel.querySelector('.unlock-list')?.scrollTop;
  const shelf = panel.querySelector('.catalogue')?.scrollTop;
  const keepScroll = panel.open && panel.className === mode;
  panel.className = mode;
  const focus = panel.contains(document.activeElement) ? document.activeElement.dataset : null;
  panel.innerHTML =
    (mode.startsWith('required')
      ? ''
      : '<div class="corner">' +
        (page === 'vendor' && !state.mode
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
  if (keepScroll && listScroll && panel.querySelector('.unlock-list'))
    panel.querySelector('.unlock-list').scrollTop = listScroll;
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
  // The saved throw is final. Reveal its score and reward only when the
  // last physical die lands, including on Luck rerolls.
  const rollingSite =
    toss && check?.checkAttribute && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const display = rollingSite ? { ...state, pending: { ...check, dice: [], rolling: true } } : state;
  if (!keepTable) world.innerHTML = world.hidden ? '' : ui.encounterPanel(display);
  if (toss && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const socket of world.querySelectorAll('.socket[data-roll]')) {
      const held = check.frozen.some((i) => check.dice[i].id === socket.dataset.roll);
      if (!held && !previousSlots[socket.dataset.socket]) socket.classList.add('incoming');
    }
  }
  frameChoices();
  resetCombat();
  if (restore?.[0])
    [...world.querySelectorAll('[data-op]')]
      .find((el) => el.dataset.op === restore[0] && el.dataset.value === restore[1])
      ?.focus({ preventScroll: true });
  layer.cards.sync();
  function startDice() {
    world.inert = !!state.loot?.length || !!page || !!world.dataset.framing;
    hud.innerHTML = ui.hud(state);
    layout();
    layer.sync(ui.definitions(state), purchase, world.hidden ? null : check, toss, previousSlots);
    slots.reset();
    if (rollingSite) {
      if (layer.rolling()) world.addEventListener('rollend', () => render(), { once: true });
      else render();
    }
  }
  if (entering) world.inert = true;
  else startDice();
}
function showPanel() {
  if (state.loot?.length && !page) {
    const fresh = !panel.open || !panel.classList.contains('loot-panel');
    dialog(pack(state, selectedItem, selectedLoot), 'required pack-panel loot-panel');
    if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      panel
        .querySelectorAll('.find svg')
        .forEach((el, i) =>
          el.animate(
            [
              { scale: 0.35, rotate: '-14deg', opacity: 0 },
              { scale: 1.14 },
              { scale: 1, rotate: '0deg', opacity: 1 },
            ],
            { duration: 260, delay: Math.min(i, 5) * 55, fill: 'backwards' },
          ),
        );
    return;
  }
  if (state.bag && ['vendor', 'inventory'].includes(page))
    return dialog(pack(state, selectedItem), 'pack-panel');
  switch (page) {
    case 'gallery':
    case 'draw':
    case 'discardPile':
    case 'deck':
      return dialog(gallery(state, page, upgraded), 'wide collection');
    case 'depart':
      return dialog(ui.depart(state), 'wide selection');
    case 'talk':
      return dialog(ui.talk(speaker, state), 'relationships');
    case 'gifts':
      return dialog(ui.giveGift(state), 'gifting');
    case 'exchange':
      return dialog(ui.exchange(state), 'exchange-panel');
    case 'unlocks':
      return dialog(ui.progression(state, hideEarned, category), 'wide progression');
    case 'garden':
      return dialog(ui.garden(state), 'planting');
    case 'simulator':
      return dialog(ui.simulator(), 'experiment-menu simulation-menu');
    case 'vendor':
      return dialog(ui.vendor(state), 'wide market');
    case 'settings':
      return dialog(ui.settingsView(state.settings, state), 'wide');
    case 'menu':
      return dialog(menu(), 'experiment-menu');
  }
  if (state.pending?.type === 'replace') return dialog(ui.depart(state), 'required wide selection');
  if (inWorld(state.pending)) return dialog('');
  if (!['lobby', 'playing'].includes(state.status)) return dialog(ui.summary(state), 'required');
  dialog('');
}
function reset(settings, wipe = false) {
  if (
    !confirm(
      wipe
        ? mode
          ? 'Reset all progress and the current run?'
          : 'Reset all progress? All hearts, resources, unlocks, dice, plots and the current run will be lost. You will start with 2 Fractals.'
        : 'Restart with an empty loadout? Your permanent progress will be kept.',
    )
  )
    return;
  if (wipe) {
    setHideUnlocked(false);
    category = 'All';
  }
  notify('');
  const fresh = wipe ? lobby({ mode }) : restart(state, settings);
  if (wipe && mode) localStorage.removeItem(key + '.metrics');
  else if (!wipe) archive(state.status === 'playing' ? 'restart' : state.status);
  state = fresh;
  page = '';
  save();
  render();
}
async function animateBattle(old, next, value, autoCast, beats) {
  const victory =
    old.pending?.type === 'fight' &&
    (next.pending?.type === 'reward' ||
      next.pending?.type === 'extraction' ||
      next.act !== old.act ||
      next.status === 'won');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fallen = (old.pending?.combat?.battle.enemies ?? [])
    .filter((e) => e.hp > 0 && (victory || next.pending?.combat?.battle.enemies[e.id]?.hp === 0))
    .map((e) => e.id);
  const animations = [];
  if (!reduced) {
    const before = old.pending.combat?.battle.hand ?? [];
    const after = next.pending?.combat?.battle.hand ?? [];
    if (autoCast != null) {
      const die = world.querySelector('.pip[data-combat-die="' + value.split(':')[1] + '"]');
      if (die) die.style.visibility = 'hidden';
    }
    for (const [index, c] of before.entries()) {
      if (!c) continue;
      const cast = c.id === autoCast || value === 'play:' + c.id;
      if (!cast && after.some((other) => other?.id === c.id)) continue;
      const el = world.querySelector('.combat-hand')?.children[index];
      if (!el) continue;
      animations.push(
        el.animate(
          [{ translate: '0 0' }, { translate: cast ? '0 -42%' : '-18% 65%', scale: cast ? 1.1 : 0.6 }],
          { duration: 160, easing: 'ease-in', fill: 'forwards' },
        ).finished,
      );
    }
  }
  const clearTable = !reduced && next.pending?.type !== 'fight';
  if (animations.length || beats?.length || fallen.length || clearTable) {
    animating = true;
    save(next);
    world.inert = true;
    try {
      if (beats?.length) animations.push(stage.impact(beats));
      layer.refresh();
      await Promise.allSettled(animations);
      // Let the killing blow land before dissolving the enemy or clearing the hand.
      const exit = [];
      if (fallen.length) {
        if (!reduced) {
          const fading = victory
            ? '.fighter,.battle-status'
            : fallen.map((id) => `.fighter:has([data-enemy="${id}"])`).join(',');
          for (const el of world.querySelectorAll(fading))
            el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
        }
        exit.push(stage.defeat(fallen));
      }
      if (clearTable) {
        for (const el of world.querySelectorAll('.piles,.combat-tools,.combat-dice,.combat-hand,.picker'))
          exit.push(
            el.animate([{ translate: '0 0' }, { translate: '0 105vh' }], {
              duration: 190,
              easing: 'ease-in',
              fill: 'forwards',
            }).finished,
          );
        layer.refresh();
      }
      await Promise.allSettled(exit);
    } finally {
      animating = false;
    }
  }
}
async function handleLoot(op, value, dragged = false) {
  if (animating || !state.loot?.length) return;
  if (op === 'inspectItem' || op === 'inspectLoot') {
    if (op === 'inspectLoot') selectedLoot = Number(value);
    selectedItem = op === 'inspectItem' ? value : undefined;
    return showPanel();
  }
  const action = { type: op };
  if (op === 'takeLoot') action.value = Number(value);
  if (op === 'placeLoot') action.value = value;
  const old = state;
  state = step(old, action);
  save();
  selectedLoot = 0;
  selectedItem = undefined;
  animating = true;
  panel.inert = true;
  try {
    if (op !== 'leaveLoot') {
      await transfer(panel, old, state, action, dragged, () => {
        dialog(pack(state, undefined, 0, true), 'required pack-panel loot-panel');
        hud.innerHTML = ui.hud(state);
        layer.sync(ui.definitions(state), null, state.pending?.dice ? state.pending : null);
      });
    }
    // Loot can be taken as soon as the tray opens, even during the camera's
    // return from a chest. Avoid starting that same camera move twice.
    while (world.dataset.framing === 'return') await new Promise(requestAnimationFrame);
    if (!state.loot.length) {
      render();
      if (op !== 'leaveLoot' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        hud
          .querySelector('.bag-toggle')
          ?.animate([{ scale: 1.2, background: '#246258' }, { scale: 1 }], { duration: 390 });
    }
  } finally {
    panel.inert = false;
    animating = false;
  }
}
async function handle(op, value = '', target) {
  if (
    ['takeLoot', 'takeAll', 'placeLoot', 'leaveLoot', 'inspectLoot'].includes(op) ||
    (op === 'inspectItem' && state?.loot?.length)
  )
    return handleLoot(op, value);
  if (opening || animating || stage.busy() || layer.rolling()) return;
  stage.stopWalking();
  if (op === 'chamber' || op === 'testCopy') return switchChamber(op === 'testCopy' ? 'copy' : 'room');
  if (chamber && op === 'inspect') {
    page = '';
    render();
    return chamber.display(true);
  }
  if (chamber && op === 'lobby') return chamber.exit();
  if (chamber && op === 'station') {
    const approach = stage.approachMarker(op, value);
    if (approach && !(await approach)) return;
    return chamber.station(value);
  }
  if (state.status === 'lobby' && !state.pending && !page) {
    const approach = stage.approachMarker(op, value);
    if (approach && !(await approach)) return;
  }
  if (op === 'sound') {
    stage.sound = !stage.sound;
    try {
      localStorage.setItem(soundKey, stage.sound ? 'on' : 'off');
    } catch {
      // Keep this session's choice.
    }
    return dialog(menu(), 'experiment-menu');
  }
  if (op === 'inspectItem') {
    selectedItem = value;
    return showPanel();
  }
  if (op === 'abandon' && !confirm('Abandon run?')) return;
  if (op === 'versions') {
    upgraded = !upgraded;
    render();
    return;
  }
  if (
    [
      'gallery',
      'deck',
      'draw',
      'discardPile',
      'menu',
      'depart',
      'vendor',
      'inventory',
      'simulator',
      'gifts',
      'exchange',
      'unlocks',
      'garden',
      'settings',
      'close',
    ].includes(op)
  ) {
    if (op === 'gifts' && page === 'gifts') return;
    if (state.simulatedGift && page === 'gifts') {
      state = step(state, { type: 'bank' });
      save();
    }
    selectedItem = undefined;
    page = op === 'close' ? '' : op;
    upgraded = false;
    render();
    return;
  }
  switch (op) {
    case 'experiments':
      return location.assign('./experiments.html');
    case 'mainMenu':
      return location.assign('./index.html');
    case 'talk':
      speaker = value;
      page = 'talk';
      return render();
    case 'defaults':
      dialog(
        ui.settingsView(
          { ...(mode ? lobby({ mode }).settings : defaults), sanity: sanityLimit(state) },
          state,
        ),
        'wide',
      );
      return frameChoices();
    case 'wipe':
      return reset(defaults, true);
    case 'reset':
      return reset(state.settings);
    case 'new':
      return reset({ ...state.settings, seed: crypto.getRandomValues(new Uint32Array(1))[0].toString(36) });
  }
  const action = { type: state.bag && op === 'silverPile' ? 'goldPile' : op };
  if (value !== '')
    action.value = [
      'gift',
      ...featureKeys,
      'service',
      'discard',
      'equip',
      'unpack',
      'hallucination',
      'silverPile',
      'rest',
      'treasure',
      'travel',
      'accept',
      'freeze',
      'plant',
      'harvest',
    ].includes(op)
      ? Number(value)
      : value;
  if (op === 'card' && state.pending?.type === 'smith') action.value = Number(value);
  const old = state;
  let next, autoCast, beats;
  if (op === 'combat') {
    next = resolveCombat(state, (game) => {
      beats = watchHits(game);
      if (value.startsWith('place:')) autoCast = placeAndCast(game, value);
      else takeMove(game, value);
    });
  } else next = Object.hasOwn(shortcuts, op) ? resolveCombat(state, shortcuts[op]) : step(state, action);
  if (op === 'combat' || Object.hasOwn(shortcuts, op) || old.pending?.type === 'reward')
    await animateBattle(old, next, value, autoCast, beats);
  if (op === 'accept' || op === 'purify' || (op === 'card' && old.pending?.type === 'smith')) {
    const removed = old.utility.filter((d) => !next.utility.some((u) => u.id === d.id)).map((d) => d.id);
    if (next.sanity?.length < old.sanity?.length)
      removed.push(old.sanity.find((d) => !next.sanity.some((n) => n.id === d.id)).id);
    if (removed.length) {
      // Save the loss before the animation so reloading cannot refund the die.
      save(next);
      await layer.destroy(removed);
    }
  }
  if (
    ['enter', 'travel', 'gift', 'hallucination', 'silverPile', 'rest', 'treasure', ...featureKeys].includes(
      op,
    ) ||
    (op === 'accept' && next.current !== state.current)
  ) {
    if (op === 'accept') {
      // Put the Sanity dice away before crossing the opened boss threshold.
      world.hidden = true;
      world.replaceChildren();
      hud.innerHTML = ui.hud(next);
      layer.sync(ui.definitions(next));
    }
    const reached = await stage.travel({ ...action, type: op }, next, target, (roomState) => {
      state = chamber ? chamber.commit(state, roomState, { type: 'travel' }) : roomState;
      save();
      render();
    });
    if (!reached) return;
    if (op === 'gift') stage.collect(next.current, op, ui.richText('+1 [Gift]'));
    if (op === 'silverPile' || op === 'hallucination') {
      const silver = op === 'silverPile';
      const amount = silver
        ? balance(next) -
          balance(old) +
          (next.loot?.filter((s) => s.item === 'Gold').reduce((n, s) => n + s.qty, 0) ?? 0)
        : next.fractals - old.fractals;
      // Show secured resources on the map. The tray shows unclaimed items.
      const label =
        silver && next.bag ? amount + ' [Gold]' : '+' + amount + (silver ? ' [Silver]' : ' [Fractal]');
      stage.collect(next.current, op, ui.richText(label));
    }
  }
  if (op === 'lobby') archive(state.status);
  selectedLoot = 0;
  state = chamber ? chamber.commit(old, next, action) : next;
  selectedItem = undefined;
  if (op === 'start' || op === 'lobby') notify('');
  if (
    ![
      'buy',
      'select',
      'unlock',
      'plant',
      'harvest',
      'starter',
      'exchangeGift',
      'provision',
      'undo',
      'equip',
      'unequip',
      'store',
      'pack',
      'unpack',
      'wear',
      'eat',
      'discard',
    ].includes(op)
  )
    page = '';
  if ((op === 'gift' || next.simulatedGift) && recipients(next).length) page = 'gifts';
  save();
  render(
    op === 'buy' ? { value, id: state.utility.at(-1).id } : null,
    !!state.pending?.dice?.length && (old.rolls !== state.rolls || old.practiceRolls !== state.practiceRolls),
    op === 'reroll' ? old.pending.slots : {},
  );
  if (op === 'give') notify(value + ' ♥ ' + next.hearts[value]);
  if (
    op === 'accept' ||
    op === 'purify' ||
    op === 'service' ||
    op === 'card' ||
    op === 'simulate' ||
    op === 'exchangeGift' ||
    next.bossEssence > old.bossEssence
  ) {
    const silver = state.bag && state.status !== 'playing' ? 0 : balance(state) - balance(old);
    const fractals = state.fractals - old.fractals;
    const essence = next.bossEssence - old.bossEssence;
    const gifts = next.gifts - old.gifts;
    const cinder = next.cinder - old.cinder;
    const gains = [
      silver ? (silver > 0 ? '+' : '') + silver + (state.bag ? ' [Gold]' : ' [Silver]') : '',
      fractals || op === 'simulate' ? '+' + fractals + ' [Fractals]' : '',
      cinder > 0 ? '+' + cinder + ' [Cinder]' : '',
      gifts > 0 ? '+' + gifts + ' [Gift]' : '',
      essence ? '+' + essence + ' [Essence]' : '',
    ].filter(Boolean);
    if (gains.length) notify(gains.join('  '));
  }
}
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-op]');
  if (b && !b.disabled && stage) handle(b.dataset.op, b.dataset.value ?? '');
});
world.addEventListener('change', (e) => {
  if (e.target.id !== 'view-upgrades') return;
  world.querySelector('.catalogue').innerHTML = ui.upgradeCards(state, e.target.checked);
  layer.cards.sync();
});
panel.addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    const chosen = ui.readSettings(e.target);
    if (!has(state, 'shop')) {
      chosen.shop = state.settings.shop;
      chosen.acts.forEach((act, i) => {
        if (state.settings.acts[i].shop != null) act.shop = state.settings.acts[i].shop;
      });
    }
    reset(configure({ ...chosen, autoSlot: state.settings.autoSlot }));
  } catch (error) {
    find('.error').textContent =
      mode === 'isometric-inventory' ? error.message.replaceAll('Silver', 'Gold') : error.message;
  }
});
panel.addEventListener('input', (e) => {
  if (e.target.id === 'hide-earned' || e.target.id === 'unlock-group') {
    if (e.target.id === 'hide-earned') setHideUnlocked(e.target.checked);
    category = find('#unlock-group').value;
    const id = e.target.id;
    showPanel();
    find('.unlock-list').scrollTop = 0;
    find('#' + id).focus();
    return;
  }
  if (!e.target.form) return;
  const s = ui.readSettings(e.target.form);
  s.shop ??= 0;
  find('.error').textContent = '';
  s.acts.forEach(
    (_, i) => (find('#count' + i).textContent = emptyCount(rules(s, i)) + ' without encounters'),
  );
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'F2') {
    e.preventDefault();
    if (!e.repeat) switchChamber('room');
    return;
  }
  if (
    e.key === 'Escape' &&
    stage &&
    !stage.busy() &&
    !layer.rolling() &&
    !find('#utility-help')?.matches(':popover-open')
  ) {
    e.preventDefault();
    handle(panel.open ? 'close' : 'menu');
  }
});
try {
  installTuning(frameChoices, () => stage?.refreshMidZoom());
  [layer, stage] = await Promise.all([
    diceLayer(find('#dice-layer'), panel, world),
    createScene(find('main > canvas'), find('#markers'), handle, world),
  ]);
  if (mode === 'isometric-inventory') lootInput(panel, () => state, handleLoot);
  resetCombat = combatInput(world, handle, layer.refresh);
  slots = placement(world, layer, () => state?.pending, handle);
  window.addEventListener('resize', layout);
  notice.textContent = '';
  state = resume();
  if (state.simulatedGift) page = 'gifts';
  if (new URLSearchParams(location.search).has('setup')) {
    page = 'settings';
    history.replaceState(null, '', location.pathname);
  }
  if (new URLSearchParams(location.search).has('chamber')) await switchChamber('resume');
  if (!chamber) render();
} catch (error) {
  console.error(error);
  notice.innerHTML = 'Could not open the 3D room. Check WebGL 2 and <a href="">retry</a>.';
}
