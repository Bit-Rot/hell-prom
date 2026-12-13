import {legacyCampGroups, legacyCampIds, legacyCampfireId} from '../dialogue-camp-migration.mjs';
import {sceneCompletedTag} from '../dialogue-conditions.mjs';

function legacyScene(scene) {
  if (legacyCampIds.has(scene.id)) {
    const {priority,...original} = scene;
    const tag = sceneCompletedTag(scene.id);
    const required = new Set([...scene.cast.left,...scene.cast.right]);
    const when = (scene.trigger.when ?? []).filter(condition => condition.notRunTag !== tag && !required.has(condition.party));
    return {...original,campPair:true,trigger:when.length ? {on:'camp',when} : {on:'camp'},
      beats:scene.beats.filter(beat => beat.type !== 'grant' || beat.tag !== tag)};
  }
  if (scene.id === legacyCampfireId) {
    const {priority,...original} = scene;
    const tag = sceneCompletedTag(scene.id);
    return {...original,trigger:{on:'camp'},beats:scene.beats.filter(beat => beat.type !== 'grant' || beat.tag !== tag)};
  }
  return scene;
}

export function withLegacyCampsite(scenes, includePairs) {
  const byId = new Map(scenes.map(scene => [scene.id,scene]));
  const originals = scenes.filter(scene => !legacyCampIds.has(scene.id)).map(legacyScene);
  if (!includePairs) return originals;
  const pairs = legacyCampGroups.flatMap(group => group.map(id => byId.get(id)).filter(Boolean).map(legacyScene));
  return Object.assign([...originals,...pairs],{selectLegacyCamp});
}

// Historic CLI traces consumed one dialogue RNG value when a campsite conversation was drawn.
export function selectLegacyCamp(game, candidates) {
  const available = scene => !game.tags.hasRunTag(sceneCompletedTag(scene.id)) &&
    [...scene.cast.left,...scene.cast.right].every(id => game.characterIds?.includes(id));
  let scene = candidates.find(entry => entry.priority !== undefined && (!entry.campPair || available(entry)));
  if (!scene) {
    const conversations = candidates.filter(entry => entry.campPair && entry.priority === undefined);
    if (conversations.length) {
      const pairs = new Map();
      for (const entry of conversations.filter(available)) {
        const key = [...entry.cast.left,...entry.cast.right].sort().join('/');
        if (!pairs.has(key)) pairs.set(key,[]);
        pairs.get(key).push(entry);
      }
      const groups = [...pairs.values()];
      const mostRemaining = Math.max(0,...groups.map(group => group.length));
      const eligible = groups.filter(group => group.length === mostRemaining).flat();
      if (eligible.length) scene = eligible[Math.floor(game.dialogueRng() * eligible.length)];
    } else {
      scene = candidates.find(entry => !entry.campPair &&
        (!game.dialogueScenes.some(candidate => candidate.campPair) || entry.trigger.when));
    }
  }
  if (scene?.campPair) game.tags.addRunTag(sceneCompletedTag(scene.id));
  return scene;
}
