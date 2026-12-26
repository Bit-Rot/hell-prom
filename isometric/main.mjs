import { begin, configure, Expedition, price } from './expedition.mjs';
import { wings, items, relics, curses, characters, encounters, settingGroups } from './content.mjs';
import { icon } from './sprites.mjs';
import { Stage } from './stage.mjs';
import { mountDialogue } from '../dialogue-view.mjs';
import { advanceRoom, roomDialogue } from './dialogue.mjs';

const preventBrowserDefault = event => event.preventDefault();
window.addEventListener('contextmenu', preventBrowserDefault, true);

const $ = (selector) => document.querySelector(selector);
const hud = $('#hud'),
  panel = $('#panel'),
  setup = $('#setup'),
  main = $('#game'),
  markers = $('#markers');
const params = new URLSearchParams(location.search);
const pass = document.documentElement.dataset.artPass;
const art = pass === '1' ? await import('./interior.mjs')
  : pass === 'exterior-1' ? await import('./exterior.mjs') : null;
const title = document.title.split(' · ')[0];
const riso = document.documentElement.dataset.look === 'riso';
const tapeLook = document.documentElement.dataset.look === 'tape';
const cardsMech = document.documentElement.dataset.mech === 'cards';
const tapeLoop = tapeLook && !cardsMech;
if (tapeLoop) {
  // Capture browser defaults without swallowing clicks, camera drags or game key bindings.
  window.addEventListener('selectstart', preventBrowserDefault, true);
  window.addEventListener('dragstart', preventBrowserDefault, true);
  window.addEventListener('keydown', event => {
    // Capture before the optional F2 menu as well as the movement handlers.
    if (document.documentElement.classList.contains('vhs')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') event.preventDefault();
  }, true);
  // Native text fields in the preset screen can ignore user-select.
  document.addEventListener('select', ({ target }) => {
    if (target.selectionStart !== target.selectionEnd) target.selectionStart = target.selectionEnd;
  }, true);
}
const savePrefix = riso ? 'hell-prom.experiments.riso-1' : tapeLook ? (cardsMech ? 'hell-prom.experiments.cards-1' : 'hell-prom.experiments.tape-4') : 'hell-prom.experiments' + (art ? '.' + art.saveSlot : '');
// The riso school grew new wings; runs saved before that cannot resume.
const sessionKey = savePrefix + (riso ? '.expedition.v2' : tapeLook ? '.expedition.v4' : '.expedition.v1'),
  profileKey = savePrefix + '.profile.v1';
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
const school = riso ? await import('./riso-school.mjs') : null;
const tapeDeck = tapeLook ? await import('./tape.mjs') : null;
const layoutsFor = (seed) => tapeLoop ? night.layouts() : (school ? school.layouts(seed) : art?.layouts);
let session = read(sessionKey);
let account = session?.profile ?? read(profileKey) ?? { stash: 8, wings: 0 };
const risoLook = document.documentElement.dataset.look === 'riso';
let settings = configure({ ...(risoLook ? { length: 'three' } : {}), ...Object.fromEntries(params) });
// Experiment 2 can be opened straight at its second night, which is laid out in the Field House.
if (tapeLook && params.get('night') === '2') settings = configure({ ...settings, layout: 'field', seed: 'second-bell' });
if (tapeLook && params.get('night') === '3') settings = configure({ ...settings, layout: 'east', seed: 'third-bell' });
let bonus = ['0', '1'].includes(params.get('scoutingBonus')) ? Number(params.get('scoutingBonus')) : undefined;
let game,
  stage,
  story,
  busy = false,
  scouting = false,
  highlight = '',
  timer;
const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const btn = (label, op, value = '', style = '', off = false, name = '') =>
  '<button type="button" data-op="' +
  op +
  '" data-value="' +
  esc(value) +
  '" class="' +
  style +
  '"' +
  (name ? ' aria-label="' + esc(name) + '"' + (art ? '' : ' title="' + esc(name) + '"') : '') +
  (off ? ' disabled' : '') +
  '>' +
  label +
  '</button>';
const act = (label, a, style = '', off = false) => btn(label, 'act', JSON.stringify(a), style, off);
const link = (url, text) => '<a class="link" href="' + url + '">' + text + '</a>';
const catalogue = link('./experiments.html', 'Experiments');
const home = link('./index.html', 'Main Menu');
const portrait = (id) =>
  '<img class="portrait" src="./assets/' + (art?.partyPath ?? 'party/') + id + '.webp" alt="' + characters[id].name + '">';
const resume = () => session?.run?.preset === 'floor';
function say(text) {
  $('#notice').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($('#notice').textContent = ''), 2400);
}
panel.onclose = () => {
  if (!panel.open) panel.replaceChildren();
};
function show(title, html, canClose = true) {
  panel.innerHTML =
    '<div class="stack"><h2>' +
    esc(title) +
    '</h2>' +
    html +
    '</div>' +
    (canClose ? btn('×', 'close', '', 'close', false, 'Close') : '');
  panel.oncancel = (e) => {
    if (!canClose) e.preventDefault();
  };
  if (!panel.open) panel.showModal();
}
function error(e) {
  console.error(e);
  say(e.message);
}
async function save(next, dialogue) {
  function write() {
    if (read(sessionKey)?.revision !== session?.revision)
      throw Error('Expedition changed in another tab. Reload to resume.');
    if (tapeLoop) night.rememberRooms(next);
    const data = {
      run: next.run,
      ...(tapeLoop ? { night: night.state(), upsideDown: crossing.checkpoint() } : {}),
      profile: next.profile,
      dialogue: structuredClone(dialogue),
      revision: crypto.randomUUID?.() ?? Date.now() + '/' + Math.random(),
    };
    localStorage.setItem(sessionKey, JSON.stringify(data));
    session = data;
    account = data.profile;
    try {
      localStorage.setItem(profileKey, JSON.stringify(account));
    } catch {
      /* saved in the session */
    }
  }
  if (navigator.locks) await navigator.locks.request(sessionKey, write);
  else write();
}
function share() {
  const url = new URL(location.pathname, location.href);
  url.searchParams.set('preset', 'floor');
  url.searchParams.set('setup', '1');
  const set = setup.hidden ? game.s : settings;
  for (const [k, v] of Object.entries(set)) url.searchParams.set(k, v);
  url.searchParams.set(
    'scoutingBonus',
    setup.hidden ? game.run.startingScoutingBonus : (bonus ?? Number(account.wings >= 3))
  );
  return url.href;
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    say('Copied');
  } catch {
    show('Copy text', '<textarea readonly>' + esc(text) + '</textarea>');
    if (!tapeLoop) $('textarea').select();
  }
}

