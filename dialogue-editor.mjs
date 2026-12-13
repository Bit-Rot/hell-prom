import {combatDialogue, dialogueScenes} from './dialogue-scenes.mjs';
import {currentDialogue, dialogueAction, dialogueCandidates, dialogueMatches,
  dialogueSounds, enterDialogue, expressions, portraitPath} from './dialogue.mjs';
import {applyDialogueEdits, makeDialogueEdits} from './dialogue-edits.mjs';
import {mountDialoguePublisher} from './dialogue-publish-ui.mjs';
import {eventsById} from './content.mjs';
import {encounters, foes} from './encounters.mjs';
import {seededRandom} from './game.mjs';
import {GameplayTags} from './gameplay-tags.mjs';
import {partyTraitTags, playableCharacters, playableIds} from './roster.mjs';

const $ = id => document.getElementById(id);
const triggers = {opening:'Run opening', camp:'Campsite', battle:'Before combat', victory:'After victory'};
const beatTypes = {line:'Dialogue line', narration:'Narration', branch:'Conditional branch',
  choice:'Player choice', grant:'Grant a run tag', end:'End scene'};
const conditionTypes = {party:'Party member', runTag:'Run tag', permanentTag:'Permanent tag'};
const nameOf = id => playableCharacters[id]?.name ?? foes[id]?.name ?? id;
const title = id => id.replace(/^camp-/, '').replaceAll('-', ' ').replace(/^./, char => char.toUpperCase());
const commaList = value => value.split(',').map(item => item.trim()).filter(Boolean);
const storageKey = 'hell-prom.dialogue-studio.draft.1';
let base = {scenes:dialogueScenes, combatDialogue};
let draft = structuredClone(base);
let library = 'scene';
let selected = 'run-opening';
let validationTimer;
let preview;
let loadProblem = '';

const updatePublisher = mountDialoguePublisher({
  getEdits:saveDraft,
  acceptPublished({scenes, combatDialogue:remarks}) {
    base = {scenes, combatDialogue:remarks};
    draft = structuredClone(base);
    loadProblem = '';
    if (!activeScene() && library === 'scene') selected = base.scenes[0].id;
    selectEntry(library, selected);
  },
});
try {
  const saved = localStorage.getItem(storageKey);
  if (saved) draft = applyDialogueEdits(base, JSON.parse(saved));
} catch (error) {
  loadProblem = error.message;
}

function el(tag, text, className = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action, label = '', disabled = false) {
  const node = el('button', text);
  node.type = 'button';
  node.disabled = disabled;
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', action);
  return node;
}

function labelField(label, control) {
  const row = el('label', label);
  row.append(control);
  return row;
}

function field(label, value, update, {textarea = false, ...attributes} = {}) {
  const node = el(textarea ? 'textarea' : 'input');
  if (textarea) node.rows = 2;
  for (const [key, content] of Object.entries(attributes)) node.setAttribute(key, content);
  node.value = value ?? '';
  node.addEventListener('input', () => { update(node.value); changed(); });
  return labelField(label, node);
}

function select(label, value, options, update, disabled = false) {
  const node = el('select');
  for (const [key, display] of options) {
    const option = el('option', display);
    option.value = key;
    node.append(option);
  }
  node.value = value ?? '';
  node.disabled = disabled;
  node.addEventListener('change', () => { update(node.value); changed(); });
  return labelField(label, node);
}

function group(className, ...children) {
  const node = el('div', undefined, className);
  node.append(...children);
  return node;
}

const heading = (text, ...actions) => group('section-head', el('h3', text), ...actions);
const hint = text => el('p', text, 'hint');
const castIds = scene => [...(scene.cast.left ?? []), ...(scene.cast.right ?? [])];
const activeScene = () => draft.scenes.find(scene => scene.id === selected);
const withText = {textarea:true};
const withTags = {list:'tag-suggestions'};

function optional(object, key, value) {
  if (value === '') delete object[key];
  else object[key] = value;
}

function structure(change) {
  change();
  renderEditor();
  renderLibrary();
  changed();
}

function changed() {
  clearTimeout(validationTimer);
  $('draft-status').textContent = 'Checking draft…';
  validationTimer = setTimeout(saveDraft, 120);
}

function showProblem(message = '') {
  const node = $('draft-error');
  node.textContent = message;
  node.hidden = !message;
}

