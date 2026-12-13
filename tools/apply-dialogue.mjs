import {randomUUID} from 'node:crypto';
import {readFile, rename, rm, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseDocument} from 'yaml';
import {applyDialogueEdits, makeDialogueEdits} from '../dialogue-edits.mjs';
import {catalogueUrl, generateCatalogue, readCatalogue} from './build-dialogue.mjs';

const sceneDirectory = new URL('../content/dialogue/', import.meta.url);

export async function planDialogueEdits(edits) {
  const current = await readCatalogue();
  const updated = applyDialogueEdits(current, edits);
  const changes = makeDialogueEdits(current, updated);
  const documents = new Map();
  const originals = new Map();
  async function writeEntry({url, path}, content, isNew = false) {
    if (!documents.has(url.href)) {
      const original = await readFile(url, 'utf8').catch(error => {
        if (error.code !== 'ENOENT' || !isNew) throw error;
        return null;
      });
      if (isNew && original !== null) throw new Error('A dialogue file already exists at ' + fileURLToPath(url));
      originals.set(url.href, original);
      documents.set(url.href, parseDocument(original ?? ''));
    }
    const doc = documents.get(url.href);
    if (path.length) doc.setIn(path, content);
    else doc.contents = doc.createNode(content);
  }

  for (const {after} of changes.scenes) {
    const {id, campPair, cast, skippable, trigger, ...rest} = after;
    const source = current.sceneSources.get(id);
    const content = campPair ?
      {id, ...(trigger.when ? {when:trigger.when} : {}), ...rest} : after;
    await writeEntry(source ?? {url:new URL(id + '.yml', sceneDirectory), path:[]}, content, !source);
  }
  for (const {encounter, after} of changes.combat) {
    await writeEntry(current.combatSources.get(encounter), after);
  }
  const files = new Map([...documents].map(([href, doc]) => [href, doc.toString({lineWidth:0})]));
  if (files.size) {
    const catalogue = generateCatalogue(await readCatalogue(files));
    originals.set(catalogueUrl.href, await readFile(catalogueUrl, 'utf8'));
    files.set(catalogueUrl.href, catalogue);
  }
  return {files, originals};
}

async function writePlan({files, originals}) {
  const staged = new Map();
  const written = [];
  try {
    for (const [href, text] of files) {
      const path = fileURLToPath(href);
      const temporary = path + '.' + randomUUID() + '.tmp';
      await writeFile(temporary, text, {flag:'wx'});
      staged.set(path, {temporary, original:originals.get(href)});
    }
    for (const [path, {original}] of staged) {
      const current = await readFile(path, 'utf8').catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return null;
      });
      if (current !== original) throw new Error(path + ' changed while preparing the edits.');
    }
    for (const [path, {temporary}] of staged) {
      await rename(temporary, path);
      written.push(path);
    }
  } catch (error) {
    for (const path of written.reverse()) {
      const {original} = staged.get(path);
      if (original === null) await rm(path);
      else await writeFile(path, original);
    }
    throw error;
  } finally {
    await Promise.all([...staged.values()].map(({temporary}) => rm(temporary, {force:true})));
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [file, flag] = process.argv.slice(2);
    if (!file || (flag && flag !== '--check')) throw new Error('Usage: npm run apply:dialogue -- <edits.json> [--check]');
    const plan = await planDialogueEdits(JSON.parse(await readFile(file, 'utf8')));
    if (!flag) await writePlan(plan);
    console.log((flag ? 'Validated ' : 'Updated ') + plan.files.size + ' dialogue files.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
