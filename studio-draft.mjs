import {normalizeDialogueTags,normalizeSceneChange} from './dialogue-conditions.mjs';
import {upgradeLegacyCampChange} from './dialogue-camp-migration.mjs';
import {normalizeEnemyRecord} from './enemy-source.mjs';
import {plain, validId} from './game-data-source.mjs';
import {isPortraitUpload} from './studio-portraits.mjs';

export const recordSections = {
  enemies:'Enemies', encounters:'Encounters', characters:'Characters', pairs:'Pair unlocks', party:'Shared party',
  cards:'Cards', relics:'Relics', statuses:'Card and die statuses', enemyEffects:'Enemy effects',
  playerDebuffs:'Player debuffs', obstructions:'Obstructions', events:'Events', balance:'Balance',
};

const enemySections = ['enemies','encounters'];
const nullableSections = ['combat'];

export function recordsIn(snapshot, section) {
  if (enemySections.includes(section) || section === 'scenes') {
    const list = section === 'scenes' ? snapshot.scenes : snapshot.enemyData[section];
    return Object.fromEntries(list.map(record => [record.id,record]));
  }
  if (section === 'combat') return snapshot.combatDialogue;
  if (section === 'party') return {shared:snapshot.gameData.party};
  return snapshot.gameData[section];
}

export function putRecord(snapshot, section, id, record) {
  if (enemySections.includes(section) || section === 'scenes') {
    const records = section === 'scenes' ? snapshot.scenes : snapshot.enemyData[section];
    const index = records.findIndex(entry => entry.id === id);
    if (index < 0) records.push(record);
    else if (record === null) records.splice(index,1);
    else records[index] = record;
  } else if (section === 'party') snapshot.gameData.party = record;
  else {
    const records = recordsIn(snapshot,section);
    if (record === null) delete records[id];
    else records[id] = record;
  }
}

export function equal(left, right) {
  if (left === right) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((value,index) => equal(value,right[index]));
  }
  return plain(left) && plain(right) && Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(key => Object.hasOwn(right,key) && equal(left[key],right[key]));
}

const keyOf = ({section,id}) => section + '/' + id;
const expandable = ['enemies','encounters','events','scenes','combat'];
const listFields = {
  enemies:['hp','moves'], encounters:['enemies'], characters:['relics','base','unlocks'],
  pairs:['ids','cards'], party:['sharedDeck','sharedRelics'], events:['options'],
  cards:['slots','upgradedSlots'], scenes:['beats'],
};

function recordShape(section,id,value) {
  if (value === null) return true;
  if (['enemyEffects','playerDebuffs','obstructions'].includes(section)) return Array.isArray(value);
  if (!plain(value) || !(listFields[section] ?? []).every(key => Array.isArray(value[key]))) return false;
  if (enemySections.includes(section) || section === 'scenes') {
    if (value.id !== id) return false;
  }
  if (section === 'enemies') {
    if (value.startingEffects !== undefined &&
        (!Array.isArray(value.startingEffects) || !value.startingEffects.every(plain))) return false;
    return value.moves.every(move => plain(move) && typeof move.id === 'string' &&
      Array.isArray(move.effects) && move.effects.every(effect => plain(effect) &&
        (effect.alternatives === undefined || Array.isArray(effect.alternatives))));
  }
  if (['encounters','events'].includes(section) && value.when !== undefined &&
      !(Array.isArray(value.when) && value.when.every(condition => plain(condition) && Object.keys(condition).length === 1))) return false;
  if (section === 'encounters') return value.grantRunTags === undefined ||
    Array.isArray(value.grantRunTags) && value.grantRunTags.every(tag => typeof tag === 'string');
  if (section === 'events') return value.options.every(choice => Array.isArray(choice) &&
    typeof choice[2] === 'string' && (choice.length === 3 || choice.length === 4 && plain(choice[3]) &&
      Array.isArray(choice[3].grantRunTags) && choice[3].grantRunTags.every(tag => typeof tag === 'string')));
  if (section === 'scenes') return plain(value.trigger) && plain(value.cast) && value.beats.every(plain);
  if (section === 'combat') return Object.values(value).every(Array.isArray);
  return true;
}

function migrateRecordChange(change) {
  const {section,id,before,after} = change ?? {};
  if (section === 'enemyEffects' || section === 'enemyPowers') {
    const renamedEffect = id === 'plow' && Array.isArray(before) && before[0] === 'Break Point';
    const upgrade = value => renamedEffect && Array.isArray(value) && value[0] === 'Break Point' ?
      ['Break Point (Strength Loss)',...value.slice(1)] : value;
    return {section:'enemyEffects',id,before:upgrade(before),after:upgrade(after)};
  }
  if (section === 'playerPowers') return {section:'playerDebuffs',id,before,after};
  if (section !== 'enemies') return change;
  return {section,id,before:normalizeEnemyRecord(before),after:normalizeEnemyRecord(after)};
}

