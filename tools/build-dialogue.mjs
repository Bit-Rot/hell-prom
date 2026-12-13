import {access, readFile, readdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseDocument} from 'yaml';
import {castLimits, dialogueSounds, expressions, portraitPath} from '../dialogue.mjs';
import {eldritchEncounters} from '../eldritch-catalogue.mjs';
import {encounters, foes} from '../encounters.mjs';
import {playableIds} from '../roster.mjs';

const root = new URL('../', import.meta.url);
const idPattern = /^[a-z][a-z0-9-]*$/;
const hasText = value => typeof value === 'string' && !!value.trim();
const mapping = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => Array.isArray(value) && value.length > 0;

export function validateScene(scene, source = 'scene') {
  const require = (condition, message) => {
    if (!condition) throw new Error(source + ': ' + message);
  };
  const fields = (data, keys, label) => {
    require(mapping(data), label + ' must be a mapping');
    for (const key of Object.keys(data)) require(keys.includes(key), label + ' has unknown field ' + key);
  };
  const identifier = (id, label) => require(typeof id === 'string' && idPattern.test(id), 'invalid ' + label);
  const list = (items, label) => require(nonempty(items), label + ' must be a nonempty list');
  const ids = (items, label) => {
    list(items, label);
    const seen = new Set();
    for (const item of items) {
      identifier(item?.id, label + ' ID');
      require(!seen.has(item.id), 'duplicate ' + label + ' ID ' + item.id);
      seen.add(item.id);
    }
    return seen;
  };
  const conditions = when => {
    if (when === undefined) return;
    list(when, 'when');
    for (const condition of when) {
      fields(condition, ['party', 'runTag', 'permanentTag'], 'condition');
      require(Object.keys(condition).length === 1, 'condition needs exactly one test');
      if ('party' in condition) require(playableIds.includes(condition.party), 'unknown party member ' + condition.party);
      else require(hasText(Object.values(condition)[0]), 'condition needs a tag');
    }
  };

  fields(scene, ['id', 'trigger', 'skippable', 'combatFallback', 'campPair', 'cast', 'beats'], 'scene');
  identifier(scene.id, 'scene ID');
  fields(scene.trigger, ['on', 'encounter', 'when'], 'trigger');
  const {on, encounter, when} = scene.trigger;
  require(['opening', 'camp', 'battle'].includes(on), 'unknown trigger ' + on);
  require(on === 'battle' ? Object.hasOwn(encounters, encounter) : encounter === undefined, 'invalid trigger encounter');
  conditions(when);
  require(scene.combatFallback === undefined || (on === 'battle' && scene.combatFallback === true),
    'combatFallback must be true and used on a battle scene');
  require(scene.skippable === undefined || typeof scene.skippable === 'boolean', 'skippable must be a boolean');
  fields(scene.cast, Object.keys(castLimits), 'cast');
  for (const [side, members] of Object.entries(scene.cast)) {
    require(Array.isArray(members) && members.length <= castLimits[side],
      'cast ' + side + ' must list up to ' + castLimits[side] + ' characters outside to inside');
  }
  const cast = Object.values(scene.cast).flat();
  require(cast.length > 0 && new Set(cast).size === cast.length &&
    cast.every(id => typeof id === 'string' && (playableIds.includes(id) || Object.hasOwn(foes, id))), 'invalid cast');
  const beatIds = ids(scene.beats, 'beat');
  if (scene.campPair !== undefined) {
    require(scene.campPair === true && on === 'camp' && scene.cast.left?.length === 1 &&
      scene.cast.right?.length === 1 && cast.every(id => playableIds.includes(id)),
    'campPair needs one party member on each side of a camp scene');
    require(cast.every(id => scene.beats.some(beat => beat.type === 'line' && beat.speaker === id)),
      'both camp partners must speak');
  }
  const edges = new Map();
  const target = (id, label) => require(beatIds.has(id), label + ' references unknown beat ' + id);

  function checkSegments(segments) {
    list(segments, 'segments');
    for (const segment of segments) {
      fields(segment, ['text', 'expressions', 'focus', 'pause', 'sound'], 'segment');
      require(hasText(segment.text), 'segment needs text');
      require(segment.focus === undefined || segment.focus === null || cast.includes(segment.focus), 'focus must be in the cast or null');
      require(segment.sound === undefined || Object.hasOwn(dialogueSounds, segment.sound), 'unknown sound ' + segment.sound);
      require(segment.pause === undefined || (Number.isInteger(segment.pause) &&
        segment.pause >= 0 && segment.pause <= 5000), 'pause must be between 0 and 5000 ms');
      if (segment.expressions !== undefined) {
        fields(segment.expressions, cast, 'expressions');
        for (const [id, expression] of Object.entries(segment.expressions)) {
          require(expressions.includes(expression), 'unknown expression ' + expression);
          require(playableIds.includes(id) || expression === 'neutral', id + ' uses its neutral encounter art');
        }
      }
    }
  }

  for (const [index, beat] of scene.beats.entries()) {
    const label = 'beat ' + beat.id;
    const next = beat.next ?? scene.beats[index + 1]?.id;
    const base = ['id', 'type'];
    if (beat.next !== undefined) target(beat.next, label);
    switch (beat.type) {
      case 'line':
      case 'narration':
        fields(beat, [...base, 'next', 'segments', 'variants', ...(beat.type === 'line' ? ['speaker'] : [])], label);
        if (beat.type === 'line') require(cast.includes(beat.speaker), label + ' speaker must be in the cast');
        if (beat.variants === undefined) checkSegments(beat.segments);
        else {
          require(beat.segments === undefined, label + ' needs segments or variants');
          ids(beat.variants, 'variant');
          for (const variant of beat.variants) {
            fields(variant, ['id', 'when', 'segments'], 'variant');
            conditions(variant.when);
            checkSegments(variant.segments);
          }
          require(beat.variants.some(variant => variant.when === undefined), label + ' needs an unconditional variant');
        }
        break;
      case 'branch':
        fields(beat, [...base, 'branches'], label);
        list(beat.branches, label + ' branches');
        for (const branch of beat.branches) {
          fields(branch, ['when', 'to'], 'branch');
          conditions(branch.when);
          target(branch.to, label);
        }
        require(beat.branches.at(-1).when === undefined &&
          beat.branches.slice(0, -1).every(branch => branch.when !== undefined), label + ' needs one final unconditional branch');
        break;
      case 'choice':
        fields(beat, [...base, 'options'], label);
        require(!scene.skippable, label + ' cannot be included in a skippable scene');
        ids(beat.options, 'choice');
        for (const option of beat.options) {
          fields(option, ['id', 'text', 'when', 'to'], 'option');
          require(hasText(option.text), 'option needs text');
          conditions(option.when);
          target(option.to, label);
        }
        require(beat.options.some(option => option.when === undefined), label + ' needs an unconditional choice');
        break;
      case 'grant':
        fields(beat, [...base, 'next', 'tag'], label);
        require(hasText(beat.tag), label + ' needs a run tag');
        break;
      case 'end':
        fields(beat, base, label);
        break;
      default: throw new Error(source + ': ' + label + ' has unknown type ' + beat.type);
    }
    edges.set(beat.id, (beat.options ?? beat.branches)?.map(option => option.to) ??
      (beat.type !== 'end' && next ? [next] : []));
  }
  const visited = new Set();
  function visit(id, path) {
    require(!path.has(id), 'cycle at beat ' + id);
    if (visited.has(id)) return;
    path.add(id);
    for (const next of edges.get(id)) visit(next, path);
    path.delete(id);
    visited.add(id);
  }
  visit(scene.beats[0].id, new Set());
  require(visited.size === beatIds.size, 'unreachable beats: ' + [...beatIds].filter(id => !visited.has(id)).join(', '));
  return scene;
}

