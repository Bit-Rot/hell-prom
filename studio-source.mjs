import {eldritchEncounters, eldritchFoes} from './eldritch-catalogue.mjs';
import {gameData as publishedData} from './game-data.mjs';
import {compileEnemies, normalizeEnemyRecord, renderCatalogue} from './enemy-source.mjs';
import {encounters as legacyEncounters, foes as legacyFoes} from './legacy-encounters.mjs';
import {createDialogueSource, generateCatalogue} from './dialogue-source.mjs';
import {validateCombatPool, validateDialogueScenes} from './dialogue-schema.mjs';
import {generateGameData, validateGameData} from './game-data-source.mjs';
import {applyStudioEdits, changesIn, currentEdits, recordSections, recordsIn} from './studio-draft.mjs';
import {validateDisplayNames} from './studio-names.mjs';
import {expressions, dialogueSounds, portraitPath} from './dialogue.mjs';
import {playableIds} from './roster.mjs';
import {sameBytes, verifyPortraitUpload} from './studio-portraits.mjs';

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
  for (const enemy of snapshot.enemyData.enemies) {
    if (snapshot.portraitImages?.[enemy.portrait]) assets.add(enemy.portrait);
  }
  const compiled = compileEnemies(snapshot.enemyData,{hasAsset:path => assets.has(path),statuses:snapshot.gameData.statuses});
  validateGameData(snapshot.gameData,compiled.encounters,assets);
  for (const [label,published,draft] of [
    ['Enemy',eldritchFoes,compiled.foes],['Encounter',eldritchEncounters,compiled.encounters],
    ['Event',publishedData.events,snapshot.gameData.events],
  ]) {
    for (const id of Object.keys(published)) {
      if (!Object.hasOwn(draft,id)) throw new Error(label + ' ' + id + ' was removed. Disable the record to keep existing saves playable.');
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
  if (!Object.hasOwn(events,id) || events[id].retired) throw new Error(owner + ' references unknown or disabled event ' + id);
}

export function validateStudio(snapshot) {
  for (const section of ['enemies','encounters','characters','cards','relics','statuses','enemyEffects','playerDebuffs','obstructions','events']) {
    const names = Object.values(recordsIn(snapshot,section)).map(record => Array.isArray(record) ? record[0] : record.name);
    validateDisplayNames(names,recordSections[section]);
  }
  const {compiled,context,assets} = compileStudio(snapshot);
  for (const enemy of snapshot.enemyData.enemies) {
    validateDisplayNames(enemy.moves.map(move => move.label),enemy.name + '’s moves');
  }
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
    if (!Object.hasOwn(compiled.encounters,id)) throw new Error('Unknown Combat Banter encounter ' + id);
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
  enemyData.enemies = enemyData.enemies.map(enemy => normalizeEnemyRecord(enemy,gameData.statuses));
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
  const {compiled,context,assets:assetPaths} = compileStudio(draft);
  const files = new Map();
  const url = path => new URL(path,source.root);
  const images = new Map();
  for (const [path,base64] of Object.entries(draft.portraitImages ?? {})) {
    const bytes = await verifyPortraitUpload(path,base64);
    if (!assetPaths.has(path)) continue;
    const existing = await source.readBytes(url(path));
    if (existing && !sameBytes(existing,bytes)) throw new Error('A different portrait already exists on main at ' + path);
    const file = {base64};
    images.set(path,file);
    if (!existing) files.set(path,file);
  }
  draft.assets = assetList([...assetPaths]);
  delete draft.portraitImages;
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
  const expected = new Map([...files,...images]);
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
