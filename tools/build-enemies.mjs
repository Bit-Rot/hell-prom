import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {compileEnemies, renderCatalogue} from '../enemy-source.mjs';
import {statuses} from '../statuses.mjs';

const source = new URL('../content/enemies.json',import.meta.url);
const output = fileURLToPath(new URL('../eldritch-catalogue.mjs',import.meta.url));
export {renderCatalogue};

export function compileCatalogue(data, hasPortrait) {
  const hasAsset = path => hasPortrait ? hasPortrait(path.replace(/^assets\//,'').replace(/\.webp$/,'')) :
    existsSync(new URL('../' + path,import.meta.url));
  return compileEnemies(data,{hasAsset,statuses});
}

function requireAt(ok,path,message) {
  if (!ok) throw new Error(path + ': ' + message);
}

function samePath(first,second) {
  return process.platform === 'win32' ? first.toLowerCase() === second.toLowerCase() : first === second;
}

function writeGenerated(target,contents) {
  const temporary = target + '.tmp-' + randomUUID();
  const mode = existsSync(target) ? statSync(target).mode & 0o777 : 0o644;
  try {
    mkdirSync(dirname(target),{recursive:true});
    writeFileSync(temporary,contents,{flag:'wx',mode});
    renameSync(temporary,target);
  } finally {
    rmSync(temporary,{force:true});
  }
}

function main() {
  const {values} = parseArgs({options:{check:{type:'boolean'},output:{type:'string'},mirror:{type:'string'}}});
  requireAt(!values.output || !values.mirror,'arguments','use either --output or --mirror');
  const target = values.output ? resolve(values.output) : output;
  const input = fileURLToPath(source);
  requireAt(!samePath(target,input),target,'the generated catalogue needs a different path from the source JSON');
  let json, compiled;
  try {
    json = readFileSync(source,'utf8').replace(/\r\n/g,'\n');
    compiled = compileCatalogue(JSON.parse(json.replace(/^\uFEFF/,'')));
  } catch (error) {
    throw new Error(input + ': ' + error.message);
  }
  const generated = renderCatalogue(compiled);
  const files = [[target,generated]];
  if (values.mirror) {
    const root = resolve(values.mirror);
    const runtime = resolve(root,'eldritch-catalogue.mjs');
    requireAt(!samePath(runtime,output) && existsSync(runtime),root,'expected a separate checkout with eldritch-catalogue.mjs');
    files.push([runtime,generated],[resolve(root,'content/enemies.json'),json]);
  }
  for (const [path,contents] of files) {
    if (values.check) {
      requireAt(existsSync(path) && readFileSync(path,'utf8').replace(/\r\n/g,'\n') === contents,path,
        'catalogue is stale or missing. Rerun the build without --check');
    } else {
      writeGenerated(path,contents);
    }
  }
  console.log(Object.keys(compiled.foes).length + ' enemies and ' + Object.keys(compiled.encounters).length +
    ' encounters ' + (values.check ? 'verified' : 'written') + ' in ' + target);
  if (values.mirror) console.log('JSON and game module ' + (values.check ? 'verified' : 'mirrored') + ' in ' + resolve(values.mirror));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
