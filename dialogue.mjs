import {foes} from './encounters.mjs';
import {playableCharacters} from './roster.mjs';

export const castLimits = {left:5, right:2};
export const expressions = ['neutral', 'happy', 'angry', 'surprised'];
export const dialogueSounds = {'lantern-rattle':'./assets/dialogue/lantern-rattle.wav'};
export const portraitPath = (character, expression) => Object.hasOwn(playableCharacters, character) ?
  './assets/dialogue/' + character + '/' + expression + '.webp' : './assets/' + character + '.webp';

function castSides(cast) {
  // Earlier fixture traces embed their scene with the original four position keys.
  return {
    left:cast.left ?? [cast['left-outer'], cast['left-inner']].filter(Boolean),
    right:cast.right ?? [cast['right-outer'], cast['right-inner']].filter(Boolean),
  };
}

function matches(game, conditions = []) {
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
      id = beat.branches.find(branch => matches(game, branch.when)).to;
    } else if (beat.type === 'grant') {
      game.tags.addRunTag(beat.tag);
      id = next;
    } else {
      state.beat = id;
      state.focus = beat.speaker ?? null;
      if (beat.type === 'choice') {
        state.options = beat.options.filter(option => matches(game, option.when)).map(option => option.id);
      } else if (beat.variants) {
        const eligible = beat.variants.filter(variant => matches(game, variant.when));
        step.variant = eligible[Math.floor(game.dialogueRng() * eligible.length)].id;
      }
      return;
    }
  }
  game.dialogue = null;
}

export function enterDialogue(game, on, encounter) {
  const scene = game.dialogueScenes.find(({trigger}) =>
    trigger.on === on && trigger.encounter === encounter && matches(game, trigger.when));
  if (!scene) return;
  game.dialogue = {
    scene:scene.id, beat:null, path:[], history:[], expressions:{}, focus:null, options:[],
  };
  resolveBeat(game, scene, scene.beats[0].id);
}

export function currentDialogue(game) {
  const state = game?.dialogue;
  if (!state) return null;
  const scene = game.dialogueScenes.find(scene => scene.id === state.scene);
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
  const scene = game.dialogueScenes.find(scene => scene.id === state.scene);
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
  const scene = game.dialogueScenes.find(scene => scene.id === state.scene);
  const beat = findBeat(scene, state.beat);
  const expectedPhase = {opening:'map', camp:'camp', battle:'battle'}[scene?.trigger.on];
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
