import {playableCharacters, validPartySize} from '../roster.mjs';
import {items, normalizeSettings, presetSettings, presets, rules, settingGroups} from './config.mjs';
import {applyAction, createExpedition, inspectExpedition, newProfile} from './engine.mjs';
import {loadExperiment, settingsFromUrl, shareUrl, storageKeys, storeExperiment, storeSettings} from './storage.mjs';
import {animateParty, floorUnit, mapBounds, minimumZoom, command, disabled, esc, portraits, schoolMap} from './view.mjs';
import {hud, findFeature, itemDetail} from './hud.mjs';

const root = document.querySelector('#experiments');
const shared = settingsFromUrl(location.href);
let {run, profile, revision, settings: savedSettings} = loadExperiment(localStorage);
let preset = shared?.preset ?? savedSettings?.preset ?? 'floor';
let settings = normalizeSettings(preset, shared?.settings ?? savedSettings?.settings);
let sharedBonus = shared?.startingScoutingBonus;
let screen = shared ? 'prepare' : 'catalogue';
let selection = null;
let scouting = false;
let zoom = 1;
let highlight = '';
let beforeHighlight;
let motion;
let lastTrigger;
let notice = '';
let copiedText = '';
let view;
let sound = true;
let audio;
let feedback = '';
let openGroups = new Set();

const btn = command;
function header() {
  if (screen === 'game') return '';
  return '<header class="site-bar"><a class="brand" href="./index.html">HELL PROM</a><div class="site-actions">' +
    (screen !== 'catalogue' ? btn('Experiments', 'catalogue') : '<a href="./index.html">Main Menu</a>') +
    (screen === 'prepare' && run ? btn('Resume expedition', 'resume', '', {style: 'accent'}) : '') +
    '</div></header>';
}

// Each art pass has a dedicated page and save slot.
const cataloguePresets = {
  floor: presets.floor,
  'interior-art-1': ['Interior 3D Asset Test',
    'Explore painted rooms with Stasi, Mirlande and Hunter. Look for small arrows over objects you can use. This version saves separately.'],
  'numeric-dice': ['Numeric-Dice', 'Strength · Speed · Sanity · Intelligence'],
  'isometric-inventory': ['Isometric-Inventory', 'Provisions · Trinkets · Extraction'],
  'challenge': ['Challenge Dice',
    'Choose three characters, build a deck and battle through three shifting floors. How far will you go before risking the boss door?'],
  'exterior-art-1': ['Exterior 3D Asset Test',
    'Explore all 15 West Wing rooms, the Art Classroom and Principal’s Office in the East Annex, and the Gym and Pool in the Field House. This version saves separately.'],
  'riso-1': ['Chris Aesthetic Experiment 1',
    'A riso-print school that rearranges itself every night. Dice you can open up and improve, sixteen residents who remember you and will step into a fight for you, and a dance to get through. This version saves separately.'],
  'tape-1': ['Chris Aesthetic Experiment 2 (horror)',
    'Three nights. Helmsley High, prom 2004, as found footage: an ordinary detention until the egg lights, dice that talk, Sanity Dice that pick up sins, six students to send three of, something standing in the weather, and a light switch you should leave alone. With sound.'],
  'cards-1': ['Chris Mechanical Experiment 1 (deckbuilder)',
    'Experiment 2 played with a small deck. Gold cards become Nerve; Nerve acts your cards and buys new ones, and what you do not spend carries over. Two bars to look after, body and sanity, and neither is given back between nights. What the school leaves in your deck stays there until you tear it out. Some things are only in a room while the light is off, and some of those are waiting for the switch. This version saves separately.'],
  ...presets,
};

// Keep unlisted experiments available through their existing links and saves.
const listedPresets = ['challenge', 'riso-1', 'tape-1', 'cards-1'];

