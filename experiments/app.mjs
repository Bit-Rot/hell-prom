import {playableCharacters, validPartySize} from '../roster.mjs';
import {items, normalizeSettings, presetSettings, presets, rules, settingGroups} from './config.mjs';
import {applyAction, createExpedition, inspectExpedition, newProfile} from './engine.mjs';
import {loadExperiment, settingsFromUrl, shareUrl, storageKeys, storeExperiment, storeSettings} from './storage.mjs';
import {active, command, disabled, esc, portraits, schoolMap} from './view.mjs';
import {artView} from './art.mjs';

const root = document.querySelector('#experiments');
const shared = settingsFromUrl(location.href);
let {run, profile, revision, settings: savedSettings} = loadExperiment(localStorage);
let preset = shared?.preset ?? (Object.hasOwn(presets, savedSettings?.preset) ? savedSettings.preset : 'tiles');
let settings = normalizeSettings(preset, shared?.settings ?? savedSettings?.settings);
let sharedBonus = shared?.startingScoutingBonus;
let screen = shared ? preset === 'art' ? 'art' : 'prepare' : 'catalogue';
let selection = null;
let zoom = 1;
let local = false;
let artAxis = 'time';
let artPick = 'tiles';
let artFocus = true;
let notice = '';
let copiedText = '';
let view;
let sound = true;
let audio;
let feedback = '';
let openGroups = new Set();

const btn = command;
function header() {
  return '<header class="site-bar"><a class="brand" href="./index.html">HELL PROM</a><div class="site-actions">' +
    (screen !== 'catalogue' ? btn('Experiments', 'catalogue') : '<a href="./index.html">Main Menu</a>') +
    (run && screen !== 'game' ? btn('Resume expedition', 'resume', '', {style: 'accent'}) : '') +
    (screen === 'game' ? btn(sound ? 'Sound on' : 'Sound off', 'sound', '', {extra: active(sound)}) : '') +
    '</div></header>';
}

function catalogue() {
  return '<main class="catalogue"><header class="page-intro"><p class="eyebrow">Hell Prom · School exploration</p>' +
    '<h1>Experiments</h1><p>Explore the same school under different rules. Pick a preset to play or tune it before departure.</p></header>' +
    '<div class="preset-grid">' + Object.entries(presets).map(([id, [title, question]]) =>
      '<article class="preset-card"><h2>' + esc(title) + '</h2><p>' + esc(question) + '</p><div class="actions">' +
      btn(id === 'art' ? 'View studies' : 'Play', id === 'art' ? 'art' : 'quick-play', id, {style: 'accent',
        extra: 'aria-label="' + esc((id === 'art' ? 'View ' : 'Play ') + title) + '"'}) +
      (id !== 'art' ? btn('Tune', 'prepare', id, {extra:'aria-label="' + esc('Tune ' + title) + '"'}) : '') +
      '</div></article>').join('') + '</div><footer class="catalogue-footer"><span>Experiment stash <strong>' + profile.stash +
      ' supplies</strong> · ' + profile.wings + ' wings cleared · ' +
      (profile.wings >= rules.unlockWings ? '+1 starting scouting unlocked' : 'Extra scouting unlocks at 3 wings') +
      '</span><a href="https://github.com/Bit-Rot/hell-prom/blob/main/docs/experiments.md">Experiment guide</a>' +
      btn('Reset experiment progression', 'reset-profile', '', {style:'subtle'}) + '</footer></main>';
}