function saveDraft() {
  const edits = makeDialogueEdits(base, draft);
  const count = edits.scenes.length + edits.combat.length;
  renderDraftActions(edits);
  try {
    applyDialogueEdits(base, edits);
    $('export-edits').disabled = !count;
    updatePublisher(edits);
    $('run-preview').disabled = false;
    $('preview-selected').disabled = false;
    showProblem();
    try {
      if (loadProblem) throw new Error('The saved draft needs recovery.');
      if (count) localStorage.setItem(storageKey, JSON.stringify(edits));
      else localStorage.removeItem(storageKey);
      $('draft-status').textContent = count ? count + (count === 1 ? ' draft item saved' : ' draft items saved') : 'Published catalogue';
    } catch {
      $('draft-status').textContent = 'Draft in memory. Export to keep it.';
    }
    return edits;
  } catch (error) {
    $('draft-status').textContent = 'Draft needs attention';
    $('export-edits').disabled = true;
    updatePublisher(null);
    $('run-preview').disabled = true;
    $('preview-selected').disabled = true;
    showProblem(error.message);
  }
}

function listButtons(items, index, description, remove = false, last = items.length - 1) {
  const move = offset => () => structure(() => {
    const other = index + offset;
    [items[other], items[index]] = [items[index], items[other]];
  });
  const row = group('order-controls',
    button('↑', move(-1), 'Move ' + description + ' up', index === 0 || index > last),
    button('↓', move(1), 'Move ' + description + ' down', index >= last));
  if (remove) row.append(button('Remove', () => structure(() => items.splice(index, 1)), 'Remove ' + description));
  return row;
}

function conditions(owner) {
  const node = group('conditions', heading('Conditions', button('Add condition', () => structure(() => {
    (owner.when ??= []).push({runTag:''});
  }))));
  if (!owner.when?.length) node.append(hint('Always matches.'));
  for (const [index, condition] of (owner.when ?? []).entries()) {
    const [kind, value] = Object.entries(condition)[0];
    node.append(group('condition',
      select('Condition', kind, Object.entries(conditionTypes), type => structure(() => {
        owner.when[index] = {[type]:type === 'party' ? playableIds[0] : ''};
      })),
      kind === 'party' ? select('Character', value, playableIds.map(id => [id, nameOf(id)]), id => { condition.party = id; }) :
        field('Tag', value, tag => { condition[kind] = tag.trim(); }, withTags),
      button('Remove', () => structure(() => {
        owner.when.splice(index, 1);
        if (!owner.when.length) delete owner.when;
      }), 'Remove condition ' + (index + 1)),
    ));
  }
  return node;
}

function nextId(prefix, items) {
  const ids = new Set(items.map(item => item.id));
  let index = 1;
  while (ids.has(prefix + '-' + index)) index++;
  return prefix + '-' + index;
}

function renderSegments(segments, scene) {
  const groupNode = el('div');
  for (const [index, segment] of segments.entries()) {
    const card = group('option-row', field(segments.length === 1 ? 'Text' : 'Text ' + (index + 1),
      segment.text, value => { segment.text = value; }, withText));
    const cues = el('details');
    const actorIds = castIds(scene);
    cues.append(el('summary', 'Staging cues'), group('fields',
      select('Focus', segment.focus === null ? 'none' : segment.focus,
        [['','Keep current focus'], ['none','Clear focus'], ...actorIds.map(id => [id, nameOf(id)])],
        value => optional(segment, 'focus', value === 'none' ? null : value)),
      field('Pause in milliseconds', segment.pause,
        value => optional(segment, 'pause', value === '' ? '' : Number(value)), {type:'number', min:'0', max:'5000'}),
      select('Sound', segment.sound, [['','No sound'], ...Object.keys(dialogueSounds).map(id => [id, title(id)])],
        value => optional(segment, 'sound', value)),
      ...actorIds.filter(id => playableIds.includes(id)).map(id =>
        select(nameOf(id) + ' expression', segment.expressions?.[id],
          [['','Keep expression'], ...expressions.map(value => [value, title(value)])], value => {
            if (value) (segment.expressions ??= {})[id] = value;
            else if (segment.expressions) {
              delete segment.expressions[id];
              if (!Object.keys(segment.expressions).length) delete segment.expressions;
            }
          })),
    ));
    card.append(cues);
    if (segments.length > 1) card.append(listButtons(segments, index, 'segment ' + (index + 1), true));
    groupNode.append(card);
  }
  groupNode.append(button('Add segment', () => structure(() => segments.push({text:''}))));
  return groupNode;
}

