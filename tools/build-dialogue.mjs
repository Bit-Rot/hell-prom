import {access, readFile, readdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseDocument} from 'yaml';
import {dialogueSounds, expressions, portraitPath} from '../dialogue.mjs';
import {mapping, validateCombatPool, validateDialogueScenes, validateScene} from '../dialogue-schema.mjs';
import {eldritchEncounters} from '../eldritch-catalogue.mjs';
import {playableIds} from '../roster.mjs';

export {validateScene};

const root = new URL('../', import.meta.url);
async function readYaml(file, overrides = new Map()) {
  const document = parseDocument(overrides.get(file.href) ?? await readFile(file, 'utf8'));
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

export async function readScene(file, overrides) {
  const scene = validateScene(await readYaml(file, overrides), String(file));
  await checkPortraits(scene.cast);
  return scene;
}

async function readCampConversations(overrides, sources) {
  const directory = new URL('content/dialogue/camp/', root);
  const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file)).sort();
  const scenes = [];
  const seenPairs = new Set();
  for (const file of files) {
    const url = new URL(file, directory);
    const data = await readYaml(url, overrides);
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
    for (const [index, draft] of data.scenes.entries()) {
      const {when, ...content} = draft ?? {};
      const trigger = when === undefined ? {on:'camp'} : {on:'camp', when};
      const scene = {...content, trigger, skippable:true, campPair:true, cast};
      scenes.push(validateScene(scene, file + ': ' + draft?.id));
      sources.set(scene.id, {url, path:['scenes', index]});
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

async function readCombatDialogue(overrides, sources) {
  const directory = new URL('content/combat-dialogue/', root);
  const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file)).sort();
  const dialogue = {};
  for (const file of files) {
    const url = new URL(file, directory);
    const entries = await readYaml(url, overrides);
    if (!mapping(entries)) throw new Error(file + ': expected a mapping of encounters to speakers');
    for (const [id, pool] of Object.entries(entries)) {
      const label = file + ': ' + id;
      if (!Object.hasOwn(eldritchEncounters, id)) throw new Error(label + ' is not a campaign encounter');
      if (Object.hasOwn(dialogue, id)) throw new Error(label + ' has another dialogue entry');
      validateCombatPool(pool, label);
      sources.set(id, {url, path:[id]});
      dialogue[id] = pool;
    }
  }
  for (const id of Object.keys(eldritchEncounters)) {
    if (!Object.hasOwn(dialogue, id)) throw new Error('Missing combat dialogue for ' + id);
  }
  return dialogue;
}

export async function readCatalogue(overrides = new Map()) {
  const directory = new URL('content/dialogue/', root);
  const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file)).map(file => new URL(file, directory).href);
  for (const href of overrides.keys()) {
    if (new URL('.', href).href === directory.href && !files.includes(href)) files.push(href);
  }
  const sceneSources = new Map();
  const combatSources = new Map();
  const scenes = [];
  for (const href of files.sort()) {
    const url = new URL(href);
    const scene = await readScene(url, overrides);
    sceneSources.set(scene.id, {url, path:[]});
    scenes.push(scene);
  }
  scenes.push(...await readCampConversations(overrides, sceneSources));
  validateDialogueScenes(scenes);
  for (const sound of Object.values(dialogueSounds)) await access(new URL(sound, root));
  const combatDialogue = await readCombatDialogue(overrides, combatSources);
  return {scenes, combatDialogue, sceneSources, combatSources};
}

export const catalogueUrl = new URL('dialogue-scenes.mjs', root);

export function generateCatalogue({scenes, combatDialogue}) {
  return '// Generated by tools/build-dialogue.mjs.\n' +
    'export const dialogueScenes = ' + JSON.stringify(scenes, null, 2) + ';\n' +
    'export const combatDialogue = ' + JSON.stringify(combatDialogue, null, 2) + ';\n';
}

async function build(check) {
  const output = catalogueUrl;
  const generated = generateCatalogue(await readCatalogue());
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