function settingField(key, title, choices) {
  const label = '<label class="setting-field"><span>' + esc(title) + '</span>';
  if (Array.isArray(choices)) return label + '<input type="number" data-setting="' + key + '" min="' + choices[0] +
    '" max="' + choices[1] + '" value="' + settings[key] + '"></label>';
  if (!choices) return label + '<input type="text" data-setting="' + key + '" maxlength="64" value="' + esc(settings[key]) + '"></label>';
  return label + '<select data-setting="' + key + '">' + Object.entries(choices).map(([value, name]) =>
    '<option value="' + value + '"' + (settings[key] === value ? ' selected' : '') + '>' + esc(name) + '</option>').join('') + '</select></label>';
}
function price(loadout = settings.loadout) {
  return settings.equipment === 'purchase' ? loadout.reduce((sum, id) => sum + items[id].price, 0) : 0;
}
function loadoutView() {
  if (settings.equipment === 'none') return '';
  return '<fieldset><legend>Starting equipment</legend><p>' + settings.loadout.length + ' / ' + rules.equipmentSlots +
    ' slots' + (settings.equipment === 'purchase' ? ' · ' + price() + ' / ' + profile.stash + ' supplies' : '') + '</p>' +
    '<div class="loadout">' + Object.entries(items).filter(([, item]) => item.price).map(([id, item]) => {
      const count = settings.loadout.filter(held => held === id).length;
      return '<div><strong>' + esc(item.name) + '</strong><small>' + esc(item.effect) +
        (settings.equipment === 'purchase' ? ' · ' + item.price + ' supplies' : '') + '</small><div class="actions">' +
        btn('−', 'remove-item', id, {off: !count, extra:'aria-label="Remove ' + esc(item.name) + '"'}) +
        '<output>' + count + '</output>' + btn('+', 'add-item', id, {off: settings.loadout.length >= rules.equipmentSlots ||
          price([...settings.loadout, id]) > profile.stash, extra:'aria-label="Add ' + esc(item.name) + '"'}) + '</div></div>';
    }).join('') + '</div></fieldset>';
}
function preparation() {
  const [title, question] = presets[preset];
  return '<main class="prepare"><header class="page-intro"><p class="eyebrow">Hell Prom · Expedition setup</p>' +
    '<h1>' + esc(title) + '</h1><p>' + esc(question) + '</p><div class="actions">' +
    btn('Start expedition', 'start', '', {style: 'accent', off: price() > profile.stash}) + btn('Copy Experiment Link', 'copy-link') +
    btn('Reset Preset', 'reset-preset') + '</div></header><div class="setup-layout"><section aria-label="Party and supplies">' +
    '<fieldset><legend>Choose 2–5 characters</legend><div class="party-picker">' +
    Object.entries(playableCharacters).map(([id, character]) => '<label><input type="checkbox" data-party="' + id + '"' +
      (settings.party.includes(id) ? ' checked' : '') + disabled(settings.party.length === 2 && settings.party.includes(id)) +
      '><img src="./assets/party/' + id + '.webp" alt=""><span>' + esc(character.name) + '</span></label>').join('') +
    '</div></fieldset>' + loadoutView() + '</section><section class="tuning" aria-label="Tuning controls">' +
    '<h2>Tuning</h2>' + Object.entries(settingGroups).map(([group, fields]) =>
      '<details data-group="' + group + '"' + (openGroups.has(group) ? ' open' : '') + '><summary>' + group + '</summary><div>' +
      Object.entries(fields).map(([key, [label, choices]]) => settingField(key, label, choices)).join('') +
      '</div></details>').join('') + '</section></div></main>';
}

function changeSettings(next) {
  settings = normalizeSettings(preset, next);
  storeSettings(localStorage, preset, settings);
}

async function commit(result) {
  const expected = revision;
  const save = () => storeExperiment(localStorage, result.run, result.profile, expected);
  try {
    revision = navigator.locks ? await navigator.locks.request(storageKeys.run, save) : save();
  } catch (error) {
    ({run, profile, revision} = loadExperiment(localStorage));
    throw error;
  }
  ({run, profile} = result);
}

async function start(restart = false) {
  if (!restart && run?.status === 'playing' && !window.confirm('Replace the active experiment expedition?')) return;
  if (restart && run.status === 'playing' && !window.confirm('Restart this expedition from the lobby?')) return;
  const previous = run;
  const purchaseReplay = restart && previous.settings.equipment === 'purchase' && previous.settings.loadout.length > 0;
  const practice = restart && (previous.practice || purchaseReplay);
  const result = createExpedition(restart ? previous.preset : preset, restart ? previous.settings : settings, profile, {
    replay: Boolean(restart && practice), startingScoutingBonus: restart ? previous.startingScoutingBonus : sharedBonus,
  });
  await commit(result);
  resetMap();
  screen = 'game';
}

function resetMap() { selection = null; zoom = 1; local = false; }

async function playAction(action) {
  const before = view;
  const result = applyAction(run, profile, action);
  await commit(result);
  const preservePreview = ['scout', 'item'].includes(action.type) ||
    (action.type === 'move' && selection?.[0] === 'feature');
  if (!preservePreview) selection = null;
  if (action.type === 'next-act') resetMap();
  const bell = (!before.bell && run.wing.turn >= before.allowance) || action.type === 'resolve-boss';
  feedback = bell ? 'bell' : run.hp < before.hp ? 'damage' :
    ['enter', 'scout'].includes(action.type) ? 'discovery' : action.type === 'move' ? 'move' : '';
  if (['bell', 'damage', 'discovery'].includes(feedback)) playTone(feedback);
}

