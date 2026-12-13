import {eldritchEncounters, eldritchFoes} from './eldritch-catalogue.mjs';
import {gameData as publishedData} from './game-data.mjs';
import {compileEnemies, normalizeEnemyMove, renderCatalogue} from './enemy-source.mjs';
import {encounters as legacyEncounters, foes as legacyFoes} from './legacy-encounters.mjs';
import {createDialogueSource, generateCatalogue} from './dialogue-source.mjs';
import {validateCombatPool, validateDialogueScenes} from './dialogue-schema.mjs';
import {generateGameData, validateGameData} from './game-data-source.mjs';
import {applyStudioEdits, changesIn, currentEdits} from './studio-draft.mjs';
import {expressions, dialogueSounds, portraitPath} from './dialogue.mjs';
import {playableIds} from './roster.mjs';

export const sourceFiles = {
  enemyData:'content/enemies.json',
  gameData:'content/game-data.json',
  assets:'content/studio-assets.json',
};
export const generatedFiles = ['eldritch-catalogue.mjs','game-data.mjs','dialogue-scenes.mjs'];
export const assetList = paths => paths.filter(path => path.startsWith('assets/')).sort();
export const formatJSON = value => JSON.stringify(value,null,2) + '\n';

function compileStudio(snapshot) {
  const assets = new Set(snapshot.assets);
  const compiled = compileEnemies(snapshot.enemyData,{hasAsset:path => assets.has(path),statuses:snapshot.gameData.statuses});
  validateGameData(snapshot.gameData,compiled.encounters,assets);
  for (const [label,published,draft] of [
    ['Enemy',eldritchFoes,compiled.foes],['Encounter',eldritchEncounters,compiled.encounters],
    ['Event',publishedData.events,snapshot.gameData.events],
  ]) {
    for (const id of Object.keys(published)) {
      if (!Object.hasOwn(draft,id)) throw new Error(label + ' ' + id + ' was removed. Retire the record to keep existing saves playable.');
    }
  }
  const context = {
    foes:{...legacyFoes,...compiled.foes}, encounters:{...legacyEncounters,...compiled.encounters},
    events:snapshot.gameData.events,
  };
  return {compiled,context,assets};
}

function checkCallback(value, events, owner) {
  if (typeof value !== 'string' || !value.startsWith('event-completed:')) return;
  const id = value.slice('event-completed:'.length);
  if (!Object.hasOwn(events,id) || events[id].retired) throw new Error(owner + ' references unknown or retired event ' + id);
}

export function validateStudio(snapshot) {
  const {compiled,context,assets} = compileStudio(snapshot);
  validateDialogueScenes(snapshot.scenes,context);
  for (const scene of snapshot.scenes) {
    for (const id of Object.values(scene.cast).flat()) {
      for (const expression of playableIds.includes(id) ? expressions : ['neutral']) {
        const image = portraitPath(id,expression,context.foes).slice(2);
        if (!assets.has(image)) throw new Error(scene.id + ': missing portrait ' + image);
      }
    }
  }
  for (const sound of Object.values(dialogueSounds)) {
    if (!assets.has(sound.slice(2))) throw new Error('Missing dialogue sound ' + sound);
  }
  for (const [id,pool] of Object.entries(snapshot.combatDialogue)) {
    if (!Object.hasOwn(compiled.encounters,id)) throw new Error('Unknown combat remark encounter ' + id);
    validateCombatPool(pool,id);
    if (compiled.encounters[id].retired) continue;
    for (const line of Object.values(pool).flat()) checkCallback(line.runTag,snapshot.gameData.events,id);
  }
  return [renderCatalogue(compiled),generateGameData(snapshot.gameData),generateCatalogue(snapshot)];
}

async function readJSON(source,path) {
  const data = await source.read(new URL(path,source.root));
  if (data === null) throw new Error('Missing source file ' + path);
  return JSON.parse(data.replace(/^\uFEFF/,''));
}

export async function readStudioSource(source,parseDocument) {
  const [enemyData,gameData,paths] = await Promise.all([
    readJSON(source,sourceFiles.enemyData),readJSON(source,sourceFiles.gameData),source.paths(),
  ]);
  const snapshot = {enemyData,gameData,assets:assetList(paths)};
  const {compiled,context} = compileStudio(snapshot);
  for (const enemy of enemyData.enemies) {
    enemy.moves = enemy.moves.map(move => normalizeEnemyMove(move,gameData.statuses));
  }
  const dialogue = createDialogueSource(source,parseDocument,{context,combatEncounters:compiled.encounters});
  const {scenes,combatDialogue,sceneSources,combatSources} = await dialogue.readCatalogue();
  Object.assign(snapshot,{scenes,combatDialogue});
  return {snapshot,sceneSources,combatSources};
}

export async function planStudioEdits(source,parseDocument,edits) {
  const current = await readStudioSource(source,parseDocument);
  const draft = applyStudioEdits(current.snapshot,changesIn(edits));
  const generated = validateStudio(draft);
  const changes = currentEdits(current.snapshot,draft);
  const {compiled,context} = compileStudio(draft);
  const files = new Map();
  const url = path => new URL(path,source.root);
  if (changes.some(({section}) => section === 'enemies' || section === 'encounters')) {
    files.set(sourceFiles.enemyData,formatJSON(draft.enemyData));
  }
  if (changes.some(({section}) => !['enemies','encounters','scenes','combat'].includes(section))) {
    files.set(sourceFiles.gameData,formatJSON(draft.gameData));
  }
  const dialogue = createDialogueSource(source,parseDocument,{context,combatEncounters:compiled.encounters});
  if (changes.some(({section}) => ['scenes','combat'].includes(section))) {
    const original = await source.read(url(generatedFiles[2]));
    const changesByKind = {
      scenes:changes.filter(change => change.section === 'scenes'),
      combat:changes.filter(change => change.section === 'combat').map(change => ({...change,encounter:change.id})),
    };
    const written = await dialogue.writeDialogueChanges(current,changesByKind,original);
    for (const [href,value] of written.files) files.set(source.pathOf(new URL(href)),value);
    generated[2] = written.generated;
    draft.scenes = written.catalogue.scenes;
    draft.combatDialogue = written.catalogue.combatDialogue;
  }
  const expected = new Map(files);
  for (const [index,path] of generatedFiles.entries()) {
    if (generated[index] !== await source.read(url(path))) files.set(path,generated[index]);
    expected.set(path,generated[index]);
  }
  const assets = formatJSON(draft.assets);
  if (assets !== await source.read(url(sourceFiles.assets))) {
    files.set(sourceFiles.assets,assets);
    expected.set(sourceFiles.assets,assets);
  }
  return {files,expected,snapshot:draft};
}
