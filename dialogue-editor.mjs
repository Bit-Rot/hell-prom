import {enableBeatDrag} from './dialogue-beat-order.mjs';
import {normalizeSceneTag, oncePerRun, sceneCompletedTag} from './dialogue-conditions.mjs';
import {combatDialogue, dialogueScenes} from './dialogue-scenes.mjs';
import {currentDialogue, dialogueAction, dialogueCandidates, sceneMatches,
  dialogueSounds, enterDialogue, expressions, portraitPath} from './dialogue.mjs';
import {applyStudioEdits, bundleEdits, changesIn, combineEdits, currentEdits, putRecord,
  recordsIn, recordSections} from './studio-draft.mjs';
import {sourceFiles, validateStudio} from './studio-source.mjs';
import {displayName, encounterEntries, encounterTierLabel, makeStudioForms, newRecord, sectionGroups, studioEntries} from './studio-forms.mjs';
import {createRecordId,displayNameKey,labelOf} from './studio-names.mjs';
import {mountDialoguePublisher} from './dialogue-publish-ui.mjs';
import {encounters as legacyEncounters, foes as legacyFoes} from './legacy-encounters.mjs';
import {seededRandom} from './game.mjs';
import {GameplayTags,tagConditionTypes} from './gameplay-tags.mjs';
import {minPartySize, partyTraitTags, playableIds} from './roster.mjs';
import {deletedEncounterIds} from './save-compat.mjs';
import {buildStoryLinks,disposeStoryLinks,renderStoryLinks} from './studio-story-links.mjs';
import {studioPortraitSource} from './studio-portraits.mjs';

const $ = id => document.getElementById(id);
const triggers = {opening:'Run opening', camp:'Campsite', battle:'Before combat', victory:'After victory'};
const beatTypes = {line:'Dialogue line', narration:'Narration', branch:'Conditional branch',
  choice:'Player choice', grant:'Grant a run tag', end:'End scene'};
const conditionTypes = {party:'Party member',...tagConditionTypes};
const nameOf = id => draft.gameData.characters[id]?.name ?? draftFoes()[id]?.name ?? labelOf(id);
const draftEncounters = () => ({...legacyEncounters,...recordsIn(draft,'encounters')});
const draftFoes = () => ({...legacyFoes,...recordsIn(draft,'enemies')});
const isDialogue = () => ['scene','combat'].includes(library);
const selectedSection = () => library === 'scene' ? 'scenes' : library === 'combat' ? 'combat' : recordSection;
const creatable = {scenes:'scene',enemies:'enemy',encounters:'encounter',events:'event'};
const commaList = value => value.split(',').map(item => item.trim()).filter(Boolean);
const legacyStorageKey = 'hell-prom.dialogue-studio.draft.1';
const storageKey = 'hell-prom.game-data-studio.draft.2';
const loadSource = async path => {
  const response = await fetch(new URL(path,import.meta.url),{cache:'no-cache'});
  if (!response.ok) throw new Error('Could not load ' + path + '. Reload the Studio to try again.');
  return response.json();
};
let base;
try {
  const [enemyData,gameData,assets] = await Promise.all(Object.values(sourceFiles).map(loadSource));
  base = {enemyData,gameData,assets,scenes:dialogueScenes,combatDialogue};
} catch (error) {
  $('draft-status').textContent = 'Catalogue unavailable';
  showProblem(error.message);
  throw error;
}
let draft = structuredClone(base);
let origins = [];
let library = 'scene';
let recordSection;
let selected = 'run-opening';
let validationTimer;
let preview;
let previewParty = playableIds;
let loadProblem = '';
let duplicateSource = null;
const selectedBeatByScene = new Map();

const updatePublisher = mountDialoguePublisher({
  getEdits:saveDraft,
  acceptPublished({snapshot,submitted}) {
    const published = changesIn(submitted);
    const remaining = currentEdits(base,draft,origins).flatMap(change => {
      const matching = published.find(entry => entry.section === change.section && entry.id === change.id);
      if (!matching) return [change];
      const current = recordsIn(snapshot,change.section)[change.id] ?? null;
      return [{...change,before:current}];
    });
    base = snapshot;
    origins = remaining;
    draft = applyStudioEdits(base,remaining,{allowConflicts:true});
    loadProblem = '';
    selectEntry(library,selected,recordSection);
  },
});
try {
  const saved = localStorage.getItem(storageKey) ?? localStorage.getItem(legacyStorageKey);
  if (saved) {
    origins = changesIn(JSON.parse(saved));
    draft = applyStudioEdits(base,origins,{allowConflicts:true});
  }
} catch (error) {
  origins = [];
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

const sectionRoutes = {scenes:'dialogue',combat:'combat-banter',balance:'game-settings'};

function routeHref(section,id) {
  const group = sectionRoutes[section] ?? section;
  const params = new URLSearchParams({section:group});
  if (id) params.set('record',id);
  return '?' + params;
}

function recordLink(label,section,id,className = 'button') {
  const link = el('a',label,className);
  link.href = routeHref(section,id);
  link.dataset.studioLink = '';
  return link;
}

function libraryFor(section) {
  if (section === 'scenes') return 'scene';
  if (section === 'combat') return 'combat';
  return Object.keys(sectionGroups).find(kind => sectionGroups[kind].includes(section));
}

function readLocation(url) {
  const params = url.searchParams;
  const group = params.get('section');
  const section = Object.keys(sectionRoutes).find(key => sectionRoutes[key] === group) ?? group;
  if (libraryFor(section)) return {section,id:params.get('record') || undefined};
  const legacyEnemy = params.get('enemy');
  return legacyEnemy ? {section:'enemies',id:legacyEnemy} : {section:'scenes',id:'run-opening'};
}

function removeButton(target, action) {
  const label = 'Remove ' + target;
  const control = button('×',action,label);
  control.className = 'remove-icon';
  control.title = label;
  return control;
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

let nextAddMenuId = 0;

function addPlaceholder(label,action,{menuLabel,showLabel = false} = {}) {
  const hasChoices = Array.isArray(action);
  const add = button('+',hasChoices ? () => setOpen(menu.hidden) : action,label);
  add.className = 'add-placeholder';
  add.title = label;
  if (showLabel) add.append(el('span',label,'add-placeholder-label'));
  const adder = group('list-adder',add);
  if (!hasChoices) return adder;

  const menu = group('add-choices',...action.map(([name,choose]) => button(name,() => {
    setOpen(false);
    choose();
  })));
  menu.id = 'add-choices-' + (++nextAddMenuId);
  menu.hidden = true;
  menu.setAttribute('role','group');
  menu.setAttribute('aria-label',menuLabel);
  add.setAttribute('aria-controls',menu.id);
  add.setAttribute('aria-expanded','false');
  adder.append(menu);

  function setOpen(open) {
    menu.hidden = !open;
    add.setAttribute('aria-expanded',String(open));
    (open ? menu.querySelector('button') : add).focus();
  }

  adder.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || menu.hidden) return;
    event.stopPropagation();
    setOpen(false);
  });
  return adder;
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