export function changesIn(edits) {
  if (![1,2].includes(edits?.version) || !Array.isArray(edits.scenes) || !Array.isArray(edits.combat) ||
      edits.version === 2 && !Array.isArray(edits.records)) {
    throw new Error('Choose a Game Data Studio or Dialogue Studio draft export.');
  }
  const changes = [
    ...(edits.version === 2 ? edits.records.map(migrateRecordChange) : []),
    ...edits.scenes.map(normalizeSceneChange).map(upgradeLegacyCampChange).map(change => ({...change,section:'scenes',id:change?.after?.id})),
    ...edits.combat.map(normalizeDialogueTags).map(change => ({...change,section:'combat',id:change?.encounter,before:change?.before ?? null})),
  ];
  const seen = new Set();
  for (const change of changes) {
    const {section,id,before,after} = change ?? {};
    if ((!Object.hasOwn(recordSections,section) && !['scenes','combat'].includes(section)) ||
        typeof id !== 'string' || !validId.test(id) || id === 'constructor' ||
        !recordShape(section,id,before) || !recordShape(section,id,after) ||
        after === null && !nullableSections.includes(section) ||
        before === null && !expandable.includes(section)) throw new Error('Invalid draft record ' + (id ?? 'without an ID'));
    if (seen.has(keyOf(change))) throw new Error('Duplicate edit to ' + keyOf(change));
    seen.add(keyOf(change));
  }
  if (edits.portraits !== undefined) {
    const portraits = edits.portraits;
    const referenced = new Set(changes.filter(change => change.section === 'enemies').map(change => change.after.portrait));
    if (!plain(portraits) || Object.entries(portraits).some(([path,content]) =>
        !referenced.has(path) || !isPortraitUpload(path,content))) throw new Error('Invalid portrait upload in the draft.');
    for (const change of changes) {
      const path = change.after?.portrait;
      if (change.section === 'enemies' && Object.hasOwn(portraits,path)) change.portraitImage = portraits[path];
    }
  }
  return changes;
}

export function bundleEdits(changes) {
  const bundle = {version:2,records:[],scenes:[],combat:[]};
  for (const {section,id,before,after,portraitImage} of changes) {
    if (portraitImage) (bundle.portraits ??= {})[after.portrait] = portraitImage;
    if (section === 'scenes') bundle.scenes.push({before,after});
    else if (section === 'combat') bundle.combat.push({encounter:id,before,after});
    else bundle.records.push({section,id,before,after});
  }
  return bundle;
}

export function currentEdits(base,draft,previous = []) {
  const origins = new Map(previous.map(change => [keyOf(change),change.before]));
  const changes = [];
  for (const section of [...Object.keys(recordSections),'scenes','combat']) {
    const old = recordsIn(base,section);
    const next = recordsIn(draft,section);
    for (const id of new Set([...Object.keys(old),...Object.keys(next)])) {
      const before = Object.hasOwn(old,id) ? old[id] : null;
      const after = Object.hasOwn(next,id) ? next[id] : null;
      if (equal(before,after)) continue;
      const key = keyOf({section,id});
      const change = {section,id,before:origins.has(key) ? origins.get(key) : before,after};
      if (section === 'enemies' && draft.portraitImages?.[after?.portrait]) change.portraitImage = draft.portraitImages[after.portrait];
      changes.push(change);
    }
  }
  return changes;
}

export function applyStudioEdits(base, changes, {allowConflicts = false} = {}) {
  const updated = structuredClone(base);
  const conflicts = [];
  for (const {section,id,before,after,portraitImage} of changes) {
    if (portraitImage) (updated.portraitImages ??= {})[after.portrait] = portraitImage;
    const records = recordsIn(base,section);
    const current = Object.hasOwn(records,id) ? records[id] : null;
    if (equal(current,after)) continue;
    if (!equal(current,before)) {
      conflicts.push(section + '/' + id);
      if (!allowConflicts) continue;
    }
    if (section === 'scenes') {
      if (!current && after.priority === undefined) throw new Error(id + ': give the new scene an explicit priority.');
    }
    putRecord(updated,section,id,structuredClone(after));
  }
  if (conflicts.length && !allowConflicts) {
    const error = new Error('Changed since this draft began: ' + conflicts.join(', ') + '.');
    error.conflicts = conflicts;
    throw error;
  }
  return updated;
}

export function combineEdits(local, incoming) {
  const combined = new Map(local.map(change => [keyOf(change),change]));
  for (const change of incoming) {
    const previous = combined.get(keyOf(change));
    if (previous && !equal(previous.after,change.after)) {
      throw new Error('This browser already has a different draft for ' + keyOf(change) + '.');
    }
    if (previous?.portraitImage && change.portraitImage && previous.portraitImage !== change.portraitImage) {
      throw new Error('This browser already has a different portrait upload for ' + keyOf(change) + '.');
    }
    if (!previous || !previous.portraitImage && change.portraitImage) combined.set(keyOf(change),change);
  }
  return [...combined.values()];
}
