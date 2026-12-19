import {encounters, foes} from './encounters.mjs';
import {matchesGameplayConditions as dialogueMatches} from './gameplay-tags.mjs';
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

export {dialogueMatches};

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

function combatLineText(game,line) {
  return typeof line === 'string' ? line :
    game.tags.hasRunTag(line.runTag) ? line.taggedText : line.text;
}

function combatScene(game, picks) {
  const encounter = game.battle?.encounter;
  const pool = game.combatDialogue[encounter];
  if (!Array.isArray(picks) || !picks.length || picks.length > 2) return null;
  const speakers = new Set();
  const beats = [];
  for (const pick of picks) {
    if (!Array.isArray(pick)) return null;
    const [speaker, selected] = pick;
    if (speakers.has(speaker) || !game.characterIds?.includes(speaker)) return null;
    const legacyLine = Number.isInteger(selected) ? pool?.[speaker]?.[selected] : undefined;
    const text = legacyLine ? combatLineText(game,legacyLine) : selected;
    if (typeof text !== 'string' || !text.trim()) return null;
    speakers.add(speaker);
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
  const available = [];
  for (const speaker of game.characterIds ?? []) {
    const lines = pool[speaker]?.filter(line => dialogueMatches(game,line.when));
    if (lines?.length) available.push({speaker,lines});
  }
  if (!available.length) return [];
  const boss = (game.previewEncounters ?? encounters)[encounter]?.tier === 'boss';
  const roll = boss ? 1 : game.dialogueRng();
  // Leave one in five ordinary fights uninterrupted, and split the rest evenly.
  const count = Math.min(available.length, roll < .2 ? 0 : roll < .6 ? 1 : 2);
  return Array.from({length:count}, () => {
    const index = Math.floor(game.dialogueRng() * available.length);
    const [{speaker,lines}] = available.splice(index, 1);
    const line = lines[Math.floor(game.dialogueRng() * lines.length)];
    return [speaker,combatLineText(game,line)];
  });
}

function castPresent(game, scene) {
  const {left,right} = castSides(scene.cast);
  return [...left,...right].every(id => !Object.hasOwn(playableCharacters,id) || game.characterIds?.includes(id));
}

export function sceneMatches(game, scene) {
  return castPresent(game,scene) && dialogueMatches(game,scene.trigger.when);
}

export function dialogueCandidates(game, on, encounter) {
  const unranked = Number.MIN_SAFE_INTEGER - 1;
  return game.dialogueScenes.filter(({trigger,retired}) =>
    !retired && trigger.on === on && trigger.encounter === encounter)
    .sort((a, b) => (b.priority ?? unranked) - (a.priority ?? unranked));
}

export function enterDialogue(game, on, encounter) {
  const pool = on === 'battle' ? game.combatDialogue[encounter] : undefined;
  const candidates = dialogueCandidates(game, on, encounter)
    .filter(scene => sceneMatches(game,scene));
  const selectLegacyCamp = on === 'camp' ? game.dialogueScenes.selectLegacyCamp : undefined;
  let scene = selectLegacyCamp ? selectLegacyCamp(game,candidates) : candidates[0];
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
  const expectedPhase = {opening:'map', camp:'camp', battle:'battle', victory:'victory', room:'room'}[scene?.trigger.on];
  const validStep = step => {
    const entry = findBeat(scene, step?.beat);
    return entry && (!entry.variants || lineSegments(entry, step)) &&
      (step.option === undefined || entry.options?.some(option => option.id === step.option));
  };
  if (!scene || game.phase !== expectedPhase || !castPresent(game,scene) ||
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