function showProblem(message = '') {
  const node = $('draft-error');
  node.textContent = message;
  node.hidden = !message;
}

function persist(changes) {
  if (loadProblem) return false;
  try {
    if (changes.length) localStorage.setItem(storageKey,JSON.stringify(bundleEdits(changes)));
    else localStorage.removeItem(storageKey);
    localStorage.removeItem(legacyStorageKey);
    return true;
  } catch {
    return false;
  }
}

function changed() {
  clearTimeout(validationTimer);
  refreshStoryPanel();
  refreshTagSuggestions();
  $('draft-status').textContent = 'Checking draft…';
  const changes = currentEdits(base,draft,origins);
  const stored = persist(changes);
  validationTimer = setTimeout(() => validateDraft(changes,stored),120);
}

function validateDraft(changes,stored) {
  const count = changes.length;
  renderDraftActions(changes);
  $('export-edits').disabled = !count;
  $('review-draft').disabled = !count;
  try {
    if (loadProblem) throw new Error(loadProblem);
    validateStudio(draft);
    updatePublisher(count);
    $('draft-status').textContent = count ? stored ?
      count + (count === 1 ? ' draft item saved' : ' draft items saved') : 'Draft in memory. Export to keep it.' : 'Published catalogue';
    showProblem();
    return bundleEdits(changes);
  } catch (error) {
    updatePublisher(0);
    $('draft-status').textContent = stored ? 'Draft saved · fix validation errors' : 'Draft needs attention';
    showProblem(error.message);
    return null;
  }
}

function saveDraft() {
  clearTimeout(validationTimer);
  const changes = currentEdits(base,draft,origins);
  return validateDraft(changes,persist(changes));
}

function listButtons(items, index, description, remove = false, last = items.length - 1) {
  const move = offset => () => structure(() => {
    const other = index + offset;
    [items[other], items[index]] = [items[index], items[other]];
  });
  const row = group('order-controls',
    button('↑', move(-1), 'Move ' + description + ' up', index === 0 || index > last),
    button('↓', move(1), 'Move ' + description + ' down', index >= last));
  if (remove) row.append(removeButton(description,() => structure(() => items.splice(index,1))));
  return row;
}

function conditions(owner,id,{label = 'Conditions',types = conditionTypes,empty = 'Always matches.'} = {}) {
  const newCondition = type => ({[type]:type === 'party' ? playableIds[0] : ''});
  const node = group('conditions',heading(label));
  node.id = id;
  const focus = index => {
    const current = $(id);
    (current.querySelectorAll('.condition')[index]?.querySelector('label:nth-child(2) :is(input, select)') ??
      current.querySelector('.add-placeholder'))?.focus();
  };
  if (!owner.when?.length) node.append(hint(empty));
  for (const [index, condition] of (owner.when ?? []).entries()) {
    const [kind, value] = Object.entries(condition)[0];
    node.append(group('condition',
      select('Condition', kind, Object.entries(types), type => {
        structure(() => { owner.when[index] = newCondition(type); });
        focus(index);
      }),
      kind === 'party' ? select('Character', value, playableIds.map(id => [id, nameOf(id)]), id => { condition.party = id; }) :
        field('Tag', value, tag => { condition[kind] = normalizeSceneTag(tag.trim()); }, withTags),
      removeButton('condition ' + (index + 1),() => {
        structure(() => {
          owner.when.splice(index,1);
          if (!owner.when.length) delete owner.when;
        });
        focus(Math.min(index,(owner.when?.length ?? 0) - 1));
      }),
    ));
  }
  node.append(addPlaceholder('Add condition',Object.entries(types).map(([type,label]) =>
    [label,() => {
      structure(() => { (owner.when ??= []).push(newCondition(type)); });
      focus(owner.when.length - 1);
    }]),{menuLabel:'Condition type'}));
  return node;
}

function nextId(prefix, items) {
  const ids = new Set(items.map(item => item.id));
  let index = 1;
  while (ids.has(prefix + '-' + index)) index++;
  return prefix + '-' + index;
}

