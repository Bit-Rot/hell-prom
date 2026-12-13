import {access, readFile, readdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseDocument} from 'yaml';
import {validateScene} from '../dialogue-schema.mjs';
import {createDialogueSource, generateCatalogue} from '../dialogue-source.mjs';

export {validateScene};

const localSource = {
  root:new URL('../', import.meta.url),
  check:url => access(url),
  list:url => readdir(url),
  read:url => readFile(url, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }),
};

export const {catalogueUrl, planDialogueEdits, readCatalogue, readScene} = createDialogueSource(localSource, parseDocument);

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