function prepare() {
  main.hidden = true;
  setup.hidden = false;
  panel.close();
  const controls = Object.entries(settingGroups)
    .map(
      ([group, fields]) =>
        '<details ' +
        (setup.querySelector('details[data-group="' + group + '"]')?.open ? 'open ' : '') +
        'data-group="' +
        group +
        '"><summary>' +
        group +
        '</summary>' +
        Object.entries(fields)
          .map(([key, [name, choices]]) => {
            const value = settings[key];
            const field =
              !choices || Array.isArray(choices)
                ? '<input name="' +
                  key +
                  '" value="' +
                  esc(value) +
                  '" ' +
                  (choices ? 'type="number" min="0" max="6"' : 'maxlength="64"') +
                  '>'
                : '<select name="' +
                  key +
                  '">' +
                  Object.entries(choices)
                    .map(
                      ([id, label]) =>
                        '<option value="' + id + '"' + (id === value ? ' selected' : '') + '>' + label + '</option>'
                    )
                    .join('') +
                  '</select>';
            return '<label>' + name + field + '</label>';
          })
          .join('') +
        '</details>'
    )
    .join('');
  const shop = settings.equipment === 'purchase';
  const loadout =
    settings.equipment === 'none'
      ? ''
      : '<div class="loadout stack"><strong>Starting equipment · ' +
        settings.loadout.length +
        '/2' +
        (shop ? ' · ' + price(settings) + ' / ' + account.stash + ' supplies' : '') +
        '</strong>' +
        Object.entries(items)
          .filter(([, v]) => v.price && Boolean(v.exclusive) === shop)
          .map(([k, v]) => {
            const count = settings.loadout.filter((i) => i === k).length;
            return (
              '<div class="row">' +
              icon(k) +
              v.name +
              (shop ? ' · ' + v.price : '') +
              btn('−', 'remove', k, 'end', !count, 'Remove ' + v.name) +
              count +
              btn(
                '+',
                'add',
                k,
                '',
                settings.loadout.length >= 2 || (shop && price(settings) + v.price > account.stash),
                'Add ' + v.name
              ) +
              '</div><small class="muted">' +
              v.effect +
              '</small>'
            );
          })
          .join('') +
        '</div>';
  setup.innerHTML =
    '<div class="row">' +
    catalogue +
    home +
    (resume() ? btn('Resume expedition', 'resume', '', 'end') : '') +
    '</div>' +
    '<div class="stack"><span class="eyebrow">Hell Prom · 3D exploration</span><h1>' + esc(title) + '</h1>' +
    (art?.mapExits
      ? '<p class="muted">Select an arrow to travel between rooms. Choose Scout first to peek inside.</p></div>'
      : art
        ? '<p class="muted">Select a door or an outward triangle to enter. Choose Scout first to peek inside.</p></div>'
        : '<p class="muted">Walk through the school at your own pace. Select a door to enter or an eye to scout.</p></div>') +
    '<div class="row">' +
    btn('Start expedition', 'start', '', 'primary', price(settings) > account.stash) +
    btn('Reset Preset', 'reset') +
    btn('Copy Experiment Link', 'copy') +
    '</div>' +
    '<div class="stack"><h3>Party</h3><div class="row">' +
    settings.party.map((id) => portrait(id) + characters[id].name).join('') +
    '</div></div><div class="options">' +
    controls +
    '</div>' +
    loadout;
}
setup.onchange = (e) => {
  const field = e.target;
  const value = field.value;
  if (field.name === 'equipment') settings.loadout = [];
  settings = configure({ ...settings, [field.name]: value });
  prepare();
};
function effect(e) {
  return [
    e.supplies && '+' + (e.supplies + game.stat('supplies')) + ' supplies',
    e.heal && '+' + Math.max(0, e.heal + game.stat('healing')) + ' HP',
    e.item && '+' + e.amount + ' ' + items[e.item].name,
    e.scout && '+' + e.scout + ' scouting',
    e.shortcut && 'Open shortcut',
    e.adjacent && 'Reveal adjacent rooms',
    e.relic && 'One relic',
  ]
    .filter(Boolean)
    .join(' · ');
}
function options(list, action) {
  return list
    .map((o, choice) => {
      if (!game.available(o)) return '';
      const needs = game.need(o),
        cost = o.requirement?.items;
      const details = [
        effect(o.effects),
        needs && 'Needs ' + needs,
        cost?.map((k) => items[k].name + ' ×' + (game.run.inventory[k] || 0)).join(' or '),
      ]
        .filter(Boolean)
        .join(' · ');
      return (
        '<div class="choice">' +
        (cost ? '<strong>' + o.label + '</strong>' : act(o.label, { ...action, choice }, '', !!needs)) +
        (details ? '<small>' + details + '</small>' : '') +
        (cost
          ? cost
              .filter((k) => game.run.inventory[k])
              .map((item) => act('Use ' + items[item].name, { ...action, choice, item }, 'primary'))
              .join('')
          : '') +
        '</div>'
      );
    })
    .join('');
}
function decorateReward(button, { reward, needs }) {
  const e = reward.effects;
  const symbol = e.item || (e.heal ? 'heart' : e.supplies ? 'supplies' : 'scout');
  const gain = document.createElement('span');
  gain.className = 'reward';
  const label = e.heal && game.run.hp === game.maxHP ? 'Already at full HP' : effect(e);
  gain.innerHTML = icon(symbol) + esc(label) + (needs ? ' · Needs ' + esc(needs) : '');
  button.disabled = !!needs;
  button.append(gain);
}
const dialogue = mountDialogue(
  $('#dialogue'),
  main,
  (action, value) => respond(action, value).catch(error),
  decorateReward
);

