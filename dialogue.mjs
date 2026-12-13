import {encounters, foes} from './encounters.mjs';
import {playableCharacters} from './roster.mjs';

export const castLimits = {left:5, right:2};
export const expressions = ['neutral', 'happy', 'angry', 'surprised'];
export const dialogueSounds = {'lantern-rattle':'./assets/dialogue/lantern-rattle.wav'};
export const portraitPath = (character, expression, enemies = foes) => Object.hasOwn(playableCharacters, character) ?
  './assets/dialogue/' + character + '/' + expression + '.webp' :
  './' + (enemies[character]?.portrait ?? 'assets/' + character + '.webp');

function castSides(cast) {
  // Earlier fixture traces embed their scene with the original four position keys.
  return {
    left:cast.left ?? [cast['left-outer'], cast['left-inner']].filter(Boolean),
    right:cast.right ?? [cast['right-outer'], cast['right-inner']].filter(Boolean),
  };
}

export function dialogueMatches(game, conditions = []) {
  return conditions.every(condition => {
    if (condition.party) return game.characterIds?.includes(condition.party);
    if (condition.runTag) return game.tags.hasRunTag(condition.runTag);
    return game.tags.hasPermanentTag(condition.permanentTag);
  });
}

function findBeat(scene, id) {
  return scene?.beats.find(beat => beat.id === id);
}

export function applyVisualCue(stage, {expressions, focus}) {
  Object.assign(stage.expressions, expressions);
  if (focus !== undefined) stage.focus = focus;
}

function lineSegments(beat, step) {
  return beat.variants ? beat.variants.find(variant => variant.id === step.variant)?.segments : beat.segments;
}

function resolveBeat(game, scene, id) {
  const state = game.dialogue;
  while (id) {
    const beat = findBeat(scene, id);
    if (!beat || beat.type === 'end') break;
    const next = beat.next ?? scene.beats[scene.beats.indexOf(beat) + 1]?.id;
    const step = {beat:id};
    state.path.push(step);
    if (beat.type === 'branch') {
      id = beat.branches.find(branch => dialogueMatches(game, branch.when)).to;
    } else if (beat.type === 'grant') {
      game.tags.addRunTag(beat.tag);
      id = next;
    } else {
      state.beat = id;
      state.focus = beat.speaker ?? null;
      if (beat.type === 'choice') {
        state.options = beat.options.filter(option => dialogueMatches(game, option.when)).map(option => option.id);
      } else if (beat.variants) {
        const eligible = beat.variants.filter(variant => dialogueMatches(game, variant.when));
        step.variant = eligible[Math.floor(game.dialogueRng() * eligible.length)].id;
      }
      return;
    }
  }
  game.dialogue = null;
}

function combatSceneId(encounter) {
  return 'combat-' + encounter;
}

function combatScene(game, picks) {
  const encounter = game.battle?.encounter;
  const pool = game.combatDialogue[encounter];
  if (!pool || !Array.isArray(picks) || !picks.length || picks.length > 2) return null;
  const speakers = new Set();
  const beats = [];
  for (const pick of picks) {
    if (!Array.isArray(pick)) return null;
    const [speaker, variant] = pick;
    if (speakers.has(speaker) || !game.characterIds?.includes(speaker) ||
        !Number.isInteger(variant) || !pool[speaker]?.[variant]) return null;
    speakers.add(speaker);
    const line = pool[speaker][variant];
    const text = typeof line === 'string' ? line :
      game.tags.hasRunTag(line.runTag) ? line.taggedText : line.text;
    beats.push({id:speaker, type:'line', speaker, segments:[{text}]});
  }
  return {
    id:combatSceneId(encounter), trigger:{on:'battle', encounter}, skippable:true,
    cast:{left:[...speakers]}, beats,
  };
}

export function activeDialogueScene(game) {
  const {scene, combatLines} = game.dialogue;
  if (combatLines === undefined) return game.dialogueScenes.find(entry => entry.id === scene);
  if (scene === combatSceneId(game.battle?.encounter)) return combatScene(game, combatLines);
}

function pickCombatLines(game, encounter, pool) {
  const available = game.characterIds?.filter(id => Object.hasOwn(pool, id)) ?? [];
  if (!available.length) return [];
  const boss = (game.previewEncounters ?? encounters)[encounter]?.tier === 'boss';
  const roll = boss ? 1 : game.dialogueRng();
  // Leave one in five ordinary fights uninterrupted, and split the rest evenly.
  const count = Math.min(available.length, roll < .2 ? 0 : roll < .6 ? 1 : 2);
  return Array.from({length:count}, () => {
    const index = Math.floor(game.dialogueRng() * available.length);
    const [speaker] = available.splice(index, 1);
    return [speaker, Math.floor(game.dialogueRng() * pool[speaker].length)];
  });
}

function availableCampConversation(game, {id, cast:{left, right}}) {
  return !game.campConversationsSeen?.includes(id) &&
    [...left, ...right].every(member => game.characterIds?.includes(member));
}