function playTone(event) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    const notes = {bell: [392, 262, 196], damage: [155, 94], discovery: [420, 610]}[event];
    notes.forEach((note, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const time = audio.currentTime + index * 0.10;
      oscillator.type = event === 'damage' ? 'triangle' : 'sine';
      oscillator.frequency.value = note;
      gain.gain.setValueAtTime(0.08, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(time);
      oscillator.stop(time + 0.23);
    });
  } catch { /* Visual feedback is always available. */ }
}

function routeText(route) {
  if (!route) return '';
  return '<p class="route"><strong>' + route.cost + ' MP</strong> · ' + esc(route.rooms.join(' → ')) +
    (route.cost > view.movement ? '<br>Choose a nearer stop or spend a turn to refresh movement.' : '') + '</p>';
}
function encounterText(encounter) {
  return '<p><strong>' + esc(encounter.name) + '</strong>' +
    (encounter.damage ? ' · ' + encounter.damage + ' HP damage' : '') +
    (encounter.reward ? '<br>' + esc(encounter.reward) : '') + '</p>';
}
function actionButton(label, action, {style = '', off = false} = {}) {
  return btn(label, 'action', JSON.stringify(action), {style, off});
}
function choiceButtons(options, type, feature, inRange = true) {
  return '<div class="choice-list">' + options.map(option => {
    const requirements = option.choices?.map(choice => choice.name + ' (' + choice.held + ')').join(' or ') ||
      (option.needs ? playableCharacters[option.needs]?.name ?? option.needs : '');
    const details = [option.effects, option.turns && '+' + option.turns + ' turn', requirements && 'Needs ' + requirements].filter(Boolean).join(' · ');
    const action = {type, feature, choice: option.index};
    const buttons = option.choices ? option.choices.filter(choice => choice.held > 0).map(choice =>
      actionButton('Use ' + choice.name, {...action, item:choice.id}, {off: !option.allowed || !inRange})) :
      actionButton(option.label, action, {off: !option.allowed || !inRange, style: 'accent'});
    return '<div class="choice"><strong>' + esc(option.label) + '</strong>' +
      (details ? '<small>' + esc(details) + '</small>' : '') + buttons + '</div>';
  }).join('') + '</div>';
}
function roomDetail(room) {
  const current = room.current;
  const move = !current && room.state === 'visited';
  const featureLabels = room.features.map(feature => {
    const use = feature.options.some(option => option.choices?.some(item => item.held > 0));
    return current && !view.pending ?
      btn(feature.name + (use ? ' · Tool ready' : ''), 'inspect-feature', feature.id) :
      '<div class="feature-preview"><strong>' + esc(feature.name) + '</strong>' +
        feature.options.map(option => '<small>' + esc([option.label, option.effects, option.choices?.map(choice => choice.name).join(' or '),
          option.needs && (playableCharacters[option.needs]?.name ?? option.needs), option.turns && '+' + option.turns + ' turn'].filter(Boolean).join(' · ')) + '</small>').join('') +
      '</div>';
  }).join('');
  const related = view.doors.filter(door => door.from === room.id || door.to === room.id);
  const threshold = related.map(door => btn(door.to === room.id ? 'Door from ' + view.rooms.find(entry => entry.id === door.from)?.name :
    door.dir.toUpperCase() + ' · ' + door.label, 'inspect-door', door.id, {style: door.boss ? 'danger' : ''})).join('');
  return '<h2 tabindex="-1">' + esc(room.name) + '</h2>' + (!current || room.state !== 'visited' ? encounterText(room.encounter) : '') +
    (move ? routeText(room.route) + actionButton('Move here', {type:'move', room:room.id},
      {style:'accent', off: !room.route || room.route.cost > view.movement}) : '') +
    (featureLabels ? '<h3>Features</h3><div class="stack">' + featureLabels + '</div>' : '') +
    (threshold ? '<h3>Doorways</h3><div class="stack">' + threshold + '</div>' : '');
}