async function respond(action, value) {
  if (busy || !story) return;
  const result = advanceRoom(story, action, value);
  if (!result) return;
  try {
    if (!story.dialogue) {
      await play(result);
      $('canvas').focus({ preventScroll: true });
    } else {
      busy = true;
      await save(game, story.dialogue);
      dialogue.update(story);
    }
  } catch (err) {
    story = roomDialogue(game, session.dialogue);
    dialogue.update(story, { restore: true });
    throw err;
  } finally {
    busy = false;
  }
}

function decision() {
  if (!game.fighting) return '';
  const room = game.encounter;
  const boss = room.kind === 'boss';
  const stats = encounters[room.kind];
  const info = [
    !art && !riso && (tapeLook ? night.roomName(game.current, room.name) : room.name),
    riso ? '<b>' + foeData.foes[foeData.foeFor(room, game.w.layout, game.run.act)].name + '</b>' : tapeLook ? '<b>' + night.foeFor(room).name + '</b>' : icon('heart') + ' −' + game.damage(room.kind),
    stats.supplies && icon('supplies') + ' +' + (stats.supplies + game.stat('supplies')),
    stats.relic && icon('relic'),
  ]
    .filter(Boolean)
    .join(' ');
  return (
    '<section class="encounter"><div class="info">' +
    info +
    '</div><div class="row">' +
    act(cardsMech ? 'Deal them in' : riso || tapeLook ? 'Roll for it' : 'Resolve fight', { type: boss ? 'resolve-boss' : 'resolve', choice: 0 }) +
    '</div></section>'
  );
}
function drawHUD() {
  const { w, s, run } = game;
  const showScout = s.knowledge === 'scouting' && !game.layouts[w.layout].hub;
  const noScout = w.charges < game.scoutCost || !game.doors.some((d) => game.scoutable(d).length);
  const inventory = Object.entries(run.inventory)
    .filter(([, n]) => n > 0)
    .map(([key, n]) => btn(icon(key) + items[key].name + ' ×' + n, 'item', key, 'tool'))
    .join('');
  hud.innerHTML =
    '<div class="top"><div class="faces">' +
    s.party.map(portrait).join('') +
    '</div><div class="stats">' +
    (art ? '<span class="badge hp"><span class="sr-only">Party HP </span>' : '<span class="badge hp" title="Party HP">') +
    icon('heart') +
    run.hp +
    '/' +
    game.maxHP +
    '</span>' +
    (showScout
      ? btn(
          icon('scout') + w.charges,
          'scout',
          '',
          '',
          !!run.pending || noScout,
          scouting ? 'Cancel scouting' : 'Scout a door'
        )
      : '') +
    (art ? '<span class="badge supplies"><span class="sr-only">Unbanked supplies </span>' : '<span class="badge supplies" title="Unbanked supplies">') +
    icon('supplies') +
    run.supplies +
    '</span>' +
    (game.limit
      ? btn(
          icon('steps') + w.movement + '/' + game.limit,
          'rest',
          '',
          '',
          !!run.pending || w.movement === game.limit,
          'Refresh movement'
        )
      : '') +
    '</div>' +
    btn(icon('menu'), 'menu', '', 'end', false, 'Expedition menu') +
    '</div>' +
    (scouting
      ? '<p class="hint">Choose a door to scout · ' +
        game.scoutCost +
        ' charge' +
        (game.scoutCost > 1 ? 's' : '') +
        '</p>'
      : '') +
    (run.pending
      ? decision()
      : '<div class="bottom">' +
        (art ? '' : '<div class="location"><span class="eyebrow">' +
          (tapeLook ? night.wingName(game.layouts[w.layout].name) : game.layouts[w.layout].name) + '</span><strong>' + (tapeLook ? night.roomName(game.current, game.encounter.name) : game.encounter.name) + '</strong></div>') +
        '<div class="inventory row">' +
        inventory +
        (highlight ? btn('Clear highlight', 'highlight') : '') +
        '</div>' +
        (game.doors.length && game.doors.every((d) => d.to === 'bell') ? act('Face the boss', { type: 'boss' }, 'primary') : '') +
        (tapeLoop ? '' : '<div class="row controls end">' +
          btn(icon('minus'), 'out', '', '', false, 'Zoom out') +
          btn(icon('center'), 'center', '', '', false, 'Recenter map') +
          btn(icon('plus'), 'in', '', '', false, 'Zoom in') +
          btn(icon('deck'), 'overview', '', '', false, 'School overview') +
          '</div>') +
        '</div>');
  if (art && run.status === 'cleared') {
    // The carried balance resets when each wing is banked.
    show(
      tapeLook ? 'End of tape · Night one' : 'Expedition cleared',
      '<p>retrieved ' + run.metrics.supplies + ' supplies</p>' +
        btn('Restart Same Scenario', 'restart') +
        link('./experiments.html', 'Back to experiments'),
      false
    );
  } else if (run.status !== 'playing' && tapeLook && !night.finished()) {
    // Experiment 2: a cleared wing is the end of a tape, not of the game, and dying does not take.
  } else if (run.status !== 'playing') {
    show(
      riso ? (run.status === 'cleared' ? 'You got out. It is tomorrow, which is to say tonight.' : 'Lights out') : tapeLook ? 'End of tape · Night ' + night.nightWord() : run.status === 'cleared' ? 'Expedition cleared' : 'Expedition ended',
      Object.entries(run.metrics)
        .map(
          ([key, n]) =>
            '<div class="row">' + key[0].toUpperCase() + key.slice(1) + '<b class="end">' + n + '</b></div>'
        )
        .join('') +
        btn('Copy summary', 'summary') +
        btn(riso ? 'Enrol again' : 'Restart Same Scenario', 'restart', '', riso ? 'primary' : '') +
        catalogue,
      false
    );
  } else if (run.pending?.type === 'draft') {
    show(
      'Choose a curse',
      run.draft
        .map(
          (c) =>
            act('Choose ' + curses[c].name, { type: 'next-act', curse: c }) +
            '<small>' +
            curses[c].description +
            '</small>'
        )
        .join(''),
      false
    );
  } else if (run.pending?.type === 'transition')
    show('Wing cleared', act('Continue to next act', { type: 'next-act' }), false);
}
function menu() {
  show(
    title,
    '<p>' +
      game.layouts[game.w.layout].name +
      ' · ' +
      game.encounter.name +
      '</p>' +
      '<small>Tap the floor to walk. Select ' + (art?.mapExits ? 'an arrow' : art ? 'a door or triangle' : 'a door') +
      ' to enter. Drag to pan, pinch or scroll to zoom.</small>' +
      [...game.run.relics.map((k) => relics[k]), ...game.run.curses.map((k) => curses[k])]
        .map((v) => '<small>' + v.name + ' · ' + v.description + '</small>')
        .join('') +
      btn(stage.audio.enabled ? 'Sound on' : 'Sound off', 'sound') +
      btn(riso ? 'Start tonight again' : tapeLoop ? 'Restart from intro' : 'Restart Same Scenario', 'restart') +
      (riso ? btn('Reset to the first night', 'forget') : '') +
      btn('Copy Experiment Link', 'copy') +
      btn('Tune preset', 'tune') +
      catalogue +
      home
  );
}
function detail(id) {
  const r = game.school[id],
    cleared = game.w.cleared.includes(id);
  const accessible = game.doors.filter((d) => d.to === id);
  const hidden = game.run.curses.includes('fog') && !cleared;
  show(
    r.name,
    (cleared
      ? act('Move here', { type: 'move', room: id })
      : '<p>' +
        encounters[r.kind].name +
        (game.damage(r.kind) ? (riso ? ' · ' + foeData.foes[foeData.foeFor(r, game.w.layout, game.run.act)].name : ' · −' + game.damage(r.kind) + ' HP') : '') +
        '</p>' +
        accessible
          .map((d) => act('Enter from ' + game.school[d.from].name, { type: 'enter', door: d.id }))
          .join('')) +
      (!hidden
        ? game
            .features(id)
            .map((o) =>
              cleared
                ? btn(o.name, 'feature', id + '/' + o.id)
                : '<small>' +
                  o.name +
                  ' · ' +
                  o.options
                    .filter((v) => game.available(v))
                    .map((v) => effect(v.effects))
                    .join(' / ') +
                  '</small>'
            )
            .join('')
        : '')
  );
}
function useProp(value, feature, preferred) {
  panel.close();
  const [room, id] = value.split('/');
  const blocked = (symbol, text) => stage.floatFeature(value, symbol, text, true);
  if (!game.w.cleared.includes(room)) return blocked('lock', 'Clear room first');
  const choice = feature.options.findIndex(o => game.available(o));
  const option = feature.options[choice];
  const costs = option.requirement?.items ?? [];
  const item = game.featureItem(costs, preferred);
  if (costs.length && !item) {
    return blocked(costs[0], 'Needs ' + costs.map(k => items[k].name).join(' or '));
  }
  const route = game.route(room, feature.at);
  if (!route || route.cost > game.w.movement) return blocked('steps', 'Move closer');
  play({ type: 'interact', room, feature: id, choice, item }, option.effects).catch(error);
}