function destination(label, value, scene, beat, update, optionalRoute = false) {
  const targets = scene.beats.filter(item => item !== beat).map(item => [item.id, item.id]);
  if (optionalRoute) targets.unshift(['','Next beat']);
  return select(label, value, targets, update);
}

function renderRoutes(card, scene, beat) {
  const branch = beat.type === 'branch';
  const routes = branch ? beat.branches : beat.options;
  if (branch) card.append(hint('Checked top to bottom. The first match wins.'));
  for (const [index, route] of routes.entries()) {
    const fallback = branch && index === routes.length - 1;
    const label = branch ? 'rule ' + (index + 1) : route.id;
    const row = group('option-row', el('h4', fallback ? 'Fallback' : title(label)));
    if (!branch) row.append(field('Choice text', route.text, value => { route.text = value; }));
    if (!fallback) row.append(conditions(route), listButtons(routes, index, label, routes.length > 1,
      branch ? routes.length - 2 : routes.length - 1));
    row.append(destination('Go to beat', route.to, scene, beat, value => { route.to = value; }));
    card.append(row);
  }
  card.append(button(branch ? 'Add branch rule' : 'Add choice', () => structure(() => {
    const to = scene.beats.find(item => item !== beat)?.id ?? '';
    if (branch) routes.splice(-1, 0, {when:[{runTag:''}], to});
    else routes.push({id:nextId('choice', routes), text:'', to});
  })));
}

function renderBeat(scene, beat, index) {
  const card = group('beat', group('card-heading', el('h4', beatTypes[beat.type] + ' · ' + beat.id),
    listButtons(scene.beats, index, beat.id, scene.beats.length > 1)));
  if (beat.type === 'line') card.append(select('Speaker', beat.speaker, castIds(scene).map(id => [id, nameOf(id)]),
    id => { beat.speaker = id; }));
  if (beat.segments) {
    card.append(renderSegments(beat.segments, scene), button('Add random variant', () => structure(() => {
      beat.variants = [{id:'variant-1', segments:beat.segments}, {id:'variant-2', segments:[{text:''}]}];
      delete beat.segments;
    })));
  } else if (beat.variants) {
    for (const [position, variant] of beat.variants.entries()) {
      card.append(group('option-row', el('h4', variant.id), conditions(variant), renderSegments(variant.segments, scene),
        listButtons(beat.variants, position, variant.id, beat.variants.length > 1)));
    }
    card.append(button('Add random variant', () => structure(() => {
      beat.variants.push({id:nextId('variant', beat.variants), segments:[{text:''}]});
    })));
  }
  if (['choice','branch'].includes(beat.type)) renderRoutes(card, scene, beat);
  if (beat.type === 'grant') card.append(field('Run tag to grant', beat.tag, value => { beat.tag = value.trim(); }, withTags));
  if (['line','narration','grant'].includes(beat.type)) {
    card.append(destination('After this beat', beat.next, scene, beat, value => optional(beat, 'next', value), true));
  }
  return card;
}

function addBeat(scene, type) {
  const beat = {id:nextId(type, scene.beats), type};
  if (type === 'line') beat.speaker = castIds(scene)[0] ?? '';
  if (['line','narration'].includes(type)) beat.segments = [{text:''}];
  if (type === 'grant') beat.tag = '';
  if (type === 'branch' || type === 'choice') {
    const end = {id:nextId('end', scene.beats), type:'end'};
    if (type === 'branch') beat.branches = [{to:end.id}];
    else {
      beat.options = [{id:'choice-1', text:'', to:end.id}];
      scene.skippable = false;
    }
    scene.beats.push(beat, end);
  } else scene.beats.push(beat);
}