function catalogue() {
  return '<main class="catalogue"><header class="page-intro"><p class="eyebrow">Hell Prom · School exploration</p>' +
    '<h1>Experiments</h1><p>Explore the same school under different rules. Pick a preset to play or tune it before departure.</p></header>' +
    '<div class="preset-grid">' + listedPresets.map(id => {
      const [title, question] = cataloguePresets[id];
      return '<article class="preset-card"><h2>' + esc(title) + '</h2><p>' + esc(question) +
        (id === 'exterior-art-1' ? ' <a href="./still-ward.html">Inspect the 3D models</a>.' : '') + '</p><div class="actions">' +
        btn('Play', 'quick-play', id, {style: 'accent', extra:'aria-label="' + esc('Play ' + title) + '"'}) +
        btn('Tune', 'prepare', id, {extra:'aria-label="' + esc('Tune ' + title) + '"'}) +
        '</div></article>';
    }).join('') + '</div></main>';
}

function expeditionFooter() {
  return '<footer class="catalogue-footer"><span>Experiment stash <strong>' + profile.stash +
    ' supplies</strong> · ' + profile.wings + ' wings cleared · ' +
    (profile.wings >= rules.unlockWings ? '+1 starting scouting unlocked' : 'Extra scouting unlocks at 3 wings') +
    '</span><a href="https://github.com/Bit-Rot/hell-prom/blob/main/docs/experiments.md">Experiment guide</a>' +
    btn('Reset experiment progression', 'reset-profile', '', {style:'subtle'}) + '</footer>';
}