function object(value, preferred = highlight) {
  const [room, id] = value.split('/');
  const f = game.features(room).find((o) => o.id === id);
  if (!f) return;
  if (game.directFeatures) return useProp(value, f, preferred);
  if (!game.w.cleared.includes(room)) return detail(room);
  const route = game.route(room, f.at);
  const move = game.limit && route?.cost;
  const content = move
    ? act(
        'Move to feature',
        { type: 'move', room, cell: f.at, inspect: value },
        'primary',
        route.cost > game.w.movement
      ) +
      '<small>' +
      route.cost +
      ' movement points</small>'
    : options(f.options, { type: 'interact', room, feature: id });
  show(f.name, '<p>' + game.school[room].name + '</p>' + content);
}
function inventory(key) {
  const uses = [];
  for (const room of Object.keys(game.school))
    if (game.known(room) && (!game.directFeatures || game.w.cleared.includes(room))) {
      for (const f of game.features(room))
        if (f.options.some((o) => o.requirement?.items?.includes(key)))
          uses.push(btn(game.school[room].name + ' · ' + f.name, 'feature', room + '/' + f.id));
    }
  const item = items[key];
  show(
    item.name + ' ×' + game.run.inventory[key],
    (item.effect ? '<p>' + item.effect + '</p>' : '') +
      (item.heal || (item.charges && game.s.knowledge === 'scouting')
        ? act('Use ' + item.name, { type: 'item', item: key })
        : '') +
      uses.join('') +
      (uses.length ? btn('Highlight on map', 'highlight', key, 'primary') : '')
  );
  for (const button of panel.querySelectorAll('[data-op="feature"]')) button.dataset.item = key;
}