function pickCampConversation(game, scenes) {
  const pairs = new Map();
  for (const scene of scenes) {
    const {left, right} = scene.cast;
    if (!availableCampConversation(game, scene)) continue;
    const key = [left[0], right[0]].sort().join('/');
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push(scene);
  }

  // Let each pair speak once before selecting a second conversation for any pair.
  const groups = [...pairs.values()];
  const mostRemaining = Math.max(0, ...groups.map(group => group.length));
  const eligible = groups.filter(group => group.length === mostRemaining).flat();
  if (eligible.length) return eligible[Math.floor(game.dialogueRng() * eligible.length)];
}

export function dialogueCandidates(game, on, encounter) {
  const pool = on === 'battle' ? game.combatDialogue[encounter] : undefined;
  const unranked = Number.MIN_SAFE_INTEGER - 1;
  return game.dialogueScenes.filter(({trigger, combatFallback, retired}) =>
    !retired && trigger.on === on && trigger.encounter === encounter && !(pool && combatFallback))
    .sort((a, b) => (b.priority ?? unranked) - (a.priority ?? unranked));
}

export function enterDialogue(game, on, encounter) {
  const pool = on === 'battle' ? game.combatDialogue[encounter] : undefined;
  const candidates = dialogueCandidates(game, on, encounter)
    .filter(scene => dialogueMatches(game, scene.trigger.when));
  const ranked = candidates.find(scene => scene.priority !== undefined &&
    (!scene.campPair || availableCampConversation(game, scene)));
  const conversations = candidates.filter(scene => scene.campPair && scene.priority === undefined);
  let scene = ranked;
  if (!scene) {
    scene = conversations.length ? pickCampConversation(game, conversations) :
      candidates.find(entry => !entry.campPair && (on !== 'camp' ||
        !game.dialogueScenes.some(candidate => candidate.campPair) || entry.trigger.when));
  }
  if (scene?.campPair) game.campConversationsSeen = [...(game.campConversationsSeen ?? []), scene.id];
  let combatLines;
  if (!scene && pool) {
    combatLines = pickCombatLines(game, encounter, pool);
    scene = combatScene(game, combatLines);
  }
  if (!scene) return;
  game.dialogue = {
    scene:scene.id, beat:null, path:[], history:[], expressions:{}, focus:null, options:[],
    ...(combatLines ? {combatLines} : {}),
  };
  resolveBeat(game, scene, scene.beats[0].id);
  return scene.id;
}

export function currentDialogue(game) {
  const state = game?.dialogue;
  if (!state) return null;
  const scene = activeDialogueScene(game);
  const beat = findBeat(scene, state.beat);
  const segments = lineSegments(beat, state.path.at(-1)) ?? [];
  return {
    scene:scene.id, beat:beat.id, cast:castSides(scene.cast), skippable:scene.skippable === true,
    speaker:beat.speaker ?? null, name:playableCharacters[beat.speaker]?.name ?? foes[beat.speaker]?.name ?? null,
    segments, text:segments.map(segment => segment.text).join(''),
    choices:state.options.map(id => beat.options.find(option => option.id === id)),
    history:state.history, expressions:state.expressions, focus:state.focus,
  };
}

export function dialogueAction(game, action, value) {
  const view = currentDialogue(game);
  if (!view) return false;
  if (action === 'dialogue-skip' && view.skippable) {
    game.dialogue = null;
    return true;
  }
  const state = game.dialogue;
  const scene = activeDialogueScene(game);
  const beat = findBeat(scene, state.beat);
  if (action === 'dialogue-choose') {
    const choice = view.choices.find(option => option.id === value);
    if (!choice) return false;
    state.path.at(-1).option = choice.id;
    state.history.push({name:'You', text:choice.text});
    state.options = [];
    resolveBeat(game, scene, choice.to);
  } else if (action === 'dialogue-advance' && !view.choices.length) {
    for (const segment of view.segments) applyVisualCue(state, segment);
    state.history.push({name:view.name, text:view.text});
    resolveBeat(game, scene, beat.next ?? scene.beats[scene.beats.indexOf(beat) + 1]?.id);
  } else {
    return false;
  }
  return true;
}

export function restoreDialogue(game) {
  const state = game.dialogue;
  if (!state) return;
  const scene = activeDialogueScene(game);
  const beat = findBeat(scene, state.beat);
  const expectedPhase = {opening:'map', camp:'camp', battle:'battle', victory:'victory'}[scene?.trigger.on];
  const validStep = step => {
    const entry = findBeat(scene, step?.beat);
    return entry && (!entry.variants || lineSegments(entry, step)) &&
      (step.option === undefined || entry.options?.some(option => option.id === step.option));
  };
  if (game.phase !== expectedPhase ||
      (expectedPhase === 'battle' && scene.trigger.encounter !== game.battle.encounter) ||
      !['line', 'narration', 'choice'].includes(beat?.type) ||
      !Array.isArray(state.path) || state.path.at(-1)?.beat !== state.beat || !state.path.every(validStep) ||
      !Array.isArray(state.history) || !state.history.every(item =>
        (item?.name === null || typeof item?.name === 'string') && typeof item.text === 'string') ||
      !state.expressions || typeof state.expressions !== 'object' ||
      !Array.isArray(state.options) ||
      (beat.type === 'choice' ? !state.options.length || !state.options.every(id =>
        beat.options.some(option => option.id === id)) : state.options.length)) {
    game.dialogue = null;
  }
}
