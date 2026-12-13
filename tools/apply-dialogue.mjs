import {randomUUID} from 'node:crypto';
import {readFile, rename, rm, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {planDialogueEdits} from './build-dialogue.mjs';

export {planDialogueEdits};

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