function context() {
  const [type, id] = selection ?? [];
  const current = view.rooms.find(room => room.current);
  if (type === 'door') {
    const door = view.doors.find(door => door.id === id);
    if (door) {
      const room = view.rooms.find(room => room.id === door.to);
      const damage = door.boss ? view.bossDamage : 0;
      return '<h2 tabindex="-1">' + esc(door.label) + '</h2>' +
        (room ? encounterText(room.encounter) : damage ? '<p>Boss · ' + damage + ' HP damage</p>' : '<p>Open the door to discover what’s inside.</p>') +
        routeText(door.route) + (door.closed ? '<p>The bell closed this door.</p>' :
          actionButton(door.boss ? 'Enter boss doorway' : view.lastTurn ? 'Open door · Last turn' : 'Open door',
            {type:'enter', door:id}, {style: door.boss || view.lastTurn ? 'danger' : 'accent',
              off: !door.route || door.route.cost > view.movement})) +
        (door.scouting ? actionButton('Scout · ' + door.scouting + (door.scouting === 1 ? ' charge' : ' charges'),
          {type:'scout', door:id}, {off: view.charges < door.scouting}) : '') +
        (room && !door.boss ? btn('Inspect room details', 'inspect-room', room.id) : '');
    }
  }
  if (type === 'cell') {
    const move = view.grid?.moves.find(move => move.cell.join() === id);
    if (move?.route) return '<h2 tabindex="-1">Move within ' + esc(current.name) + '</h2>' + routeText(move.route) +
      actionButton('Move here', {type:'move', room:current.id, cell:move.cell}, {style:'accent', off: move.route.cost > view.movement});
  }
  if (type === 'feature') {
    const feature = current.features.find(candidate => candidate.id === id);
    if (feature) return '<h2 tabindex="-1">' + esc(feature.name) + '</h2>' +
      (!feature.inRange ? routeText(feature.route) + actionButton('Move to feature',
        {type:'move', room:current.id, cell:feature.at}, {style:'accent', off: !feature.route || feature.route.cost > view.movement}) : '') +
      choiceButtons(feature.options, 'interact', feature.id, feature.inRange);
  }
  return roomDetail(view.rooms.find(room => type === 'room' && room.id === id) ?? current);
}
function inventory() {
  const elements = view.inventory.map(item => item.usable ?
    actionButton(item.name + ' ×' + item.amount, {type:'item', item:item.id}, {off: !!view.pending}) :
    '<span>' + esc(item.name) + ' ×' + item.amount + '</span>');
  return '<div class="inventory" aria-label="Inventory"><strong>Inventory</strong>' +
    (elements.length ? elements.join('') : '<span>Empty</span>') + '</div>';
}
function status() {
  const tick = Math.min(view.turn, view.allowance);
  const remaining = view.allowance - view.turn;
  const clock = view.bell ? 'Bell rung' + (view.turn > view.allowance ? ' · +' + (view.turn - view.allowance) : '') :
    remaining + (remaining === 1 ? ' turn left' : ' turns left');
  return '<div class="status-bar"><div class="act-name"><small>Act ' + view.actNumber + '</small><strong>' + esc(view.act) +
    '</strong></div>' + portraits(view.settings.party) + '<div class="hp status-value"><small>Party HP</small><strong>' + view.hp + ' / ' +
    view.maxHp + '</strong><meter min="0" max="' + view.maxHp + '" value="' + view.hp + '" aria-label="Party HP"></meter></div>' +
    '<div class="clock status-value' + (view.bell || view.lastTurn ? ' warning' : '') + '"><small>' + clock + '</small><strong>' +
    tick + ' / ' + view.allowance + '</strong></div>' +
    (view.movementLimit ? '<div class="status-value"><small>Movement</small><strong>' + view.movement + ' / ' + view.movementLimit + '</strong></div>' : '') +
    (view.settings.knowledge === 'scouting' ? '<div class="status-value"><small>Scouting</small><strong>' + view.charges + '</strong></div>' : '') +
    '<div class="status-value"><small>Supplies</small><strong>' + view.supplies + '</strong></div></div>';
}
function extras() {
  const effects = [...view.relics, ...view.curses];
  return (effects.length ? '<details class="run-effects"><summary>Relics and curses</summary>' + effects.map(effect =>
    '<p><strong>' + esc(effect.name) + '</strong> · ' + esc(effect.description) + '</p>').join('') + '</details>' : '') +
    '<div class="activity" aria-live="polite">' + (view.log[0] ? esc(view.log[0]) : 'Choose a doorway to explore.') + '</div>';
}
function pendingDialog() {
  if (!view.pending && !view.summary) return '';
  let markup;
  const {pending} = view;
  if (view.summary) {
    const labels = {rooms:'Rooms explored', movement:'Movement spent', revisits:'Revisits', scouts:'Scouting actions',
      charges:'Scouting charges spent', damage:'Damage taken', supplies:'Supplies found', banked:'Supplies banked',
      missed:'Missed opportunities in visited rooms', curses:'Curses chosen'};
    markup = '<h2 id="modal-heading">' + (view.status === 'cleared' ? 'Expedition cleared' : 'Expedition ended') +
      '</h2><dl class="summary">' + Object.entries(labels).map(([key, label]) =>
      '<dt>' + label + '</dt><dd>' + esc(Array.isArray(view.summary[key]) ? view.summary[key].join(', ') || 'None' : view.summary[key]) + '</dd>').join('') +
      '</dl><div class="actions">' + btn('Copy summary', 'copy-summary') + btn('Restart Same Scenario', 'restart') +
      btn('Experiments', 'catalogue') + '</div>';
  } else if (pending.type === 'entrance') {
    markup = '<h2 id="modal-heading">' + esc(pending.room) + '</h2>' + encounterText(pending.encounter) +
      choiceButtons(pending.choices, 'resolve');
  } else if (pending.type === 'boss') {
    markup = '<h2 id="modal-heading">Face the bell</h2>' + encounterText(pending.encounter) +
      '<p class="warning">The expedition ends if the party reaches zero HP.</p>' +
      actionButton('Resolve boss', {type:'resolve-boss'}, {style:'danger'});
  } else if (pending.type === 'draft') {
    markup = '<h2 id="modal-heading">Choose a curse</h2><div class="choice-list">' + pending.choices.map(choice =>
      '<div class="choice"><strong>' + esc(choice.name) + '</strong><small>' + esc(choice.description) + '</small>' +
      actionButton('Choose ' + choice.name, {type:'next-act', curse:choice.id}, {style:'accent'}) + '</div>').join('') + '</div>';
  } else {
    markup = '<h2 id="modal-heading">Wing cleared</h2><p>Carry your equipment and relics into the next act.</p>' +
      actionButton('Continue to next act', {type:'next-act'}, {style:'accent'});
  }
  return '<dialog class="encounter-modal" aria-labelledby="modal-heading">' + markup +
    (notice ? '<p class="notice" role="status">' + esc(notice) + '</p>' : '') + '</dialog>';
}
function gameplay() {
  view = inspectExpedition(run);
  return '<main class="game act-' + view.actNumber + ' feedback-' + feedback + '"><h1 class="sr-only">' + esc(presets[run.preset][0]) + '</h1><div class="play-hud">' + status() + inventory() + '</div>' +
    '<div class="play-layout">' + schoolMap(view, zoom, selection, local) +
    '<aside class="context"><div class="context-main">' + context() + '</div><div class="context-actions">' +
    (view.movementLimit ? actionButton('Spend a turn · Refresh movement', {type:'rest'}, {off: view.movement === view.movementLimit}) : '') +
    (view.directBoss ? actionButton('Face the boss', {type:'boss'}, {style:'danger'}) : '') + extras() + '</div></aside></div>' +
    '<div class="run-footer">' + (run.practice ? '<span>Practice replay · Progression paused</span>' : '') +
    btn('Restart Same Scenario', 'restart', '', {style:'subtle'}) +
    btn('Copy Experiment Link', 'copy-link', '', {style:'subtle'}) +
    btn('Tune preset', 'tune-run', '', {style:'subtle'}) + '</div>' + pendingDialog() + '</main>';
}