function ensureStage() {
  if (stage) return;
  try {
    stage = new Stage($('canvas'), markers, (a) => play(a).catch(error), art, (id) => {
      if (!scouting && !busy) detail(id);
    });
  } catch (cause) {
    throw new Error('Isometric Rooms needs WebGL 2. Enable hardware acceleration or try another browser.', {cause});
  }
}
async function update(action) {
  main.hidden = false;
  setup.hidden = true;
  panel.close();
  main.inert = busy = true;
  hud.querySelector('.encounter')?.remove();
  try {
    crossing?.onRoom();
    const savedVisit = tapeLoop && !tapeDeck.state.title && session?.upsideDown;
    if (!savedVisit || !(await crossing.resume(savedVisit))) {
      await stage.present(game, { scouting, highlight, action });
    }
    drawHUD();
    controls?.refresh();
  } catch (err) {
    if (!art?.RoomLoadError || !(err instanceof art.RoomLoadError)) throw err;
    show('Room artwork unavailable', '<p>Your progress is saved.</p>' + btn('Retry', 'retry-art', '', 'primary'), false);
    return;
  } finally {
    busy = false;
    main.inert = false;
  }
  story = riso || tapeLook ? null : roomDialogue(game, session.dialogue);
  if (story) $('.dialogue-room').textContent = game.encounter.name;
  dialogue.update(story, { restore: !!session.dialogue });
  if (riso) afterUpdate().catch(error);
  if (tapeLook) night.after().catch(error);
}
// SCHOOL DRAFT 1 has no trio in the party, so room events are narrated to
// the manikin and resolve through the same reward indices.
const eventLines = {
  nurse: 'Four cots with hospital corners. Three are empty. The chart on the fourth has your name on it, in your handwriting.',
  library: 'A 1996 yearbook lies open. You are in the back row of every photo. You were not there a moment ago.',
  music: 'A tape deck clicks on by itself. The voice on the tape is yours. It is asking somebody to prom.',
  science: 'A scale model of the school sits under glass. A very small you is walking its halls, slightly ahead of you.',
  pool: 'The water is perfectly still. Your reflection waves first.',
};
// What the riso school does once the room has been drawn: the night's
// opening and closing cards, the table after each bell, and the dance.
async function afterUpdate() {
  if (social.busy()) return;
  const { run } = game;
  if (run.status === 'dead') return social.wake();
  if (run.status === 'cleared') return social.epilogue();
  if (run.pending?.type === 'transition') return social.swag(run.act);
  const wing = game.layouts[game.w.layout];
  await social.welcome(wing);
  await roomEvent();
  await social.confront(game.current);
  await social.curtain(game.current);
  if (wing.finale && game.current === 'dance' && !game.run.pending && !social.danced()) await social.dance();
}
async function roomEvent() {
  if (game.run.pending?.type !== 'entrance' || game.fighting || game.run.status !== 'playing') return;
  const options = game.choices().map((c, i) => ({ c, i })).filter(({ c }) => game.available(c) && !game.need(c));
  if (!options.length) return;
  const gain = (e = {}) => [e.heal && '+' + e.heal + ' HP', e.supplies && '+' + e.supplies + ' supplies', e.item && '+1 ' + items[e.item].name,
    e.scout && '+' + e.scout + ' scouting', e.reveal && 'reveal nearby rooms'].filter(Boolean).join(' · ');
  const pick = await social.event(game.encounter.name, (eventLines[game.current] ?? school.eventLines[game.current]) ?? 'Something in this room has been waiting since 1996.',
    options.map(({ c }) => c.label + (gain(c.effects) ? '  ·  ' + gain(c.effects) : '')));
  const room = game.current;
  await play({ type: 'resolve', choice: options[pick].i });
  await social.luck(room);
}
async function launch(mode) {
  if (busy) return;
  ensureStage();
  if (mode === 'resume' && resume()) {
    const r = structuredClone(session.run);
    r.settings = configure(r.settings);
    game = new Expedition(r, account, layoutsFor(r.settings.seed));
    if (tapeLoop) night.rememberRooms(game);
  } else {
    const restart = mode === 'restart';
    if (
      session?.run?.status === 'playing' &&
      !confirm(restart ? 'Restart this expedition from the lobby?' : 'Replace the active experiment expedition?')
    )
      return prepare();
    // Every new night at the riso school is laid out from a new seed.
    const seed = school?.newSeed();
    const from = restart ? game.s : settings;
    if (tapeLoop) { crossing.reset(); night.newRun(); }
    const using = tapeLoop ? { ...from, layout: Object.keys(night.layouts())[0], length: 'wing' }
      : seed ? { ...from, seed } : from;
    const next = restart
      ? begin(using, account, game.run.startingScoutingBonus, game.run.practice || !!price(game.s), layoutsFor(seed))
      : begin(using, account, bonus, false, layoutsFor(seed));
    await save(next);
    game = next;
    social?.newRun(next.s.seed);
    if (cardsMech) night?.newRun();
  }
  scouting = false;
  highlight = '';
  history.replaceState(null, '', '?resume=1');
  await update('restart');
}
// Use committed deltas so caps, relic bonuses and exhausted relic pools
// are reflected in the feedback, even when a feature has multiple effects.
function showReward(action, reward, next) {
  const value = action.room + '/' + action.feature;
  const show = (symbol, label) => stage.floatFeature(value, symbol, label);
  if (reward.item) {
    const label = items[reward.item].name;
    return show(reward.item, action.item === reward.item ? label + ' recovered' : '+' + reward.amount + ' ' + label);
  }
  if (reward.shortcut) return show('unlock', 'Shortcut open');
  if (reward.adjacent) {
    const count = next.w.scouted.length - game.w.scouted.length;
    return show('scout', count ? '+' + count + (count === 1 ? ' room' : ' rooms') : 'Area scanned');
  }
  if (reward.scout) return show('scout', '+' + (next.w.charges - game.w.charges) + ' scouting');
  if (reward.relic && next.run.relics.length > game.run.relics.length) {
    return show('relic', relics[next.run.relics.at(-1)].name);
  }
  const supplies = next.run.supplies - game.run.supplies;
  const hp = next.run.hp - game.run.hp;
  const gains = [];
  if (supplies) gains.push('+' + supplies + (supplies === 1 ? ' supply' : ' supplies'));
  if (hp) gains.push('+' + hp + ' HP');
  show(supplies ? 'supplies' : 'heart', gains.join(' · ') || 'Full HP');
}