async function readYaml(file) {
  const document = parseDocument(await readFile(file, 'utf8'));
  const problems = [...document.errors, ...document.warnings];
  if (problems.length) throw new Error(String(file) + ': ' + problems.map(problem => problem.message).join('\n'));
  return document.toJS({maxAliasCount:0});
}

async function checkPortraits(cast) {
  for (const character of Object.values(cast).flat()) {
    for (const expression of playableIds.includes(character) ? expressions : ['neutral']) {
      await access(new URL(portraitPath(character, expression), root));
    }
  }
}

export async function readScene(file) {
  const scene = validateScene(await readYaml(file), String(file));
  await checkPortraits(scene.cast);
  return scene;
}

async function readCampConversations() {
  const directory = new URL('content/dialogue/camp/', root);
  const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file)).sort();
  const scenes = [];
  const seenPairs = new Set();
  for (const file of files) {
    const data = await readYaml(new URL(file, directory));
    const pair = data?.pair;
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] ||
        !pair.every(id => playableIds.includes(id))) {
      throw new Error(file + ': expected two distinct party members');
    }
    const key = [...pair].sort().join('/');
    if (seenPairs.has(key)) throw new Error(file + ': duplicate camp pair ' + key);
    seenPairs.add(key);
    if (!Array.isArray(data.scenes) || data.scenes.length !== 3) {
      throw new Error(file + ': expected three camp conversations');
    }
    const cast = {left:[pair[0]], right:[pair[1]]};
    for (const draft of data.scenes) {
      const scene = {...draft, trigger:{on:'camp'}, skippable:true, campPair:true, cast};
      scenes.push(validateScene(scene, file + ': ' + draft?.id));
    }
    await checkPortraits(cast);
  }
  for (const [index, left] of playableIds.entries()) {
    for (const right of playableIds.slice(index + 1)) {
      if (!seenPairs.has([left, right].sort().join('/'))) {
        throw new Error('Missing camp conversations for ' + left + ' and ' + right);
      }
    }
  }
  return scenes;
}