function render({focus, centerMap = false} = {}) {
  openGroups = new Set([...root.querySelectorAll('details[data-group][open]')].map(node => node.dataset.group));
  const oldScroll = root.querySelector('.map-scroll');
  const mapPan = oldScroll ? [oldScroll.scrollLeft, oldScroll.scrollTop] : null;
  const activeElement = document.activeElement;
  const key = activeElement?.dataset;
  const contextScroll = root.querySelector('.context')?.scrollTop ?? 0;
  root.innerHTML = header() + (screen === 'art' ? artView(artAxis, artPick, artFocus) : screen === 'prepare' ?
    preparation() : screen === 'game' && run ? gameplay() : catalogue()) +
    (notice && !(screen === 'game' && (view.pending || view.summary)) ? '<div class="toast" role="status">' + esc(notice) + '</div>' : '') +
    (copiedText ? '<dialog class="copy-modal" aria-labelledby="copy-title"><h2 id="copy-title">Copy text</h2><textarea readonly aria-label="Text to copy">' +
      esc(copiedText) + '</textarea>' + btn('Done', 'close-copy') + '</dialog>' : '');

  feedback = '';
  const scroll = root.querySelector('.map-scroll');
  if (scroll && mapPan && !centerMap) [scroll.scrollLeft, scroll.scrollTop] = mapPan;
  else if (scroll) recenter();
  const context = root.querySelector('.context');
  if (context) context.scrollTop = contextScroll;
  const modal = root.querySelector('.copy-modal') ?? root.querySelector('.encounter-modal');
  if (modal) {
    modal.showModal();
    if (modal.classList.contains('encounter-modal')) modal.addEventListener('cancel', event => event.preventDefault());
    else {
      modal.querySelector('textarea').select();
      modal.addEventListener('cancel', () => { copiedText = ''; render(); });
    }
  } else if (focus === 'inspect') {
    const heading = root.querySelector('.context h2');
    heading?.focus({preventScroll:true});
    if (matchMedia('(max-width: 720px)').matches) heading?.scrollIntoView({block:'nearest'});
  } else if (focus === 'page') {
    const heading = root.querySelector('h1:not(.sr-only)') ?? root.querySelector('.map-scroll') ?? root.querySelector('.map-panel h2');
    heading?.setAttribute('tabindex', '0');
    heading?.focus({preventScroll:true});
    window.scrollTo(0, 0);
  } else if (key) {
    const replacement = [...root.querySelectorAll('[data-do], [data-party], [data-setting]')].find(node =>
      key.do ? node.dataset.do === key.do && node.dataset.value === key.value :
      key.party ? node.dataset.party === key.party : key.setting && node.dataset.setting === key.setting);
    replacement?.focus({preventScroll:true});
  }
  if (scroll) bindMap(scroll);
}