async function play(action, reward) {
  if (busy || (tapeLoop && night.isBusy())) return;
  if (crossing?.active) {
    if (action.type === 'move' && action.point) {
      main.inert = busy = true;
      try {
        await crossing.move(action);
      } finally {
        main.inert = busy = false;
      }
    }
    return;
  }
  let fought = null;
  if ((riso || tapeLook) && !action.diced && ['resolve', 'resolve-boss'].includes(action.type) && game.fighting) {
    if (tapeLook && night.isBusy()) return;
    action = await diceFight(action);
    fought = lastFight;
  }
  const boss = action.type === 'boss' ||
    (action.type === 'enter' && game.doors.some(d => d.id === action.door && d.to === 'bell'));
  if (tapeLook && ['enter', 'boss'].includes(action.type) && !action.asked) {
    if (night.isBusy()) return;
    if (!(await night.leave())) return;
    if (boss && !(await night.bossDoor())) return;
    action = { ...action, asked: true };
  }
  if (art && boss) {
    show('Boss encounter',
      '<p>Something wicked stirs behind this door - are you sure you wish to enter?</p>' +
      '<div class="row">' + btn('Cancel', 'close') +
      btn(icon('crown') + 'Enter', 'confirm-boss', JSON.stringify(action), 'primary') + '</div>');
    return;
  }
  const out = await commitPlay(action, reward);
  // Whatever you have just beaten is still on the floor, and might be worth a look.
  if (riso && fought?.won && fought.kind !== 'boss' && game.run.status === 'playing') await social.remains(fought.id);
  if (tapeLook && fought && game.run.status === 'playing') await night.afterFight(fought.room, fought.won);
  return out;
}