function renderCues(segment, scene, id) {
  const panel = group('cue-list');
  panel.id = id;
  const actors = castIds(scene);
  const expressionActors = actors.filter(actor => playableIds.includes(actor));
  const soundOptions = Object.keys(dialogueSounds).map(sound => [sound,labelOf(sound)]);
  const expressionOptions = expressions.map(expression => [expression,labelOf(expression)]);
  const unusedActors = expressionActors.filter(actor => !Object.hasOwn(segment.expressions ?? {},actor));
  const rows = el('ul',undefined,'cue-rows');

  function updateCues(change, cueKey) {
    structure(change);
    const current = $(id);
    const cue = [...current.querySelectorAll('[data-cue]')].find(row => row.dataset.cue === cueKey);
    (cue?.querySelector('select, input') ?? current.querySelector('.add-placeholder'))?.focus();
  }

  function addRow(key, label, controls, remove, name) {
    const row = el('li',undefined,'cue-row');
    row.dataset.cue = key;
    const removeControl = removeButton(name,() => updateCues(remove));
    if (label) row.append(group('card-heading',el('strong',label),removeControl),controls);
    else row.append(group('cue-single-control',controls,removeControl));
    rows.append(row);
  }

  for (const [actor,expression] of Object.entries(segment.expressions ?? {})) {
    const key = 'expression:' + actor;
    const options = [[actor,nameOf(actor)],...unusedActors.map(candidate => [candidate,nameOf(candidate)])];
    addRow(key,'Change expression',group('fields',
      select('Character',actor,options,member => updateCues(() => {
        segment.expressions = Object.fromEntries(Object.entries(segment.expressions)
          .map(([character,expression]) => [character === actor ? member : character,expression]));
      },'expression:' + member)),
      select('Expression',expression,playableIds.includes(actor) ? expressionOptions : [['neutral','Neutral']],
        value => { segment.expressions[actor] = value; })),() => {
      delete segment.expressions[actor];
      if (!Object.keys(segment.expressions).length) delete segment.expressions;
    },'expression cue for ' + nameOf(actor));
  }

  const choices = [];
  if (unusedActors.length) choices.push(['Change expression',() => updateCues(() => {
    (segment.expressions ??= {})[unusedActors[0]] = 'neutral';
  },'expression:' + unusedActors[0])]);

  function singleton(key,label,value,control) {
    if (Object.hasOwn(segment,key)) addRow(key,null,control(),() => { delete segment[key]; },key);
    else choices.push([label,() => updateCues(() => { segment[key] = value; },key)]);
  }

  singleton('sound','Sound',soundOptions[0]?.[0] ?? '',() =>
    select('Sound',segment.sound,soundOptions,value => { segment.sound = value; }));
  singleton('focus','Focus',actors[0] ?? null,() => {
    const options = [['','Clear focus'],...actors.map(actor => [actor,nameOf(actor)])];
    if (segment.focus && !actors.includes(segment.focus)) options.push([segment.focus,nameOf(segment.focus)]);
    return select('Focus',segment.focus ?? '',options,value => { segment.focus = value || null; });
  });
  singleton('pause','Pause',250,() =>
    field('Pause in milliseconds',segment.pause,value => { segment.pause = value === '' ? null : Number(value); },
      {type:'number',min:'0',max:'5000',step:'1'}));

  rows.hidden = !rows.childElementCount;
  panel.append(el('strong','Staging cues'),rows);
  if (choices.length) panel.append(addPlaceholder('Add cue',choices,{menuLabel:'Cue type'}));
  return panel;
}

function renderSegments(segments, scene, segmentGroup) {
  const groupNode = group('segments');
  for (const [index, segment] of segments.entries()) {
    const text = field(segments.length === 1 ? 'Text' : 'Text ' + (index + 1),
      segment.text, value => { segment.text = value; }, withText);
    const segmentHeader = segments.length > 1 ? group('segment-header',text,
      removeButton('segment ' + (index + 1),() => structure(() => segments.splice(index,1)))) : text;
    const card = group('option-row',segmentHeader,renderCues(segment,scene,'cues:' + segmentGroup + ':' + index));
    groupNode.append(card);
  }
  groupNode.append(addPlaceholder('Add segment',() => structure(() => segments.push({text:''})),{showLabel:true}));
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
    const row = group('option-row', el('h4', fallback ? 'Fallback' : labelOf(label)));
    if (!branch) row.append(field('Choice text', route.text, value => { route.text = value; }));
    if (!fallback) row.append(conditions(route,'route-conditions-' + index), listButtons(routes, index, label, routes.length > 1,
      branch ? routes.length - 2 : routes.length - 1));
    row.append(destination('Go to beat', route.to, scene, beat, value => { route.to = value; }));
    card.append(row);
  }
  card.append(addPlaceholder(branch ? 'Add branch rule' : 'Add choice',() => structure(() => {
    const to = scene.beats.find(item => item !== beat)?.id ?? '';
    if (branch) routes.splice(-1, 0, {when:[{runTag:''}], to});
    else routes.push({id:nextId('choice', routes), text:'', to});
  }),{showLabel:true}));
}

function selectedBeat(scene) {
  const selected = selectedBeatByScene.get(scene.id);
  if (selected && scene.beats.some(beat => beat.id === selected)) return selected;
  selectedBeatByScene.delete(scene.id);
  return null;
}

function focusBeat(root, id, control) {
  const card = [...root.querySelectorAll('[data-beat-id]')].find(entry => entry.dataset.beatId === id);
  card?.querySelector(control)?.focus();
  return card;
}