function renderScene(scene, root) {
  root.append(el('h2', title(scene.id), 'scene-title'),
    el('p', scene.id + (scene.campPair ? ' · ' + castIds(scene).map(nameOf).join(' & ') : ''), 'meta'));
  const trigger = scene.trigger;
  const settings = group('settings', el('h3', 'Scene settings'), group('fields',
    select('Trigger', trigger.on, Object.entries(triggers), on => structure(() => {
      trigger.on = on;
      optional(trigger, 'encounter', on === 'battle' ? Object.keys(combatDialogue)[0] : '');
      if (on !== 'battle') delete scene.combatFallback;
    }), Boolean(scene.campPair)),
    field('Priority', scene.priority, value => optional(scene, 'priority', value === '' ? '' : Number(value)),
      {type:'number', step:'1', placeholder:'Unranked'}),
  ));
  if (trigger.on === 'battle') settings.append(select('Encounter', trigger.encounter,
    Object.entries(encounters).map(([id, {name}]) => [id, name]), id => { trigger.encounter = id; }));
  if (!scene.campPair) {
    const positions = group('fields', ...['left','right'].map(side =>
      field(title(side) + ' cast IDs', (scene.cast[side] ?? []).join(', '),
        value => { scene.cast[side] = commaList(value); }, {placeholder:playableIds.join(', ')})));
    positions.append(el('p', 'List character IDs from the edge toward the center.', 'hint full'));
    settings.append(positions);
  }
  settings.append(conditions(trigger));
  root.append(settings);
  const add = el('select');
  add.setAttribute('aria-label', 'New beat type');
  for (const [key, display] of Object.entries(beatTypes)) {
    if (scene.campPair && key === 'choice') continue;
    const option = el('option', display);
    option.value = key;
    add.append(option);
  }
  root.append(heading('Beats', group('inline', add, button('Add beat', () => structure(() => addBeat(scene, add.value))))),
    ...scene.beats.map((beat, index) => renderBeat(scene, beat, index)));
}

function renderCombat(id, root) {
  const encounter = encounters[id];
  root.append(el('h2', encounter.name, 'scene-title'),
    el('p', 'Act ' + encounter.act + ' · ' + title(encounter.tier) + ' · ' + encounter.enemies.map(nameOf).join(', '), 'meta'));
  for (const [speaker, lines] of Object.entries(draft.combatDialogue[id])) {
    const card = group('pool', el('h3', nameOf(speaker)));
    for (const [index, line] of lines.entries()) {
      const alternate = typeof line !== 'string';
      card.append(field(nameOf(speaker) + ' remark ' + (index + 1), alternate ? line.text : line,
        value => { if (alternate) line.text = value; else lines[index] = value; }, withText));
      if (alternate) {
        card.append(field('Callback run tag', line.runTag, value => { line.runTag = value.trim(); }, withTags),
          field('Text with tag', line.taggedText, value => { line.taggedText = value; }, withText),
          button('Remove callback', () => structure(() => { lines[index] = line.text; })));
      } else card.append(button('Add callback', () => structure(() => {
        lines[index] = {text:line, runTag:'', taggedText:''};
      })));
    }
    root.append(card);
  }
}

function renderEditor() {
  const root = $('editor-content');
  root.replaceChildren();
  if (library === 'combat') renderCombat(selected, root);
  else renderScene(activeScene(), root);
  const actions = group('draft-actions');
  actions.id = 'draft-actions';
  root.prepend(actions);
  renderDraftActions(makeDialogueEdits(base, draft));
}

function renderDraftActions(edits) {
  const actions = $('draft-actions');
  if (!actions) return;
  const current = library === 'scene' ? edits.scenes.find(change => change.after.id === selected) :
    edits.combat.find(change => change.encounter === selected);
  actions.hidden = !current;
  actions.replaceChildren();
  if (!current) return;
  actions.append(button(current.before ? 'Revert this draft' : 'Discard new scene', () => {
    if (!window.confirm('Discard the edits to this item?')) return;
    if (library === 'combat') draft.combatDialogue[selected] = structuredClone(current.before);
    else if (current.before) {
      const index = draft.scenes.findIndex(scene => scene.id === selected);
      draft.scenes[index] = structuredClone(current.before);
    } else {
      draft.scenes = draft.scenes.filter(scene => scene.id !== selected);
      selected = 'run-opening';
    }
    selectEntry(library, selected);
  }));
}

