import {withSceneName} from './studio-names.mjs';

const completedPrefix = 'scene-completed:';
const legacyPrefix = 'seen-scene:';

export const sceneCompletedTag = id => completedPrefix + id;

export const normalizeSceneTag = tag => typeof tag === 'string' && tag.startsWith(legacyPrefix) ?
  sceneCompletedTag(tag.slice(legacyPrefix.length)) : tag;

const tagFields = new Set(['runTag','notRunTag','permanentTag','notPermanentTag','tag']);

export function normalizeDialogueTags(value) {
  if (Array.isArray(value)) return value.map(normalizeDialogueTags);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key,item]) => [
    key,tagFields.has(key) ? normalizeSceneTag(item) : normalizeDialogueTags(item),
  ]));
}

export function removeLegacyCombatFallback(scene) {
  if (!scene || typeof scene !== 'object' || !Object.hasOwn(scene,'combatFallback')) return scene;
  const {combatFallback,...current} = scene;
  return current;
}

export function normalizeSceneChange(change) {
  const normalized = normalizeDialogueTags(change);
  if (!normalized || typeof normalized !== 'object') return normalized;
  const {before,after} = normalized;
  return {...normalized,before:withSceneName(removeLegacyCombatFallback(before)),after:withSceneName(removeLegacyCombatFallback(after))};
}

export function oncePerRun(scene) {
  const key = sceneCompletedTag(scene.id);
  if (scene.trigger.when?.some(condition => condition.notRunTag === key)) return scene;
  const ids = new Set(scene.beats.map(beat => beat.id));
  let id = 'mark-scene-seen';
  let suffix = 1;
  while (ids.has(id)) id = 'mark-scene-seen-' + suffix++;
  return {
    ...scene,
    trigger:{...scene.trigger,when:[...(scene.trigger.when ?? []),{notRunTag:key}]},
    beats:[{id,type:'grant',tag:key},...scene.beats],
  };
}