async function commitPlay(action, reward) {
  stage.audio.unlock();
  const next = game.step(action);
  busy = true;
  try {
    await save(next);
  } finally {
    busy = false;
  }
  // The old marker still holds the painted anchor until update rebuilds the room.
  if (reward) showReward(action, reward, next);
  game = next;
  scouting = false;
  if (['interact', 'item', 'next-act'].includes(action.type)) highlight = '';
  await update(action.type);
  if (action.inspect) object(action.inspect);
}
// SCHOOL DRAFT 1 residents talk through their own overlay and write
// straight to the live run, then save and redraw like any other action.
const social = riso ? await import('./riso-social.mjs') : null;
const foeData = riso ? await import('./riso-foes.mjs') : null;
// Experiment 2's first night: its own people, rooms and voices over the same rules.
const night = tapeLook ? await import('./tape-night.mjs') : null;
const crossing = tapeLoop ? (await import('./tape-crossing.mjs')).crossings({
  game: () => game, stage: () => stage, night, save: () => save(game, session?.dialogue), error,
}) : null;
// The static Pages entry opts in. A missing build marker always ships without the menu.
const controls = tapeLoop && document.documentElement.dataset.build === 'non-shipping'
  ? (await import('./tape-cheats.mjs')).install({
      game: () => game,
      night,
      save: () => save(game, session?.dialogue),
      redraw: () => update('social'),
      // Rebuild pickups without closing a panel or advancing a scene.
      refreshRoom: () => !crossing.active && stage.present(game, { scouting, highlight, action: 'social' }),
      error,
    })
  : null;