function renderBeat(scene, beat, index, active, selectBeat) {
  const canReorder = scene.beats.length > 1;
  const handle = el('button','⠿','beat-drag-handle');
  handle.type = 'button';
  handle.title = 'Drag or use the Up and Down arrow keys to reorder.';
  handle.setAttribute('aria-label','Drag beat ' + beat.id);
  handle.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown');

  const label = beatTypes[beat.type] + ' · ' + beat.id;
  const toggle = button('',() => selectBeat(active ? null : beat.id,beat.id),label);
  toggle.className = 'beat-toggle';
  toggle.setAttribute('aria-expanded',String(active));
  toggle.setAttribute('aria-controls','beat-fields-' + beat.id);
  const summary = beat.segments?.[0]?.text ?? beat.variants?.[0]?.segments?.[0]?.text ??
    beat.options?.[0]?.text ?? beat.tag;
  const text = el('span',undefined,'beat-label');
  text.append(el('span',label,'beat-label-text'));
  if (!active && summary) text.append(el('small',summary,'beat-summary'));
  toggle.append(text);

  const title = el('h4',undefined,'beat-heading');
  title.append(toggle);
  const fields = group('beat-fields');
  fields.id = 'beat-fields-' + beat.id;
  fields.hidden = !active;
  const header = group('beat-header',...(canReorder ? [handle] : []),title);
  const card = group('beat scene-beat',header,fields);
  card.dataset.beatId = beat.id;
  card.toggleAttribute('data-beat-active',active);
  if (!active) return card;
  if (canReorder) header.append(removeButton(beat.id,() => structure(() => scene.beats.splice(index,1))));

  if (beat.type === 'line') fields.append(select('Speaker', beat.speaker, castIds(scene).map(id => [id, nameOf(id)]),
    id => { beat.speaker = id; }));
  if (beat.segments) {
    fields.append(renderSegments(beat.segments,scene,beat.id), addPlaceholder('Add random variant',() => structure(() => {
      beat.variants = [{id:'variant-1', segments:beat.segments}, {id:'variant-2', segments:[{text:''}]}];
      delete beat.segments;
    }),{showLabel:true}));
  } else if (beat.variants) {
    for (const [position, variant] of beat.variants.entries()) {
      const header = group('card-heading',el('h4',variant.id));
      if (beat.variants.length > 1) {
        header.append(removeButton(variant.id,() => structure(() => beat.variants.splice(position,1))));
      }
      fields.append(group('option-row',header,conditions(variant,'variant-conditions-' + variant.id),
        renderSegments(variant.segments,scene,beat.id + ':' + variant.id)));
    }
    fields.append(addPlaceholder('Add random variant',() => structure(() => {
      beat.variants.push({id:nextId('variant', beat.variants), segments:[{text:''}]});
    }),{showLabel:true}));
  }
  if (['choice','branch'].includes(beat.type)) renderRoutes(fields, scene, beat);
  if (beat.type === 'grant') fields.append(field('Run tag to grant', beat.tag, value => { beat.tag = normalizeSceneTag(value.trim()); }, withTags));
  if (['line','narration','grant'].includes(beat.type)) {
    fields.append(destination('After this beat', beat.next, scene, beat, value => optional(beat, 'next', value), true));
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
  return beat;
}

function renderBeatAdder(scene, root) {
  return addPlaceholder('Add beat',Object.entries(beatTypes).map(([type,label]) => [label,() => {
    let id;
    structure(() => { id = addBeat(scene,type).id; });
    focusBeat(root,id,'.beat-toggle');
  }]),{menuLabel:'Beat type'});
}

function renderScene(scene, root) {
  root.append(el('h2', displayName(draft,'scenes',scene.id,scene) || 'Untitled', 'scene-title'),
    el('p', [...(scene.retired ? ['Disabled'] : []),...castIds(scene).map(nameOf)].join(' · '), 'meta'));
  const trigger = scene.trigger;
  const availableEncounters = Object.entries(draftEncounters()).filter(([,fight]) => !fight.retired);
  const priority = field('Priority',scene.priority,
    value => optional(scene,'priority',value === '' ? '' : Number(value)),
    {type:'number',step:'1',placeholder:trigger.on === 'camp' ? 'Required' : 'Unranked'});
  priority.querySelector('input').addEventListener('change',renderLibrary);
  const settings = group('settings', el('h3', 'Scene settings'), group('fields',
    field('Display name',displayName(draft,'scenes',scene.id,scene),value => {
      scene.name = value.trim();
      refreshRecordName();
    },{required:true}),
    select('Trigger', trigger.on, Object.entries(triggers), on => structure(() => {
      trigger.on = on;
      optional(trigger, 'encounter', on === 'battle' ? availableEncounters[0]?.[0] ?? '' : '');
      if (on === 'camp' && (!Number.isSafeInteger(scene.priority) ||
          draft.scenes.some(other => other !== scene && !other.retired && other.trigger.on === 'camp' && other.priority === scene.priority))) {
        scene.priority = nextScenePriority(trigger,scene);
      }
    })),
    priority,
  ));
  if (trigger.on === 'battle') {
    const fights = new Map(availableEncounters);
    if (!fights.has(trigger.encounter) && draftEncounters()[trigger.encounter]) {
      fights.set(trigger.encounter,draftEncounters()[trigger.encounter]);
    }
    settings.append(select('Encounter', trigger.encounter,
      [...fights].map(([id,{name}]) => [id,name]), id => structure(() => { trigger.encounter = id; })),
      ...(draftEncounters()[trigger.encounter] ? [recordLink('Open encounter','encounters',trigger.encounter)] : []));
  }
  const castOptions = new Map([...Object.entries(draft.gameData.characters),...Object.entries(draftFoes())]
    .filter(([id,actor]) => !actor.retired || castIds(scene).includes(id)).map(([id,actor]) => [id,actor.name]));
  settings.append(hint('Cast positions run from the edge toward the center.'),
    ...['left','right'].map(side => forms.castList(labelOf(side) + ' cast',scene.cast,side,[...castOptions])),
    conditions(trigger,'trigger-conditions'));
  if (trigger.on === 'camp' && !trigger.when?.some(condition => condition.notRunTag === sceneCompletedTag(scene.id))) {
    settings.append(button('Play once per run',() => structure(() => Object.assign(scene,oncePerRun(scene)))));
  }
  root.append(settings);
  const active = selectedBeat(scene);
  const selectBeat = (id, focusedId) => {
    if (id) selectedBeatByScene.set(scene.id,id);
    else selectedBeatByScene.delete(scene.id);
    renderEditor();
    focusBeat(root,focusedId,'.beat-toggle');
  };
  const beats = group('beat-list',...scene.beats.map((beat,index) =>
    renderBeat(scene,beat,index,active !== null && beat.id === active,selectBeat)));
  const adder = renderBeatAdder(scene,root);
  enableBeatDrag(beats,adder,(from,to,dragged) => {
    const moved = scene.beats[from];
    structure(() => {
      scene.beats.splice(from,1);
      scene.beats.splice(to,0,moved);
    });
    const card = focusBeat(root,moved.id,'.beat-drag-handle');
    if (dragged) card?.classList.add('beat-just-dropped');
  });
  root.append(heading('Beats'),beats,adder);
}

function partyChecks(label, selected, update, speaker) {
  const row = group('inline',el('strong',label));
  row.setAttribute('role','group');
  row.setAttribute('aria-label',label);
  for (const id of playableIds) {
    if (id === speaker) continue;
    const input = el('input');
    input.type = 'checkbox';
    input.value = id;
    input.checked = selected.includes(id);
    const option = el('label',nameOf(id),'check');
    option.prepend(input);
    row.append(option);
  }
  function limitSelection(count) {
    if (speaker) return;
    for (const input of row.querySelectorAll('input')) input.disabled = input.checked && count === minPartySize;
  }
  limitSelection(selected.length);
  row.addEventListener('change',() => {
    const ids = [...row.querySelectorAll(':checked')].map(node => node.value);
    limitSelection(ids.length);
    update(ids);
  });
  return row;
}

function renderCombat(id, root) {
  const encounter = draftEncounters()[id];
  if (!encounter) return;
  const pool = draft.combatDialogue[id];
  root.append(el('h2', encounter.name, 'scene-title'),
    el('p', 'Act ' + encounter.act + ' · ' + encounterTierLabel(encounter.tier) + ' · ' + encounter.enemies.map(nameOf).join(', '), 'meta'),
    group('inline',button(pool ? 'Disable banter' : 'Enable banter',() => structure(() => {
      if (pool) delete draft.combatDialogue[id];
      else draft.combatDialogue[id] = Object.fromEntries(playableIds.map(key => [key,[]]));
    }), '',Boolean(encounter.retired && !pool))));
  if (!pool) return;
  for (const [speaker, lines] of Object.entries(pool)) {
    const name = nameOf(speaker);
    const card = group('pool combat-pool',el('h3',name));
    card.dataset.banterSpeaker = speaker;
    const focus = index => {
      const current = root.querySelector('[data-banter-speaker="' + speaker + '"]');
      (current?.querySelectorAll('.combat-line-text')[index] ??
        current?.querySelector('.add-placeholder'))?.focus();
    };
    if (!lines.length) card.append(hint('No banter lines.'));
    for (const [index, line] of lines.entries()) {
      const record = typeof line === 'string' ? {text:line} : line;
      const storeLine = () => {
        lines[index] = record.when || 'runTag' in record ? record : record.text;
      };
      const label = name + ' banter line ' + (index + 1);
      const text = field(label,record.text,value => { record.text = value; storeLine(); },withText);
      text.querySelector('textarea').className = 'combat-line-text';
      const entry = group('option-row combat-line',group('combat-line-header',text,
        removeButton(label,() => {
          structure(() => lines.splice(index,1));
          focus(Math.min(index,lines.length - 1));
        })));
      entry.append(partyChecks('Requires teammates',record.when?.map(test => test.party) ?? [],ids => {
        if (ids.length) record.when = ids.map(party => ({party}));
        else delete record.when;
        storeLine();
        changed();
      },speaker));
      if ('runTag' in record) {
        entry.append(field('Callback run tag', record.runTag, value => { record.runTag = normalizeSceneTag(value.trim()); }, withTags),
          field('Text with tag', record.taggedText, value => { record.taggedText = value; }, withText),
          group('inline',button('Remove callback', () => structure(() => {
            delete record.runTag;
            delete record.taggedText;
            storeLine();
          }))));
      } else entry.append(group('inline',button('Add callback', () => structure(() => {
        Object.assign(record,{runTag:'',taggedText:''});
        storeLine();
      }))));
      card.append(entry);
    }
    card.append(addPlaceholder('Add ' + name + ' banter line',() => {
      structure(() => lines.push(''));
      focus(lines.length - 1);
    }));
    root.append(card);
  }
}

const forms = makeStudioForms({snapshot:() => draft,el,group,hint,button,removeButton,addPlaceholder,field,select,
  structure,listButtons,recordLink,nextId,renderEditor,refreshRecordName,availabilityConditions:(record,kind) => {
    const panel = conditions(record,kind + '-conditions',{
      label:'Availability',types:tagConditionTypes,empty:'Available without tag conditions.',
    });
    panel.classList.add('settings','studio-block');
    return panel;
  },
});

function refreshStoryPanel() {
  const panel = $('story-links');
  if (!panel) return;
  const section = selectedSection();
  const combat = section === 'combat' ? {id:selected,encounter:draftEncounters()[selected]} : undefined;
  renderStoryLinks(panel,buildStoryLinks(draft,combat),section,selected,{
    el,group,hint,recordLink,
    nameOf:(section,id,record) => displayName(draft,section,id,record),
    contextOf:(section,record) => {
      if (section === 'scenes') return triggers[record.trigger.on] ?? 'Dialogue scene';
      if (section === 'combat') return 'Fallback dialogue · Act ' + record.act;
      const kind = section === 'events' ? 'Event' : record.tier ? encounterTierLabel(record.tier) + ' encounter' : 'Encounter';
      return [kind,record.act ? 'Act ' + record.act : 'Any act'].join(' · ');
    },
  });
}

function renderEditor() {
  const root = $('editor-content');
  disposeStoryLinks($('story-links'));
  root.replaceChildren();
  const records = recordsIn(draft,selectedSection());
  const record = Object.hasOwn(records,selected) ? records[selected] : undefined;
  const combatEncounter = library === 'combat' && Object.hasOwn(draftEncounters(),selected);
  if (combatEncounter) renderCombat(selected,root);
  else if (!record) root.append(hint(selected ? 'This record is unavailable in this catalogue.' : 'Select a record to edit.'));
  else if (library === 'scene') renderScene(record,root);
  else forms.render(selectedSection(),selected,root);
  if (combatEncounter || record && ['encounters','events','scenes'].includes(selectedSection())) {
    const panel = group('settings studio-block story-links');
    panel.id = 'story-links';
    root.querySelector('h2').after(panel);
    refreshStoryPanel();
  }
  updatePageTitle();
  const actions = group('draft-actions');
  actions.id = 'draft-actions';
  root.prepend(actions);
  renderDraftActions(currentEdits(base,draft,origins));
}

function updatePageTitle() {
  const title = document.querySelector('#editor-content .scene-title')?.textContent;
  const area = library === 'combat' ? 'Combat Banter' : $('library-title').textContent;
  document.title = [title,area,'Game Data Studio'].filter(Boolean).join(' · ');
}

function refreshRecordName() {
  const title = document.querySelector('#editor-content .scene-title');
  if (title) title.textContent = displayName(draft,selectedSection(),selected) || 'Untitled';
  updatePageTitle();
  refreshPreviewOptions();
  renderLibrary();
}

function renderDraftActions(changes) {
  const actions = $('draft-actions');
  if (!actions) return;
  actions.replaceChildren();
  const section = selectedSection();
  const records = recordsIn(draft,section);
  const record = Object.hasOwn(records,selected) ? records[selected] : undefined;
  const current = changes.find(change => change.section === section && change.id === selected);
  if (creatable[section] && record) {
    actions.append(button('Duplicate',() => showCreate(record)),
      button(record.retired ? 'Enable' : 'Disable',() => structure(() => {
        if (record.retired) delete record.retired;
        else record.retired = true;
      })));
  }
  if (current) {
    actions.append(button(current.before ? 'Revert this draft' : 'Discard new ' + (creatable[section] ?? 'draft'), () => {
      if (!window.confirm('Discard the edits to this item?')) return;
      const published = recordsIn(base,section);
      putRecord(draft,section,selected,structuredClone(Object.hasOwn(published,selected) ? published[selected] : null));
      origins = origins.filter(change => change.section !== section || change.id !== selected);
      selectEntry(library,current.before ? selected : undefined,recordSection);
      history.replaceState(history.state,'',routeHref(selectedSection(),selected));
    }));
  }
  actions.hidden = !actions.childElementCount;
}

function libraryEntries() {
  if (library === 'scene') return draft.scenes.map(scene => ({
    id:scene.id,name:displayName(draft,'scenes',scene.id,scene),category:triggers[scene.trigger.on],
    priority:scene.trigger.on === 'camp' ? scene.priority : undefined,
    note:scene.retired ? 'Disabled' : scene.trigger.on === 'camp' ?
      scene.priority + ' · ' + castIds(scene).map(nameOf).join(' & ') : draftEncounters()[scene.trigger.encounter]?.name,
  }));
  if (library === 'encounters' || library === 'combat') return encounterEntries(draft,library === 'combat');
  return studioEntries(draft,library);
}

function renderLibrary() {
  const query = $('library-search').value.toLowerCase().trim();
  const root = $('library-items');
  root.replaceChildren();
  const encounterList = library === 'encounters' || library === 'combat';
  const entries = libraryEntries().filter(({name,note,category,tier}) =>
    [name,note,category,tier].join(' ').toLowerCase().includes(query));
  if (!encounterList) entries.sort((a,b) => a.category.localeCompare(b.category) || (b.priority ?? 0) - (a.priority ?? 0) || a.name.localeCompare(b.name));
  let previousCategory;
  let previousTier;
  for (const {id,name,note,section,category,tier} of entries) {
    if (category !== previousCategory) {
      root.append(el('h3',category,'library-label'));
      previousCategory = category;
      previousTier = undefined;
    }
    if (tier && tier !== previousTier) {
      root.append(el('h4',tier,'library-tier'));
      previousTier = tier;
    }
    const target = section ?? selectedSection();
    const control = recordLink(name || 'Untitled',target,id,'button library-item');
    if (id === selected && target === selectedSection()) control.setAttribute('aria-current','page');
    if (note) control.append(el('small',note));
    root.append(control);
  }
  if (!entries.length) root.append(hint('No records match this search.'));
}

function selectEntry(kind,id,section) {
  library = kind;
  const items = libraryEntries();
  const sameSection = item => !section || isDialogue() || item.section === section;
  const record = id ? items.find(item => item.id === id && sameSection(item)) : items.find(sameSection) ?? items[0];
  selected = record?.id ?? id;
  recordSection = isDialogue() ? undefined : record?.section ?? section ?? sectionGroups[kind]?.[0];
  $('create-scene').hidden = true;
  const main = document.querySelector('.workspace');
  main.classList.toggle('data-workspace',!isDialogue());
  document.querySelector('.preview').hidden = !isDialogue();
  $('dialogue-tabs').hidden = !isDialogue();
  $('preview-selected').hidden = kind !== 'scene';
  const activeNav = isDialogue() ? 'scene' : kind;
  for (const tab of document.querySelectorAll('[data-section]')) {
    if (tab.dataset.section === activeNav) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  for (const tab of document.querySelectorAll('[data-library]')) {
    if (tab.dataset.library === kind) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  const name = document.querySelector('[data-section="' + activeNav + '"]').textContent;
  $('library-title').textContent = name;
  $('search-label').textContent = isDialogue() ? 'Search dialogue' : 'Search records';
  $('library-search').placeholder = isDialogue() ? 'Scene or encounter name' : 'Display name';
  const newLabel = creatable[activeNav === 'scene' ? 'scenes' : activeNav];
  $('new-scene').hidden = !newLabel || kind === 'combat';
  $('new-scene').textContent = newLabel ? 'New ' + newLabel : 'New';
  refreshPreviewOptions();
  renderLibrary();
  renderEditor();
  if (isDialogue()) runPreview();
  else saveDraft();
}

function showLocation({section,id}) {
  const defaultId = section === 'scenes' ? 'run-opening' : section === 'combat' ? Object.keys(draft.combatDialogue)[0] : undefined;
  selectEntry(libraryFor(section),id ?? defaultId,section);
  return routeHref(selectedSection(),selected);
}

function restoreLocation() {
  $('library-search').value = history.state?.search ?? '';
  const href = showLocation(readLocation(new URL(location.href)));
  if (href !== location.search || location.hash) history.replaceState(history.state,'',href);
}

function visitLocation(route,{keepSearch = false,reveal = false} = {}) {
  const search = $('library-search');
  const previous = search.value;
  if (!keepSearch) search.value = '';
  const href = showLocation(route);
  if (href === location.search && !location.hash) {
    history.replaceState({search:search.value},'',href);
  } else {
    history.replaceState({search:previous},'');
    history.pushState({search:search.value},'',href);
  }
  if (reveal) {
    const editor = $('editor-content');
    const heading = editor.querySelector('.scene-title');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
    editor.scrollIntoView({block:'start'});
  }
}

function previewContext(trigger, characterIds = previewParty) {
  const event = $('preview-event').value;
  const runTags = [...partyTraitTags(characterIds,draft.gameData.characters), ...commaList($('preview-run-tags').value)];
  const permanentTags = new Set(commaList($('preview-permanent-tags').value));
  if (event) runTags.push('event-completed:' + event);
  if ($('prior-win').checked || trigger.on === 'victory') permanentTags.add('won-a-run');
  if (trigger.on === 'victory') runTags.push('won-this-run');
  return {characterIds, dialogueScenes:draft.scenes, combatDialogue:draft.combatDialogue,
    tags:new GameplayTags({runTags, permanentTags}), battle:{encounter:trigger.encounter},previewEncounters:draftEncounters(),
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
      const path = portraitPath(id,view.expressions[id] ?? 'neutral',draftFoes());
      image.src = studioPortraitSource(draft,path.slice(2));
      image.alt = nameOf(id);
      half.append(image);
    }
    cast.append(half);
  }
  if (preview.selectedOnly) root.append(el('small', 'Selected scene preview'));
  const source = preview.dialogue.combatLines ? 'Combat Banter' : displayName(draft,'scenes',view.scene) + ' / ' + view.beat;
  root.append(cast, el('small', source));
  if (view.speaker) root.append(el('h3', nameOf(view.speaker)));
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
  const trigger = library === 'combat' && Object.hasOwn(draftEncounters(),selected) ?
    {on:'battle',encounter:selected} : activeScene()?.trigger;
  $('preview-trigger').textContent = trigger ? triggers[trigger.on] +
    (trigger.encounter ? ' · ' + (draftEncounters()[trigger.encounter]?.name ?? 'Unavailable encounter') : '') : '';
  const order = $('scene-order');
  order.replaceChildren();
  preview = null;
  if (!saveDraft() || !trigger) {
    renderPlayback();
    return;
  }
  preview = previewContext(trigger);
  const candidates = dialogueCandidates(preview, trigger.on, trigger.encounter);
  const statuses = new Map(candidates.map(scene => [scene.id, sceneMatches(preview,scene)]));
  const winner = enterDialogue(preview, trigger.on, trigger.encounter);
  preview.ranScene = Boolean(winner);
  const ranked = candidates.filter(scene => scene.priority !== undefined);
  for (const scene of candidates) {
    const row = el('li');
    const result = winner === scene.id ? 'Selected' : statuses.get(scene.id) ? 'Matches' : 'Conditions unmet';
    if (scene.id === winner) row.dataset.winner = '';
    const name = displayName(draft,'scenes',scene.id,scene);
    const text = el('span', name);
    text.append(el('div', (scene.priority ?? 'Unranked') + ' · ' + result, 'hint'));
    row.append(text);
    if (scene.priority !== undefined) {
      const index = ranked.indexOf(scene);
      const swap = offset => () => {
        const other = ranked[index + offset];
        [scene.priority, other.priority] = [other.priority, scene.priority];
        renderEditor();
        renderLibrary();
        runPreview();
      };
      row.append(group('order-controls',
        button('↑', swap(-1), 'Raise ' + name, index === 0),
        button('↓', swap(1), 'Lower ' + name, index === ranked.length - 1)));
    }
    order.append(row);
  }
  if (!candidates.length || preview.dialogue?.combatLines) {
    order.append(el('li', winner ? 'Combat Banter · Selected' : 'No authored scenes for this trigger.'));
  }
  renderPlayback();
}

function refreshPreviewOptions() {
  $('preview-party').replaceChildren(partyChecks('Party',previewParty,ids => { previewParty = ids; }));
  const picker = $('preview-event');
  const previous = picker.value;
  const events = Object.entries(draft.gameData.events).filter(([,event]) => !event.retired);
  picker.length = 1;
  for (const [id,event] of events) {
    const option = el('option', event.name);
    option.value = id;
    picker.append(option);
  }
  picker.value = events.some(([id]) => id === previous) ? previous : '';
  refreshTagSuggestions();
}

function refreshTagSuggestions() {
  const tags = $('tag-suggestions');
  tags.replaceChildren();
  const events = Object.entries(draft.gameData.events).filter(([,event]) => !event.retired);
  const sources = new Set(['won-this-run','won-a-run','heard-lantern-rattle',
    ...partyTraitTags(playableIds,draft.gameData.characters),
    ...events.map(([id]) => 'event-completed:' + id),
    ...events.flatMap(([,event]) => event.options.flatMap(option => option[3]?.grantRunTags ?? [])),
    ...draft.scenes.flatMap(scene => scene.beats.filter(beat => beat.type === 'grant').map(beat => beat.tag)),
    ...draft.enemyData.encounters.flatMap(fight => fight.grantRunTags ?? [])]);
  for (const tag of [...sources].filter(Boolean)) {
    const option = el('option');
    option.value = tag;
    tags.append(option);
  }
}

function nextScenePriority(trigger, selectedScene) {
  return Math.max(0,...draft.scenes.filter(scene =>
    scene !== selectedScene && scene.trigger.on === trigger.on && scene.trigger.encounter === trigger.encounter)
    .map(scene => scene.priority ?? 0)) + 10;
}

function showCreate(source = null) {
  duplicateSource = source;
  const section = library === 'events' && !source ? 'events' : selectedSection();
  const label = creatable[section];
  if (!label) return;
  $('create-scene').dataset.section = section;
  const input = $('create-scene').elements.namedItem('displayName');
  input.setCustomValidity('');
  input.value = '';
  if (source) {
    const original = displayName(draft,section,selected,source) || 'Untitled';
    const used = new Set(Object.entries(recordsIn(draft,section)).map(([id,record]) =>
      displayNameKey(displayName(draft,section,id,record))));
    input.value = original + ' copy';
    for (let suffix = 2; used.has(displayNameKey(input.value)); suffix++) input.value = original + ' copy ' + suffix;
  }
  $('create-scene').hidden = false;
  input.focus();
  input.select();
}

document.addEventListener('click',event => {
  const link = event.target.closest('a[data-studio-link]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  link.closest('dialog')?.close();
  const fromLibrary = Boolean(link.closest('#library-items'));
  visitLocation(readLocation(new URL(link.href)),{
    keepSearch:fromLibrary,
    reveal:!link.matches('[data-section], [data-library]') &&
      (!fromLibrary || window.matchMedia('(max-width:620px)').matches),
  });
});
window.addEventListener('popstate',restoreLocation);
$('library-search').addEventListener('input',renderLibrary);
$('run-preview').addEventListener('click',runPreview);
$('preview-selected').addEventListener('click',() => {
  runPreview();
  if (!preview || !activeScene()) return;
  const scene = structuredClone(activeScene());
  delete scene.trigger.when;
  delete scene.retired;
  // A direct scene preview bypasses trigger conditions and supplies the required cast.
  const actors = castIds(scene);
  preview = previewContext(scene.trigger,playableIds.filter(id => previewParty.includes(id) || actors.includes(id)));
  preview.dialogueScenes = [scene];
  preview.combatDialogue = {};
  enterDialogue(preview,scene.trigger.on,scene.trigger.encounter);
  preview.ranScene = Boolean(preview.dialogue);
  preview.selectedOnly = true;
  renderPlayback();
});
$('new-scene').addEventListener('click',() => showCreate());
$('cancel-create').addEventListener('click',() => { $('create-scene').hidden = true; });
$('create-scene').addEventListener('submit',event => {
  event.preventDefault();
  const section = event.currentTarget.dataset.section;
  const control = event.currentTarget.elements.namedItem('displayName');
  const name = control.value.trim();
  const records = recordsIn(draft,section);
  const key = displayNameKey(name);
  const duplicate = Object.entries(records).some(([id,record]) => displayNameKey(displayName(draft,section,id,record)) === key);
  if (!key || duplicate) {
    control.setCustomValidity(key ? 'Choose a unique display name for this record type.' : 'Enter a display name.');
    control.reportValidity();
    return;
  }
  const reserved = section === 'enemies' ? legacyFoes : section === 'encounters' ? legacyEncounters : {};
  const id = createRecordId(name,creatable[section],candidate => Object.hasOwn(records,candidate) ||
    Object.hasOwn(reserved,candidate) || section === 'encounters' && deletedEncounterIds.has(candidate));
  let record;
  if (section === 'scenes') {
    const trigger = structuredClone(activeScene()?.trigger ?? {on:'opening'});
    if (!duplicateSource) delete trigger.when;
    const priority = nextScenePriority(trigger);
    record = duplicateSource ? {...structuredClone(duplicateSource),id,name,priority,trigger} :
      {id,name,trigger,priority,cast:{left:['candice']},beats:[{id:'line-1',type:'line',speaker:'candice',segments:[{text:''}]}]};
    if (duplicateSource) {
      const from = sceneCompletedTag(duplicateSource.id);
      const to = sceneCompletedTag(id);
      for (const condition of record.trigger.when ?? []) if (condition.notRunTag === from) condition.notRunTag = to;
      for (const beat of record.beats) if (beat.type === 'grant' && beat.tag === from) beat.tag = to;
    }
  } else if (duplicateSource) {
    record = {...structuredClone(duplicateSource),name};
    if (section === 'enemies') record.portrait ??= 'assets/' + duplicateSource.id + '.webp';
    if ('id' in record) record.id = id;
  } else record = newRecord(section,id,name);
  delete record.retired;
  if (section === 'scenes') selectedBeatByScene.delete(id);
  putRecord(draft,section,id,record);
  duplicateSource = null;
  event.currentTarget.reset();
  visitLocation({section,id},{reveal:true});
});
$('create-scene').elements.namedItem('displayName').addEventListener('input',event => event.target.setCustomValidity(''));
$('export-edits').addEventListener('click',() => {
  const changes = currentEdits(base,draft,origins);
  if (!changes.length) return;
  const link = el('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundleEdits(changes),null,2)],{type:'application/json'}));
  link.href = url;
  link.download = 'hell-prom-game-data-draft.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),3000);
});
$('import-edits').addEventListener('change',async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const incoming = changesIn(JSON.parse(await file.text()));
    const combined = combineEdits(currentEdits(base,draft,origins),incoming);
    const updated = applyStudioEdits(base,combined,{allowConflicts:true});
    origins = combined;
    draft = updated;
    loadProblem = '';
    selectEntry(library,selected,recordSection);
  } catch (error) {
    showProblem(error.message);
  } finally {
    event.target.value = '';
  }
});
$('review-draft').addEventListener('click',() => {
  const root = $('review-records');
  const changes = currentEdits(base,draft,origins);
  root.replaceChildren(...changes.map(({section,id,before,after}) => {
    const details = el('details');
    const state = after?.retired && !before?.retired || !after ? 'Disabled' :
      !before ? 'New' : before.retired && !after.retired ? 'Enabled' : 'Edited';
    const label = recordSections[section] ?? (section === 'scenes' ? 'Dialogue scene' : 'Combat Banter');
    details.append(el('summary',state + ' · ' + label + ' · ' + (displayName(draft,section,id,after ?? before) || 'Untitled')),
      recordLink('Open record',section,id),
      group('review-values',group('',el('h3','Before'),el('pre',JSON.stringify(before,null,2))),
        group('',el('h3','Draft'),el('pre',JSON.stringify(after,null,2)))));
    return details;
  }));
  $('review-dialog').showModal();
});
$('close-review').addEventListener('click',() => $('review-dialog').close());
restoreLocation();
$('import-edits').disabled = false;