function recenter() {
  const scroll = root.querySelector('.map-scroll');
  const room = scroll?.querySelector('.current');
  if (!room) return;
  const frame = scroll.getBoundingClientRect();
  const bounds = room.getBoundingClientRect();
  scroll.scrollLeft += bounds.left + bounds.width / 2 - frame.left - frame.width / 2;
  scroll.scrollTop += bounds.top + bounds.height / 2 - frame.top - frame.height / 2;
}

function bindMap(scroll) {
  let grip, span;
  const distance = touches => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  scroll.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.button !== 0 || event.target.closest('button')) return;
    grip = [event.clientX, event.clientY, scroll.scrollLeft, scroll.scrollTop];
    scroll.setPointerCapture(event.pointerId);
  });
  scroll.addEventListener('pointermove', event => {
    if (!grip) return;
    scroll.scrollLeft = grip[2] + grip[0] - event.clientX;
    scroll.scrollTop = grip[3] + grip[1] - event.clientY;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) scroll.addEventListener(event, () => { grip = null; });
  scroll.addEventListener('touchstart', event => { if (event.touches.length === 2) span = distance(event.touches); }, {passive:true});
  scroll.addEventListener('touchmove', event => { if (span && event.touches.length === 2) event.preventDefault(); }, {passive:false});
  scroll.addEventListener('touchend', event => {
    if (!span || event.touches.length !== 1) return;
    // Tap controls provide a one-finger equivalent. Zoom is centered on the party.
    const remaining = event.touches[0];
    const lifted = event.changedTouches[0];
    zoom = boundedZoom(zoom * Math.hypot(remaining.clientX - lifted.clientX, remaining.clientY - lifted.clientY) / span);
    span = null;
    render({centerMap:true});
  });
  scroll.addEventListener('keydown', event => {
    if (event.target !== scroll) return;
    const delta = {ArrowUp:[0, -55], ArrowDown:[0, 55], ArrowLeft:[-55, 0], ArrowRight:[55, 0]}[event.key];
    if (!delta) return;
    event.preventDefault();
    scroll.scrollBy(...delta);
  });
}
const boundedZoom = value => Math.min(2.6, Math.max(0.65, value));
async function copy(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    notice = label + ' copied.';
  } catch { copiedText = text; }
}

