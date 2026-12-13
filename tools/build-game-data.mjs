import {access, readdir, readFile, writeFile} from 'node:fs/promises';
import {parseDocument} from 'yaml';
import {formatJSON, generatedFiles, readStudioSource, sourceFiles, validateStudio} from '../studio-source.mjs';

const root = new URL('../',import.meta.url);
async function walk(directory) {
  const entries = await readdir(new URL(directory,root),{withFileTypes:true});
  return (await Promise.all(entries.map(entry => {
    const path = directory + entry.name;
    return entry.isDirectory() ? walk(path + '/') : entry.isFile() ? [path] : [];
  }))).flat();
}

const source = {
  root,
  check:url => access(url),
  list:url => readdir(url),
  read:url => readFile(url,'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }),
  paths:() => walk('assets/'),
};

try {
  const {snapshot} = await readStudioSource(source,parseDocument);
  const output = [...validateStudio(snapshot),formatJSON(snapshot.assets)];
  const check = process.argv.includes('--check');
  for (const [index,path] of [...generatedFiles,sourceFiles.assets].entries()) {
    const file = new URL(path,root);
    if (!check) await writeFile(file,output[index]);
    else if ((await source.read(file))?.replace(/\r\n/g,'\n') !== output[index]) {
      throw new Error(path + ' is out of date. Run npm run build:data.');
    }
  }
  console.log('Enemy, game data, dialogue and asset files ' + (check ? 'verified.' : 'generated.'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