function renderLibrary() {
  const query = $('library-search').value.toLowerCase().trim();
  const root = $('library-items');
  root.replaceChildren();
  const groups = new Map();
  const items = library === 'scene' ? draft.scenes.map(scene => ({
    id:scene.id, name:title(scene.id), category:scene.campPair ? 'Campsite pairs' : triggers[scene.trigger.on],
    note:scene.campPair ? castIds(scene).map(nameOf).join(' & ') : scene.trigger.encounter,
  })) : Object.keys(draft.combatDialogue).map(id => ({
    id, name:encounters[id].name, category:'Act ' + encounters[id].act, note:encounters[id].enemies.map(nameOf).join(', '),
  })).sort((a,b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  for (const item of items) {
    if (!Object.values(item).join(' ').toLowerCase().includes(query)) continue;
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  for (const [category, entries] of groups) {
    root.append(el('h3', category, 'library-label'));
    for (const {id, name, note} of entries) {
      const control = button(name, () => selectEntry(library, id));
      control.className = 'library-item';
      control.setAttribute('aria-current', String(id === selected));
      if (note) control.append(el('small', note));
      root.append(control);
    }
  }
  if (!groups.size) root.append(el('p', 'No dialogue matches this search.', 'empty'));
}

function selectEntry(kind, id) {
  library = kind;
  selected = id;
  for (const tab of document.querySelectorAll('[data-library]')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.library === kind));
  }
  $('preview-selected').hidden = kind !== 'scene';
  renderLibrary();
  renderEditor();
  runPreview();
}

function previewContext(trigger) {
  const event = $('preview-event').value;
  const runTags = [...partyTraitTags(playableIds), ...commaList($('preview-run-tags').value)];
  const permanentTags = new Set(commaList($('preview-permanent-tags').value));
  if (event) runTags.push('event-completed:' + event);
  if ($('prior-win').checked || trigger.on === 'victory') permanentTags.add('won-a-run');
  if (trigger.on === 'victory') runTags.push('won-this-run');
  return {characterIds:playableIds, dialogueScenes:draft.scenes, combatDialogue:draft.combatDialogue,
    tags:new GameplayTags({runTags, permanentTags}), battle:{encounter:trigger.encounter},
    dialogueRng:seededRandom('dialogue-editor-preview'), dialogue:null};
}

function renderPlayback() {
  const root = $('playback');
  root.replaceChildren();
  const view = preview && currentDialogue(preview);
  if (!view) {
    root.append(el('p', preview?.ranScene ? 'End of scene.' : 'No dialogue in this preview.', 'empty'));
    return;
  }
  const cast = group('preview-cast');
  for (const [side, ids] of Object.entries(view.cast)) {
    const half = group('preview-' + side);
    for (const id of ids) {
      const image = el('img');
      image.src = portraitPath(id, view.expressions[id] ?? 'neutral');
      image.alt = nameOf(id);
      half.append(image);
    }
    cast.append(half);
  }
  if (preview.selectedOnly) root.append(el('small', 'Selected scene preview'));
  root.append(cast, el('small', view.scene + ' / ' + view.beat));
  if (view.name) root.append(el('h3', view.name));
  if (view.text) root.append(el('p', view.text));
  const go = (action, value) => {
    dialogueAction(preview, action, value);
    renderPlayback();
    root.querySelector('button')?.focus();
  };
  if (view.choices.length) {
    for (const choice of view.choices) root.append(button(choice.text, () => go('dialogue-choose', choice.id)));
  } else root.append(button('Continue', () => go('dialogue-advance')));
}

function runPreview() {
  const trigger = library === 'combat' ? {on:'battle', encounter:selected} : activeScene().trigger;
  $('preview-trigger').textContent = triggers[trigger.on] + (trigger.encounter ? ' · ' + encounters[trigger.encounter].name : '');
  const order = $('scene-order');
  order.replaceChildren();
  preview = null;
  if (!saveDraft()) {
    renderPlayback();
    return;
  }
  preview = previewContext(trigger);
  const candidates = dialogueCandidates(preview, trigger.on, trigger.encounter);
  const statuses = new Map(candidates.map(scene => [scene.id, dialogueMatches(preview, scene.trigger.when)]));
  const winner = enterDialogue(preview, trigger.on, trigger.encounter);
  preview.ranScene = Boolean(winner);
  const ranked = candidates.filter(scene => scene.priority !== undefined);
  for (const scene of candidates) {
    const row = el('li');
    const result = winner === scene.id ? 'Selected' : statuses.get(scene.id) ? 'Matches' : 'Conditions unmet';
    if (scene.id === winner) row.dataset.winner = '';
    const text = el('span', title(scene.id));
    text.append(el('div', (scene.priority ?? (scene.campPair ? 'Rotation' : 'Unranked')) + ' · ' + result, 'hint'));
    row.append(text);
    if (scene.priority !== undefined) {
      const index = ranked.indexOf(scene);
      const swap = offset => () => {
        const other = ranked[index + offset];
        [scene.priority, other.priority] = [other.priority, scene.priority];
        renderEditor();
        runPreview();
      };
      row.append(group('order-controls',
        button('↑', swap(-1), 'Raise ' + scene.id, index === 0),
        button('↓', swap(1), 'Lower ' + scene.id, index === ranked.length - 1)));
    }
    order.append(row);
  }
  if (!candidates.length || winner?.startsWith('combat-')) {
    order.append(el('li', winner ? 'Combat remark pool · Selected' : 'No authored scenes for this trigger.'));
  }
  renderPlayback();
}

for (const [id, event] of Object.entries(eventsById)) {
  const option = el('option', event.name);
  option.value = id;
  $('preview-event').append(option);
}
for (const tag of ['won-this-run', 'won-a-run', 'heard-lantern-rattle', ...partyTraitTags(playableIds),
  ...Object.keys(eventsById).map(id => 'event-completed:' + id)]) {
  const option = el('option');
  option.value = tag;
  $('tag-suggestions').append(option);
}
for (const tab of document.querySelectorAll('[data-library]')) tab.addEventListener('click', () => {
  const kind = tab.dataset.library;
  if (kind !== library) selectEntry(kind, kind === 'scene' ? 'run-opening' : Object.keys(draft.combatDialogue)[0]);
});
$('library-search').addEventListener('input', renderLibrary);
$('run-preview').addEventListener('click', runPreview);
$('preview-selected').addEventListener('click', () => {
  runPreview();
  if (!preview) return;
  const scene = structuredClone(activeScene());
  delete scene.trigger.when;
  preview = previewContext(scene.trigger);
  preview.dialogueScenes = [scene];
  preview.combatDialogue = {};
  preview.ranScene = Boolean(enterDialogue(preview, scene.trigger.on, scene.trigger.encounter));
  preview.selectedOnly = true;
  renderPlayback();
});
$('new-scene').addEventListener('click', () => {
  $('create-scene').hidden = false;
  $('create-scene').elements.namedItem('id').focus();
});
$('cancel-create').addEventListener('click', () => { $('create-scene').hidden = true; });
$('create-scene').addEventListener('submit', event => {
  event.preventDefault();
  const control = event.currentTarget.elements.namedItem('id');
  const id = control.value.trim();
  if (draft.scenes.some(scene => scene.id === id)) {
    control.setCustomValidity('This scene ID already exists.');
    control.reportValidity();
    return;
  }
  const trigger = library === 'scene' ? structuredClone(activeScene().trigger) : {on:'battle', encounter:selected};
  delete trigger.when;
  const priority = Math.max(0, ...draft.scenes.filter(scene =>
    scene.trigger.on === trigger.on && scene.trigger.encounter === trigger.encounter).map(scene => scene.priority ?? 0)) + 10;
  draft.scenes.push({id, trigger, priority, cast:{left:['candice']},
    beats:[{id:'line-1', type:'line', speaker:'candice', segments:[{text:''}]}]});
  event.currentTarget.reset();
  event.currentTarget.hidden = true;
  $('library-search').value = '';
  selectEntry('scene', id);
  $('editor-content').querySelector('textarea')?.focus();
});
$('create-scene').elements.namedItem('id').addEventListener('input', event => event.target.setCustomValidity(''));
$('export-edits').addEventListener('click', () => {
  const edits = saveDraft();
  if (!edits || (!edits.scenes.length && !edits.combat.length)) return;
  const link = el('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(edits, null, 2)], {type:'application/json'}));
  link.href = url;
  link.download = 'hell-prom-dialogue-edits.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
});
$('import-edits').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const incoming = JSON.parse(await file.text());
    applyDialogueEdits(base, incoming);
    const local = makeDialogueEdits(base, draft);
    const merge = (left, right, key) => {
      const entries = new Map(left.map(entry => [key(entry), entry]));
      for (const entry of right) {
        const previous = entries.get(key(entry));
        if (previous && JSON.stringify(previous.after) !== JSON.stringify(entry.after)) {
          throw new Error('This browser already has a different draft for ' + key(entry) + '.');
        }
        entries.set(key(entry), entry);
      }
      return [...entries.values()];
    };
    draft = applyDialogueEdits(base, {version:1,
      scenes:merge(local.scenes, incoming.scenes, entry => entry.after.id),
      combat:merge(local.combat, incoming.combat, entry => entry.encounter)});
    selectEntry(library, selected);
  } catch (error) {
    showProblem(error.message);
  } finally {
    event.target.value = '';
  }
});
selectEntry(library, selected);
if (loadProblem) showProblem(loadProblem);