async function readCombatDialogue() {
  const directory = new URL('content/combat-dialogue/', root);
  const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file)).sort();
  const dialogue = {};
  for (const file of files) {
    const entries = await readYaml(new URL(file, directory));
    if (!mapping(entries)) throw new Error(file + ': expected a mapping of encounters to speakers');
    for (const [id, pool] of Object.entries(entries)) {
      const label = file + ': ' + id;
      if (!Object.hasOwn(eldritchEncounters, id)) throw new Error(label + ' is not a campaign encounter');
      if (Object.hasOwn(dialogue, id)) throw new Error(label + ' has another dialogue entry');
      if (!mapping(pool) || Object.keys(pool).length !== playableIds.length ||
          !playableIds.every(speaker => Object.hasOwn(pool, speaker))) {
        throw new Error(label + ' must list all five playable characters');
      }
      for (const [speaker, lines] of Object.entries(pool)) {
        const texts = Array.isArray(lines) ? lines.map(line => {
          if (hasText(line)) return line;
          if (mapping(line) && Object.keys(line).length === 3 &&
              [line.text, line.runTag, line.taggedText].every(hasText)) return line.text;
          return null;
        }) : [];
        if (texts.length !== 3 || !texts.every(hasText) || new Set(texts).size !== 3) {
          throw new Error(label + ' needs three distinct lines for ' + speaker);
        }
      }
      dialogue[id] = pool;
    }
  }
  for (const id of Object.keys(eldritchEncounters)) {
    if (!Object.hasOwn(dialogue, id)) throw new Error('Missing combat dialogue for ' + id);
  }
  return dialogue;
}

async function build(check) {
  const directory = new URL('content/dialogue/', root);
  const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file)).sort();
  const scenes = await Promise.all(files.map(file => readScene(new URL(file, directory))));
  scenes.push(...await readCampConversations());
  const sceneIds = new Set();
  for (const {id} of scenes) {
    if (sceneIds.has(id)) throw new Error('Duplicate scene ID ' + id);
    sceneIds.add(id);
  }
  for (const sound of Object.values(dialogueSounds)) await access(new URL(sound, root));
  const combatDialogue = await readCombatDialogue();
  const output = new URL('dialogue-scenes.mjs', root);
  const generated = '// Generated by tools/build-dialogue.mjs.\n' +
    'export const dialogueScenes = ' + JSON.stringify(scenes, null, 2) + ';\n' +
    'export const combatDialogue = ' + JSON.stringify(combatDialogue, null, 2) + ';\n';
  if (check) {
    if (await readFile(output, 'utf8').catch(() => '') !== generated) {
      throw new Error('Dialogue output is stale. Run npm run build:dialogue.');
    }
  } else await writeFile(output, generated);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await build(process.argv.includes('--check')).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
