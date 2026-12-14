import {normalizeDialogueTags,normalizeSceneChange} from './dialogue-conditions.mjs';
import {upgradeLegacyCampChange} from './dialogue-camp-migration.mjs';
import {mapping, validateCombatPool, validateDialogueScenes, validateScene} from './dialogue-schema.mjs';
import {withSceneName} from './studio-names.mjs';

function equal(left, right) {
  if (left === right) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((value, index) => equal(value, right[index]));
  }
  return mapping(left) && mapping(right) && Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(key => Object.hasOwn(right, key) && equal(left[key], right[key]));
}

export function makeDialogueEdits(base, draft) {
  const originals = new Map(base.scenes.map(scene => [scene.id, withSceneName(scene)]));
  const scenes = draft.scenes.map(withSceneName).flatMap(after => {
    const before = originals.get(after.id) ?? null;
    return equal(before, after) ? [] : [{before, after}];
  });
  const combat = Object.entries(draft.combatDialogue).flatMap(([encounter, after]) => {
    const before = base.combatDialogue[encounter];
    return equal(before, after) ? [] : [{encounter, before, after}];
  });
  return {version:1, scenes, combat};
}

export function applyDialogueEdits(base, edits) {
  if (edits?.version !== 1 || !Array.isArray(edits.scenes) || !Array.isArray(edits.combat)) {
    throw new Error('Choose a dialogue edits file exported by the editor.');
  }
  const scenes = new Map(base.scenes.map(scene => [scene.id, withSceneName(scene)]));
  const combatDialogue = {...base.combatDialogue};
  const touched = new Set();

  for (const change of edits.scenes.map(normalizeSceneChange).map(upgradeLegacyCampChange)) {
    const {before, after} = change ?? {};
    const id = after?.id;
    validateScene(after, id ?? 'New scene');
    if (touched.has('scene/' + id)) throw new Error('Duplicate edit to scene ' + id);
    touched.add('scene/' + id);
    const current = scenes.get(id) ?? null;
    if (equal(current, after)) continue;
    if (!current && after.priority === undefined) throw new Error(id + ': give the new scene an explicit priority.');
    if (!equal(current, before)) throw new Error(id + ' changed since this draft was exported. Reopen the current catalogue.');
    scenes.set(id, after);
  }
  for (const change of edits.combat.map(normalizeDialogueTags)) {
    const {encounter, before, after} = change ?? {};
    if (!Object.hasOwn(combatDialogue, encounter)) throw new Error('Unknown combat pool ' + encounter);
    if (touched.has('combat/' + encounter)) throw new Error('Duplicate edit to combat ' + encounter);
    touched.add('combat/' + encounter);
    if (equal(combatDialogue[encounter], after)) continue;
    if (!mapping(before) || !equal(combatDialogue[encounter], before)) {
      throw new Error(encounter + ' changed since this draft was exported. Reopen the current catalogue.');
    }
    validateCombatPool(after, encounter);
    combatDialogue[encounter] = after;
  }
  const updated = [...scenes.values()];
  validateDialogueScenes(updated);
  return {scenes:updated, combatDialogue};
}