root.addEventListener('change', event => {
  const {setting, party} = event.target.dataset;
  if (!setting && !party) return;
  notice = '';
  try {
    if (setting) changeSettings({...settings, [setting]:event.target.value});
    else {
      const next = event.target.checked ? [...settings.party, party] : settings.party.filter(id => id !== party);
      if (validPartySize(next.length)) changeSettings({...settings, party:next});
    }
  } catch (error) { notice = error.message; }
  render();
});

root.addEventListener('click', async event => {
  const button = event.target.closest('[data-do]');
  if (!button) return;
  const {do: type, value} = button.dataset;
  notice = '';
  let focus;
  let centerMap;
  try {
    if (type.startsWith('inspect-')) {
      selection = [type.split('-')[1], value];
      focus = 'inspect';
    } else switch (type) {
      case 'catalogue': screen = 'catalogue'; focus = 'page'; break;
      case 'art': screen = 'art'; focus = 'page'; break;
      case 'art-axis': artAxis = value; artPick = value === 'time' ? 'tiles' : 'early'; break;
      case 'art-pick': artPick = value; break;
      case 'art-focus': artFocus = !artFocus; break;
      case 'prepare':
      case 'quick-play':
        preset = value;
        sharedBonus = undefined;
        changeSettings(presetSettings(preset));
        screen = 'prepare';
        if (type === 'quick-play') await start();
        focus = 'page';
        break;
      case 'tune-run':
        preset = run.preset;
        sharedBonus = run.startingScoutingBonus;
        changeSettings(run.settings);
        screen = 'prepare';
        focus = 'page';
        break;
      case 'reset-preset': sharedBonus = undefined; changeSettings(presetSettings(preset)); break;
      case 'start': await start(); focus = 'page'; break;
      case 'restart': await start(true); focus = 'page'; break;
      case 'resume': resetMap(); screen = 'game'; focus = 'page'; break;
      case 'add-item': changeSettings({...settings, loadout:[...settings.loadout, value]}); break;
      case 'remove-item': {
        const loadout = [...settings.loadout];
        loadout.splice(loadout.indexOf(value), 1);
        changeSettings({...settings, loadout});
        break;
      }
      case 'reset-profile':
        if (window.confirm('Reset the experiment supply stash and wing count?')) {
          await commit({run, profile:newProfile()});
          notice = 'Experiment progression reset.';
        }
        break;
      case 'copy-link':
        await copy(shareUrl(location.href, screen === 'game' ? run.preset : preset,
          screen === 'game' ? run.settings : settings, screen === 'game' ? run.startingScoutingBonus :
            sharedBonus ?? Number(profile.wings >= rules.unlockWings)), 'Experiment link');
        break;
      case 'copy-summary':
        await copy(JSON.stringify({preset:run.preset, settings:run.settings, status:run.status, ...view.summary}, null, 2), 'Summary');
        break;
      case 'close-copy': copiedText = ''; break;
      case 'toggle-local': local = !local; break;
      case 'zoom': zoom = boundedZoom(zoom * (value === '1' ? 1.35 : 1 / 1.35)); centerMap = true; break;
      case 'center': recenter(); return;
      case 'sound': sound = !sound; break;
      case 'action': {
        const action = JSON.parse(value);
        const option = action.type === 'interact' && view.rooms.find(room => room.current)?.features
          .find(feature => feature.id === action.feature)?.options.find(option => option.index === action.choice);
        if (view.lastTurn && (action.type === 'rest' || option?.turns || (action.type === 'enter' &&
            !view.doors.find(door => door.id === action.door)?.boss))) {
          if (!window.confirm('This is the final exploration turn. The boss begins after this action. Continue?')) return;
          action.confirm = true;
        }
        await playAction(action);
        if (['move', 'enter', 'next-act'].includes(action.type)) centerMap = true;
        if (action.type === 'move' || action.type === 'resolve' || action.type === 'interact') focus = 'inspect';
        break;
      }
    }
  } catch (error) { notice = error.message; }
  render({focus, centerMap});
});

window.addEventListener('storage', event => {
  if (event.key !== storageKeys.run) return;
  ({run, profile, revision} = loadExperiment(localStorage));
  selection = null;
  if (screen === 'game' && !run) screen = 'catalogue';
  render();
});

render();