function settingField(key, title, choices) {
  if (key === 'pressure' && preset === 'floor') return '';
  if (key === 'turns' && settings.pressure === 'untimed') return '';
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
  const shopping = settings.equipment === 'purchase';
  return '<fieldset><legend>' + (shopping ? 'Buy equipment' : 'Starting equipment') + '</legend>' +
    (shopping ? '<p>Buy up to two consumables. Each opens one special cache and can only be purchased here.</p>' : '') + '<p>' + settings.loadout.length + ' / ' + rules.equipmentSlots +
    ' slots' + (settings.equipment === 'purchase' ? ' · ' + price() + ' / ' + profile.stash + ' supplies' : '') + '</p>' +
    '<div class="loadout">' + Object.entries(items).filter(([id, item]) => item.price && (settings.loadout.includes(id) || Boolean(item.exclusive) === shopping)).map(([id, item]) => {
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
      '</div></details>').join('') + '</section></div>' + expeditionFooter() + '</main>';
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

function resetMap() {
  scouting = false;
  selection = null;
  highlight = '';
  motion = null;
  beforeHighlight = undefined;
  const mobile = matchMedia('(max-width: 720px)').matches;
  zoom = mobile ? 1 : 1.28;
  if (mobile && run.settings.map === 'floor') zoom = boundedZoom(Math.min(1, (innerWidth - 48) / (2 * floorUnit)));
  if (run.settings.knowledge === 'full' || (run.settings.knowledge === 'adjacent' && !mobile)) {
    const {width, height, unit} = mapBounds(inspectExpedition(run));
    zoom = boundedZoom(Math.min(zoom, (innerWidth - 48) / (width * unit), (innerHeight - 145) / (height * unit)));
  }
}

async function playAction(action) {
  const before = view;
  if (action.type === 'move') {
    const target = before.rooms.find(room => room.id === action.room);
    const selected = selection?.[0] === 'feature' && findFeature(before, selection[1]).feature;
    const route = selected?.route ?? before.grid?.moves.find(move => move.cell.join() === action.cell?.join())?.route ?? target.route;
    motion = route?.trail;
  }
  if (action.type === 'interact' && action.room !== before.current) {
    motion = before.rooms.find(room => room.id === action.room)?.route?.trail;
  }
  if (action.type === 'enter') motion = before.doors.find(door => door.id === action.door)?.route.trail;
  const result = applyAction(run, profile, action);
  await commit(result);
  const preservePreview = action.type === 'move' && selection?.[0] === 'feature';
  scouting = false;
  if (!preservePreview) selection = null;
  if (action.type === 'enter' && !run.pending?.entrance && motion) motion = [...motion, [run.wing.room, run.wing.cell]];
  if (action.type === 'interact' || action.type === 'item') setHighlight('');
  if (action.type === 'next-act') resetMap();
  const bell = (before.allowance !== null && !before.bell && run.wing.turn >= before.allowance) || action.type === 'resolve-boss';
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
  if (!route || !view.movementLimit) return '';
  return '<p class="route"><strong>' + route.cost + ' MP</strong> · ' + esc(route.rooms.join(' → ')) +
    (route.cost > view.movement ? '<br>Move closer or refresh movement.' : '') + '</p>';
}
function encounterText(encounter) {
  return '<p><strong>' + esc(encounter.name) + '</strong>' +
    (encounter.damage ? ' · ' + encounter.damage + ' HP damage' : '') +
    (encounter.reward ? '<br>' + esc(encounter.reward) : '') + '</p>';
}
function actionButton(label, action, {style = '', off = false} = {}) {
  return btn(label, 'action', JSON.stringify(action), {style, off});
}
function choiceButtons(options, type, feature, inRange = true, room) {
  return '<div class="choice-list">' + options.map(option => {
    const requirements = option.choices?.map(choice => choice.name + ' (' + choice.held + ')').join(' or ') ||
      (option.needs ? playableCharacters[option.needs]?.name ?? option.needs : '');
    const details = [option.effects, option.turns && '+' + option.turns + ' turn', requirements && 'Needs ' + requirements].filter(Boolean).join(' · ');
    const action = {type, room, feature, choice: option.index};
    const buttons = option.choices ? option.choices.filter(choice => choice.held > 0).map(choice =>
      actionButton('Use ' + choice.name, {...action, item:choice.id}, {off: !option.allowed || !inRange, style:'accent'})).join('') :
      actionButton(option.label, action, {off: !option.allowed || !inRange, style: 'accent'});
    return '<div class="choice">' + (option.choices ? '<strong>' + esc(option.label) + '</strong>' : '') +
      (details ? '<small>' + esc(details) + '</small>' : '') + buttons + '</div>';
  }).join('') + '</div>';
}
function roomDetail(room) {
  const current = room.current;
  const move = !current && room.state === 'visited';
  const featureLabels = room.features.map(feature => {
    const use = feature.options.some(option => option.choices?.some(item => item.held > 0));
    return room.state === 'visited' && !view.pending ?
      btn(feature.name + (use ? ' · Tool ready' : ''), 'inspect-feature', room.id + '/' + feature.id) :
      '<div class="feature-preview"><strong>' + esc(feature.name) + '</strong>' +
        feature.options.map(option => '<small>' + esc([option.label, option.effects, option.choices?.map(choice => choice.name).join(' or '),
          option.needs && (playableCharacters[option.needs]?.name ?? option.needs), option.turns && '+' + option.turns + ' turn'].filter(Boolean).join(' · ')) + '</small>').join('') +
      '</div>';
  }).join('');
  const related = view.doors.filter(door => door.from === room.id || door.to === room.id);
  const threshold = related.map(door => {
    const source = view.rooms.find(entry => entry.id === door.from);
    const label = door.to === room.id ? 'Enter from ' + source.name : door.dir.toUpperCase() + ' · ' + door.label;
    const cost = door.route?.cost ?? 0;
    return btn(label + (door.closed ? ' · Closed' : cost ? ' · ' + cost + ' MP' : ''), 'enter', door.id,
      {style:door.boss ? 'danger' : '', off:door.closed || !door.route || cost > view.movement});
  }).join('');
  return '<h2 tabindex="-1">' + esc(room.name) + '</h2>' + (!current || room.state !== 'visited' ? encounterText(room.encounter) : '') +
    (move ? routeText(room.route) + actionButton('Move here', {type:'move', room:room.id},
      {style:'accent', off: !room.route || room.route.cost > view.movement}) : '') +
    (featureLabels ? '<h3>Features</h3><div class="stack">' + featureLabels + '</div>' : '') +
    (threshold ? '<h3>Doorways</h3><div class="stack">' + threshold + '</div>' : '');
}

function context() {
  const [type, id] = selection ?? [];
  const current = view.rooms.find(room => room.current);
  if (type === 'item') return itemDetail(view, id);
  if (type === 'menu') return '<h2>' + esc(presets[run.preset][0]) + '</h2><p>' + esc(view.layout + ' · ' + view.act) + '</p>' +
    (run.practice ? '<p>Practice replay · Progression paused</p>' : '') +
    (view.movementLimit ? '<p>Travel costs movement. Entering a new room refreshes it. Use Refresh for more movement.</p>' : '') +
    extras() + btn('Experiments', 'catalogue') + btn('Restart Same Scenario', 'restart') +
    btn('Copy Experiment Link', 'copy-link') + btn('Tune preset', 'tune-run') +
    btn(sound ? 'Sound on' : 'Sound off', 'sound') + '<a href="./index.html">Main Menu</a>';
  if (type === 'cell') {
    const move = view.grid?.moves.find(move => move.cell.join() === id);
    if (move?.route) return '<h2 tabindex="-1">Move within ' + esc(current.name) + '</h2>' + routeText(move.route) +
      actionButton('Move here', {type:'move', room:current.id, cell:move.cell}, {style:'accent', off: move.route.cost > view.movement});
  }
  if (type === 'feature') {
    const {room, feature} = findFeature(view, id);
    if (feature) return '<small>' + esc(room.name) + '</small><h2>' + esc(feature.name) + '</h2>' +
      (feature.inRange ? '' : feature.route ? routeText(feature.route) + actionButton('Move to feature',
        {type:'move', room:room.id, cell:feature.at}, {style:'accent', off: feature.route.cost > view.movement}) :
        btn('Inspect room', 'inspect-room', room.id)) +
      choiceButtons(feature.options, 'interact', feature.id, feature.inRange, room.id);
  }
  return roomDetail(view.rooms.find(room => type === 'room' && room.id === id) ?? current);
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
  const popup = selection && !view.pending && !view.summary ?
    '<dialog class="map-popup" aria-label="Map details">' + btn('×', 'dismiss', '', {style:'close-popup', extra:'aria-label="Close"'}) +
      '<div class="context">' + context() + '</div>' + (notice ? '<p role="status">' + esc(notice) + '</p>' : '') + '</dialog>' : '';
  return '<main class="game act-' + view.actNumber + ' feedback-' + feedback + '"><h1 class="sr-only">' +
    esc(presets[run.preset][0]) + '</h1>' + schoolMap(view, zoom, highlight, selection, scouting) + hud(view, zoom, highlight, scouting) +
    (feedback && view.log[0] ? '<output class="discovery">' + esc(view.log[0]) + '</output>' : '') +
    popup + pendingDialog() + '</main>';
}

function render({focus, centerMap = false} = {}) {
  openGroups = new Set([...root.querySelectorAll('details[data-group][open]')].map(node => node.dataset.group));
  const activeElement = document.activeElement;
  const key = activeElement?.dataset;
  const oldParty = root.querySelector('.map-room.current')?.getBoundingClientRect();
  root.inert = false;
  root.innerHTML = header() + (screen === 'prepare' ?
    preparation() : screen === 'game' && run ? gameplay() : catalogue()) +
    (notice && !(screen === 'game' && (view.pending || view.summary)) ? '<div class="toast" role="status">' + esc(notice) + '</div>' : '') +
    (copiedText ? '<dialog class="copy-modal" aria-labelledby="copy-title"><h2 id="copy-title">Copy text</h2><textarea readonly aria-label="Text to copy">' +
      esc(copiedText) + '</textarea>' + btn('Done', 'close-copy') + '</dialog>' : '');

  feedback = '';
  const scroll = root.querySelector('.map-scroll');
  if (scroll && !centerMap && oldParty) {
    const party = scroll.querySelector('.map-room.current').getBoundingClientRect();
    scroll.scrollLeft = party.left - oldParty.left;
    scroll.scrollTop = party.top - oldParty.top;
  } else if (scroll) recenter();
  const travel = motion && animateParty(root, motion, view.grid);
  motion = null;
  const modal = root.querySelector('.copy-modal') ??
    root.querySelector('.encounter-modal, .map-popup');
  if (modal) {
    if (travel) {
      root.inert = true;
      travel.finished.catch(() => {}).then(() => {
        if (!modal.isConnected) return;
        root.inert = false;
        modal.showModal();
        modal.querySelector('.context button:not(:disabled)')?.focus({preventScroll:true});
      });
    } else modal.showModal();
    if (modal.classList.contains('map-popup')) {
      if (lastTrigger?.right && selection?.[0] !== 'menu') modal.classList.add('near-right');
      modal.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
      modal.addEventListener('click', event => {
        if (event.target !== modal || event.detail === 0) return;
        const bounds = modal.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss();
      });
      modal.querySelector('.context button:not(:disabled)')?.focus({preventScroll:true});
    } else if (modal.classList.contains('encounter-modal')) modal.addEventListener('cancel', event => event.preventDefault());
    else {
      modal.querySelector('textarea').select();
      modal.addEventListener('cancel', () => { copiedText = ''; render(); });
    }
  } else if (focus === 'inspect') {
    scroll?.focus({preventScroll:true});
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

function dismiss() {
  selection = null;
  notice = '';
  render();
  const trigger = [...root.querySelectorAll('[data-do]')].find(node => node.dataset.do === lastTrigger?.do &&
    node.dataset.value === lastTrigger?.value);
  trigger?.focus({preventScroll:true});
}

function setHighlight(item) {
  if (item) {
    const plan = root.querySelector('.map-plan');
    beforeHighlight ??= zoom;
    const fit = Math.min((innerWidth - 45) / plan.offsetWidth, (innerHeight - 180) / plan.offsetHeight);
    zoom = boundedZoom(zoom * Math.min(1, fit));
  } else if (beforeHighlight !== undefined) {
    zoom = beforeHighlight;
    beforeHighlight = undefined;
  }
  highlight = item;
}

function recenter() {
  const scroll = root.querySelector('.map-scroll');
  const plan = scroll?.querySelector('.map-plan');
  const current = scroll?.querySelector('.current');
  const fits = plan && plan.offsetWidth < scroll.clientWidth - 36 && plan.offsetHeight < scroll.clientHeight - 125;
  const room = fits || highlight || (view.settings.knowledge === 'full' && run.wing.visited.length === 1) ? plan : current;
  if (!room) return;
  const frame = scroll.getBoundingClientRect();
  const bounds = room.getBoundingClientRect();
  scroll.scrollLeft += bounds.left + bounds.width / 2 - frame.left - frame.width / 2;
  scroll.scrollTop += bounds.top + bounds.height / 2 - frame.top - frame.height / 2;
}

function bindMap(scroll) {
  let grip, span, dragged = false;
  const distance = touches => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  scroll.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.pointerType === 'touch' || event.button !== 0) return;
    grip = [event.clientX, event.clientY, scroll.scrollLeft, scroll.scrollTop];
    event.preventDefault();
  });
  scroll.addEventListener('pointermove', event => {
    if (!grip || !(event.buttons & 1)) return;
    if (!dragged && Math.hypot(event.clientX - grip[0], event.clientY - grip[1]) < 5) return;
    dragged = true;
    scroll.setPointerCapture(event.pointerId);
    scroll.scrollLeft = grip[2] + grip[0] - event.clientX;
    scroll.scrollTop = grip[3] + grip[1] - event.clientY;
  });
  scroll.addEventListener('click', event => {
    if (dragged && event.detail > 0) event.stopPropagation();
  }, true);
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
const boundedZoom = value => Math.min(2.6, Math.max(minimumZoom, value));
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
      scouting = false;
      if (!selection) lastTrigger = {...button.dataset, right:button.getBoundingClientRect().left > innerWidth / 2};
      selection = [type.split('-')[1], value];
      focus = 'inspect';
    } else switch (type) {
      case 'toggle-scout': scouting = !scouting; break;
      case 'enter':
      case 'scout':
        await playAction({type, door:value});
        centerMap = type === 'enter';
        break;
      case 'dismiss': dismiss(); return;
      case 'highlight': setHighlight(value); selection = null; centerMap = true; break;
      case 'catalogue': screen = 'catalogue'; focus = 'page'; break;
      case 'prepare':
      case 'quick-play':
        if (value === 'interior-art-1' || value === 'exterior-art-1') {
          const page = value === 'interior-art-1' ? './isometric-art-1.html' : './isometric-exterior-1.html';
          location.assign(page + (type === 'prepare' ? '?setup=1' : ''));
          return;
        }
        if (value === 'numeric-dice' || value === 'isometric-inventory') {
          location.assign('./' + value + '.html' + (type === 'prepare' ? '?setup=1' : ''));
          return;
        }
        if (value === 'challenge') {
          location.assign('./isometric-challenge.html' + (type === 'prepare' ? '?setup=1' : ''));
          return;
        }
        if (value === 'riso-1') {
          location.assign('./isometric-riso.html' + (type === 'prepare' ? '?setup=1' : ''));
          return;
        }
        if (value === 'tape-1') {
          location.assign('./isometric-tape.html' + (type === 'prepare' ? '?setup=1' : ''));
          return;
        }
        if (value === 'cards-1') {
          location.assign('./isometric-cards.html' + (type === 'prepare' ? '?setup=1' : ''));
          return;
        }
        if (value === 'floor') {
          location.assign('./isometric.html?' + (type === 'prepare' ? 'setup=1' : 'play=1'));
          return;
        }
        preset = value;
        sharedBonus = undefined;
        changeSettings(presetSettings(preset));
        screen = 'prepare';
        if (type === 'quick-play' && settings.equipment !== 'purchase') await start();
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
      case 'resume':
        if (run.preset === 'floor') {
          location.assign('./isometric.html?resume=1');
          return;
        }
        resetMap(); screen = 'game'; focus = 'page'; break;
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
      case 'zoom': zoom = boundedZoom(zoom * (value === '1' ? 1.35 : 1 / 1.35)); centerMap = true; break;
      case 'center': recenter(); return;
      case 'sound': sound = !sound; break;
      case 'action': {
        const action = JSON.parse(value);
        const option = action.type === 'interact' && view.rooms.find(room => room.id === action.room)?.features
          .find(feature => feature.id === action.feature)?.options.find(option => option.index === action.choice);
        if (view.lastTurn && (action.type === 'rest' || option?.turns)) {
          if (!window.confirm('This is the final exploration turn. The boss begins after this action. Continue?')) return;
          action.confirm = true;
        }
        await playAction(action);
        if (['move', 'next-act', 'interact', 'item'].includes(action.type)) centerMap = true;
        if (action.type === 'move' || action.type === 'resolve' || action.type === 'interact') focus = 'inspect';
        break;
      }
    }
  } catch (error) { notice = error.message; }
  render({focus, centerMap});
  if (type === 'scout' && !scouting) {
    const room = view.doors.find(door => door.id === value)?.to;
    const target = root.querySelector('.map-room[data-room="' + room + '"] .room-label');
    target?.scrollIntoView({block:'nearest', inline:'nearest'});
    target?.focus({preventScroll:true});
  }
});
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && scouting) {
    scouting = false;
    render();
  }
});

window.addEventListener('storage', event => {
  if (event.key !== storageKeys.run) return;
  ({run, profile, revision} = loadExperiment(localStorage));
  selection = null;
  scouting = false;
  if (screen === 'game' && (!run || run.preset === 'floor')) screen = 'catalogue';
  render();
});

render();