night?.setup({
  controls,
  saved: session?.night,
  crossing,
  hp: () => game.run.hp,
  maxHP: () => game.maxHP,
  setHP: (n) => {
    if (controls?.god && game.run.status === 'playing' && n < game.run.hp) return;
    game.run.hp = Math.max(0, Math.min(game.maxHP, n));
  },
  heal: (n) => game.heal(n),
  supply: (n) => game.supply(n),
  supplies: () => game.run.supplies,
  spend: (n) => { game.run.supplies = Math.max(0, game.run.supplies - n); },
  game: () => game,
  play: (action) => play(action),
  commit: async () => { await save(game, session?.dialogue); await update('social'); },
  // Draw the school again from scratch, as when the title gives way to the game.
  fresh: () => update('restart'),
  // A new tape: the same people and dice, a different wing outside the door.
  begin: async (layout, carry = false) => {
    if (tapeLoop) {
      settings = configure({ ...game.s, layout, seed: night.state().floorId, length: 'wing' });
      const next = begin(settings, account, bonus, true, layoutsFor());
      if (carry) {
        for (const key of ['hp', 'supplies', 'inventory', 'relics', 'metrics']) next.run[key] = game.run[key];
      }
      await save(next);
      game = next;
      scouting = false;
      highlight = '';
      const nextFloor = carry && night.state().night > 1;
      return update(nextFloor ? 'next-floor' : 'restart');
    }
    settings = configure({ ...game.s, layout, seed: layout === 'field' ? 'second-bell' : layout === 'east' ? 'third-bell' : 'first-bell' });
    const next = begin(settings, account, bonus, false, layoutsFor());
    await save(next);
    game = next;
    await update('restart');
  },
  get auto() { return !!window.__auto; },
});
if (tapeLook) { window.__game = () => game; window.__redraw = () => update('restart'); }
social?.setup({
  hp: () => game.run.hp,
  maxHP: () => game.maxHP,
  setHP: (n) => { game.run.hp = Math.max(0, Math.min(game.maxHP, n)); },
  heal: (n) => game.heal(n),
  supply: (n) => game.supply(n),
  supplies: () => game.run.supplies,
  spend: (n) => { game.run.supplies = Math.max(0, game.run.supplies - n); },
  act: () => game.run.act,
  game: () => game,
  commit: async () => { await save(game, session?.dialogue); await update('social'); },
  get auto() { return !!window.__auto; },
});
if (riso) {
  window.__talk = (id) => social.talk(id);
  window.__fight = (id) => social.battle(foeData.foes[id], './assets/isometric/riso/foes/' + id + '.webp', game.run.act);
  window.__yearbook = () => social.yearbook();
  window.__social = social;
  window.__school = school;
  window.__game = () => game;
  window.__redraw = () => update('restart');
  window.__openAll = async () => { const ids = Object.keys(game.plan); game.w.visited = ids.filter((i) => i !== 'bell'); game.w.cleared = [...game.w.visited]; game.w.scouted = ['bell']; game.run.pending = null; await update('restart'); };
  window.__skip = async (act) => { game.run.act = act; game.run.wing = null; game.run.pending = null; game = new Expedition(game.run, account, game.layouts); await save(game); await update('restart'); };
  window.__dbg = () => ({ room: game.current, pending: game.run.pending, fighting: game.fighting, status: game.run.status, act: game.run.act, hp: game.run.hp,
    choices: game.choices().map((c) => [c.label, game.available(c), game.need(c)]) });
}
// Room fights are settled with dice. The expedition still charges its flat
// toll when the fight resolves, so the dice result is set one toll high.
let lastFight = null;
async function diceFight(action) {
  const room = game.encounter;
  if (tapeLook) {
    const result = await night.battle(night.foeFor(room), { kind: room.kind });
    lastFight = { room, won: result.won, kind: room.kind };
    const toll = game.damage(room.kind);
    game.run.hp = result.won ? result.hp + toll : toll;
    return { ...action, diced: true };
  }
  const id = foeData.foeFor(room, game.w.layout, game.run.act);
  const result = await social.battle(foeData.foes[id], './assets/isometric/riso/foes/' + id + '.webp', game.run.act, { kind: room.kind, id });
  lastFight = { id, won: result.won, kind: foeData.foes[id].kind };
  const toll = game.damage(room.kind);
  game.run.hp = result.won ? result.hp + toll : toll;
  return { ...action, diced: true };
}
markers.onclick = (e) => {
  const b = e.target.closest('button');
  if (!b || busy || (tapeLoop && night.isBusy())) return;
  if (b.classList.contains('map-door')) {
    if (b.disabled) return;
    if (b.classList.contains('return-pin')) return crossing.leave();
    const action = b.dataset.move
      ? JSON.parse(b.dataset.move)
      : { type: scouting ? 'scout' : 'enter', door: b.dataset.value };
    play(action).catch(error);
  } else {
    if (scouting) return;
    if (b.classList.contains('light-pin')) (crossing ?? tapeDeck).flip(b.dataset.value);
    else if (b.classList.contains('cast-pin')) night?.talk(b.dataset.value);
    else if (b.classList.contains('beat-pin')) night?.touch(b.dataset.value);
    else if (b.classList.contains('resident-pin')) social?.talk(b.dataset.value);
    else if (b.classList.contains('gamble-pin')) social?.gamble(b.dataset.value);
    else if (b.classList.contains('feature-pin')) object(b.dataset.value);
    else detail(b.dataset.value);
  }
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-op]');
  if (!b || busy) return;
  const { op, value } = b.dataset;
  try {
    switch (op) {
      case 'close':
        panel.close();
        break;
      case 'add':
        settings.loadout.push(value);
        prepare();
        break;
      case 'remove':
        settings.loadout.splice(settings.loadout.indexOf(value), 1);
        prepare();
        break;
      case 'reset':
        settings = configure(risoLook ? { length: 'three' } : undefined);
        bonus = undefined;
        prepare();
        break;
      case 'start':
      case 'restart':
      case 'resume':
        await launch(op);
        break;
      case 'forget':
        show('Reset to the first night?',
          '<p>Everyone forgets you. Every night so far, everything you were given and tonight’s run are erased, and you enrol for the first time. This cannot be undone.</p>' +
          '<div class="row">' + btn('Cancel', 'menu') + btn('Reset everything', 'forget-yes', '', 'primary') + '</div>');
        break;
      case 'forget-yes':
        social.forget();
        await launch('restart');
        break;
      case 'tune':
        settings = structuredClone(game.s);
        bonus = game.run.startingScoutingBonus;
        prepare();
        break;
      case 'retry-art':
        await update('restart');
        break;
      case 'confirm-boss':
        await commitPlay(JSON.parse(value));
        break;
      case 'act':
        await play(JSON.parse(value));
        break;
      case 'rest':
        await play({ type: 'rest' });
        break;
      case 'menu':
        menu();
        break;
      case 'sound':
        stage.audio.enabled = !stage.audio.enabled;
        menu();
        break;
      case 'scout':
        scouting = !scouting;
        await update();
        break;
      case 'copy':
        await copy(share());
        break;
      case 'summary':
        await copy(JSON.stringify({ settings: game.s, status: game.run.status, ...game.run.metrics }, null, 2));
        break;
      case 'item':
        inventory(value);
        break;
      case 'feature':
        object(value, b.dataset.item);
        break;
      case 'highlight':
        highlight = value;
        await update(value ? 'overview' : 'center');
        break;
      case 'overview':
        stage.focus({ overview: true });
        break;
      case 'center':
        stage.zoom = 0;
        stage.focus();
        break;
      case 'in':
      case 'out':
        stage.magnify(op === 'in' ? 0.25 : -0.25);
        break;
    }
  } catch (err) {
    error(err);
  }
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && scouting && !busy) {
    scouting = false;
    update();
  }
});
addEventListener('storage', (e) => {
  if (e.key === sessionKey) location.reload();
});
try {
  if (params.has('setup') || (params.get('preset') === 'floor' && !params.has('play'))) prepare();
  else if (!tapeLoop && params.has('resume') && !resume()) prepare();
  else await launch(!params.has('play') && resume() ? 'resume' : 'start');
} catch (e) {
  prepare();
  error(e);
}
