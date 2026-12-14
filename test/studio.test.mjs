import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {eventsById, cards} from '../content.mjs';
import {combatDialogue, dialogueScenes} from '../dialogue-scenes.mjs';
import {currentDialogue, dialogueAction} from '../dialogue.mjs';
import {publishStudio, studioIsLive} from '../dialogue-github.mjs';
import {eldritchEncounters, enemyMoveIds} from '../eldritch-catalogue.mjs';
import {gameData} from '../game-data.mjs';
import {enemyIntent, Game, seededRandom, slotRules} from '../game.mjs';
import {decodeRun, encodeRun} from '../run-storage.mjs';
import {bundleEdits, currentEdits, putRecord} from '../studio-draft.mjs';
import {formatJSON, validateStudio} from '../studio-source.mjs';
import {dialogueGitHubFixture} from './fixtures/dialogue-publish.mjs';

const read = path => readFile(new URL(path,import.meta.url),'utf8');
const [enemyData,assets] = await Promise.all([
  read('../content/enemies.json').then(JSON.parse),
  read('../content/studio-assets.json').then(JSON.parse),
]);
const base = {enemyData,gameData,assets,scenes:dialogueScenes,combatDialogue};
const edits = draft => bundleEdits(currentEdits(base,draft));
const token = 'fixture-token';
const newEnemy = {id:'studio-test-enemy',name:'Test Moth',portrait:'assets/parish-wicklimpet.webp',
  hp:[9,11],moves:[{id:'sweep',label:'Sweep',damage:3}]};
const newEncounter = {
  id:'studio-test-fight',name:'Moth Parade',act:1,tier:'event',enemies:[newEnemy.id],
  when:[{runTag:'studio-found-the-moths'}],grantRunTags:['studio-won-the-moth-fight'],
};
const pool = Object.fromEntries(Object.keys(gameData.characters).map(id => [id,['First.','Second.','Third.']]));

test('a single draft validates cross-references and publishes sources with their generated files', async () => {
  const draft = structuredClone(base);
  putRecord(draft,'enemies',newEnemy.id,newEnemy);
  putRecord(draft,'encounters',newEncounter.id,newEncounter);
  draft.gameData.events['studio-test-event'] = {
    name:'Into the Light',act:1,text:'Moths are waiting.',
    when:[{notRunTag:'studio-won-the-moth-fight'}],
    options:[['Approach','','fight:' + newEncounter.id,{grantRunTags:['studio-took-the-moth-path']}],['Leave','','leave']],
  };
  validateStudio(draft);
  const option = draft.gameData.events['studio-test-event'].options[0];
  option[3].grantRunTags.push('studio-took-the-moth-path');
  assert.throws(() => validateStudio(draft),/duplicate tag/);
  option[3].grantRunTags.pop();
  draft.combatDialogue[newEncounter.id] = {...pool,brock:['Repeated.','Repeated.']};
  assert.throws(() => validateStudio(draft),/distinct, non-empty lines for brock/);
  const variablePool = {...pool,brock:['Only one.'],felix:[],riley:['First.','Second.','Third.','Fourth.']};
  draft.combatDialogue[newEncounter.id] = variablePool;
  draft.scenes.push({id:'studio-test-scene',trigger:{on:'battle',encounter:newEncounter.id},
    priority:10,cast:{left:['brock'],right:[newEnemy.id]},
    beats:[{id:'line',type:'line',speaker:'brock',segments:[{text:'Quite the crowd.'}]}]});
  const {request,pushes,deploy} = await dialogueGitHubFixture({autoDeploy:false});
  const release = await publishStudio(token,edits(draft),{request});
  assert.equal(pushes.length,1);
  const generated = pushes[0].fileChanges.additions.find(file => file.path === 'eldritch-catalogue.mjs');
  const {eldritchEncounters} = await import('data:text/javascript;base64,' + generated.contents);
  assert.deepEqual(eldritchEncounters[newEncounter.id].when,newEncounter.when);
  assert.deepEqual(eldritchEncounters[newEncounter.id].grantRunTags,newEncounter.grantRunTags);
  const publishedEvents = pushes[0].fileChanges.additions.find(file => file.path === 'game-data.mjs');
  const {gameData:publishedData} = await import('data:text/javascript;base64,' + publishedEvents.contents);
  assert.deepEqual(publishedData.events['studio-test-event'],draft.gameData.events['studio-test-event']);
  const publishedDialogue = pushes[0].fileChanges.additions.find(file => file.path === 'dialogue-scenes.mjs');
  const {combatDialogue:publishedBanter} = await import('data:text/javascript;base64,' + publishedDialogue.contents);
  assert.deepEqual(publishedBanter[newEncounter.id],variablePool);
  assert.deepEqual(pushes[0].fileChanges.additions.map(file => file.path).sort(),[
    'content/combat-dialogue/studio.yml','content/dialogue/studio-test-scene.yml','content/enemies.json',
    'content/game-data.json','dialogue-scenes.mjs','eldritch-catalogue.mjs','game-data.mjs',
  ]);
  assert.equal(await studioIsLive(release,request),false);
  deploy();
  assert.equal(await studioIsLive(release,request),true);
  const retry = await publishStudio(token,edits(draft),{request});
  assert.equal(retry.alreadyPublished,true);
  assert.equal(pushes.length,1);
});

test('publishing new portraits verifies their bytes and can resume after the same assets reach main', async () => {
  const bytes = await readFile(new URL('../assets/parish-wicklimpet.webp',import.meta.url));
  const path = 'assets/enemy-portraits/' + createHash('sha256').update(bytes).digest('hex') + '.webp';
  const draft = structuredClone(base);
  putRecord(draft,'enemies',newEnemy.id,{...newEnemy,portrait:path});
  draft.portraitImages = {[path]:bytes.toString('base64')};
  const pending = edits(draft);
  const {request,pushes,deploy} = await dialogueGitHubFixture({autoDeploy:false});

  const changed = structuredClone(pending);
  const altered = Buffer.from(bytes);
  altered[altered.length - 1] ^= 1;
  changed.portraits[path] = altered.toString('base64');
  await assert.rejects(publishStudio(token,changed,{request}),/Portrait file does not match its draft path/);
  assert.equal(pushes.length,0);

  const release = await publishStudio(token,pending,{request});
  assert.ok(release.snapshot.assets.includes(path));
  assert.equal(release.snapshot.portraitImages,undefined);
  assert.deepEqual(Buffer.from(pushes[0].fileChanges.additions.find(file => file.path === path).contents,'base64'),bytes);
  assert.equal(await studioIsLive(release,request),false);
  deploy();
  assert.equal(await studioIsLive(JSON.parse(JSON.stringify(release)),request),true);

  const retry = await publishStudio(token,pending,{request});
  assert.equal(retry.alreadyPublished,true);
  assert.equal(await studioIsLive(retry,request),true);
  assert.equal(pushes.length,1);
});

test('old Studio drafts migrate move fields, authored buffs and descriptive records during publish', async () => {
  const original = enemyData.enemies.find(enemy => enemy.startingEffects?.some(effect => effect.id === 'thorns'));
  const [archived] = enemyData.enemies;
  const {startingEffects,...oldEnemy} = original;
  const buffs = Object.fromEntries(startingEffects.map(effect => [effect.id,effect.stacks]));
  oldEnemy.powers = buffs;
  const oldWicklimpet = {...archived,moves:[
    {id:'seal-the-wax',label:'Seal the Wax',block:5},
    {id:'peel-and-gouge',label:'Peel and Gouge',damage:5},
    {id:'drag-the-rim',label:'Drag the Rim',damage:3},
  ]};
  const revisedWicklimpet = {...oldWicklimpet,moves:[
    {...oldWicklimpet.moves[0],block:6},...oldWicklimpet.moves.slice(1),
  ]};
  const cleftPen = enemyData.enemies.find(enemy => enemy.id === 'archive-cleft-pen');
  const oldPen = {...cleftPen};
  delete oldPen.minion;
  oldPen.leader = 'archive-borrowed-neck';
  oldPen.startingEffects = [{type:'buff',id:'minion',stacks:1}];
  const editedPen = {...oldPen,notes:'Retain the two-hit attack.'};
  const {powers,...withoutPowers} = oldEnemy;
  const next = {...withoutPowers,buffs:{...buffs,thorns:buffs.thorns + 1}};
  const thorns = gameData.enemyEffects.thorns;
  const frail = gameData.playerDebuffs.frail;
  const oldPlow = ['Break Point',gameData.enemyEffects.plow[1]];
  const pending = {version:2,scenes:[],combat:[],records:[
    {section:'enemies',id:original.id,before:oldEnemy,after:next},
    {section:'enemies',id:oldWicklimpet.id,before:oldWicklimpet,after:revisedWicklimpet},
    {section:'enemies',id:oldPen.id,before:oldPen,after:editedPen},
    {section:'enemyPowers',id:'thorns',before:thorns,after:[thorns[0],'Returns damage when hit.']},
    {section:'enemyPowers',id:'plow',before:oldPlow,after:[oldPlow[0],'Breaks momentum.']},
    {section:'playerPowers',id:'frail',before:frail,after:[frail[0],'Reduces Block from cards.']},
  ]};
  const {request} = await dialogueGitHubFixture();
  const {snapshot} = await publishStudio(token,pending,{request});
  const published = snapshot.enemyData.enemies.find(enemy => enemy.id === original.id);
  assert.equal(published.startingEffects.find(effect => effect.id === 'thorns').stacks,next.buffs.thorns);
  assert.equal(Object.hasOwn(published,'powers'),false);
  assert.equal(Object.hasOwn(published,'buffs'),false);
  const wicklimpet = snapshot.enemyData.enemies.find(enemy => enemy.id === oldWicklimpet.id);
  assert.deepEqual(wicklimpet.moves[0].effects,[{type:'block',amount:6}]);
  assert.deepEqual(snapshot.enemyData.enemies.find(enemy => enemy.id === oldPen.id),{...cleftPen,notes:editedPen.notes});
  assert.equal(snapshot.gameData.enemyEffects.thorns[1],'Returns damage when hit.');
  assert.deepEqual(snapshot.gameData.enemyEffects.plow,['Break Point (Strength Loss)','Breaks momentum.']);
  assert.equal(snapshot.gameData.playerDebuffs.frail[1],'Reduces Block from cards.');
});

test('old scene drafts acquire a display name and drop the obsolete combat fallback flag when published', async () => {
  const original = dialogueScenes.find(scene => scene.id === 'candlewater');
  const {name,...unnamed} = original;
  const before = {...unnamed,combatFallback:true};
  const after = structuredClone(before);
  after.beats.find(beat => beat.id === 'feet').segments[0].text = 'Stay close to the stones.';
  const {request} = await dialogueGitHubFixture();
  const {snapshot} = await publishStudio(token,{version:1,scenes:[{before,after}],combat:[]},{request});
  const published = snapshot.scenes.find(scene => scene.id === original.id);
  assert.equal(Object.hasOwn(published,'combatFallback'),false);
  assert.equal(published.name,name);
  assert.equal(published.beats.find(beat => beat.id === 'feet').segments[0].text,'Stay close to the stones.');
});

test('retirement blocks live references and preserves retired records and IDs', () => {
  const draft = structuredClone(base);
  const encounter = draft.enemyData.encounters.find(fight => fight.id === 'parish-candlewater');
  const enemy = draft.enemyData.enemies.find(enemy => enemy.id === encounter.enemies[0]);
  enemy.retired = true;
  assert.throws(() => validateStudio(draft),/active record references disabled enemy/);
  delete enemy.retired;
  encounter.retired = true;
  assert.throws(() => validateStudio(draft),/active scene references disabled encounter/);
  draft.scenes.find(scene => scene.trigger.encounter === encounter.id).retired = true;
  validateStudio(draft);
  assert.ok(draft.combatDialogue[encounter.id]);
  const event = draft.gameData.events['parish-recover-the-cloth'];
  draft.enemyData.encounters.find(fight => fight.id === 'parish-recover-the-cloth').retired = true;
  assert.throws(() => validateStudio(draft),/active event references disabled encounter/);
  event.retired = true;
  validateStudio(draft);
  assert.equal(draft.gameData.events['parish-recover-the-cloth'].retired,true);
});

test('publishing retries a moving main and merges distinct records', async () => {
  const draft = structuredClone(base);
  draft.gameData.cards.strike.name = 'Studio Strike';
  const upstream = structuredClone(gameData);
  upstream.cards.defend.name = 'Upstream Defend';
  const {request,pushes} = await dialogueGitHubFixture({
    beforeCommit:edit => edit({'content/game-data.json':formatJSON(upstream)}),
  });
  const release = await publishStudio(token,edits(draft),{request});
  assert.equal(pushes.length,1);
  assert.equal(release.snapshot.gameData.cards.strike.name,'Studio Strike');
  assert.equal(release.snapshot.gameData.cards.defend.name,'Upstream Defend');
});

test('display names are required and unique within a record type or an enemy’s moves', () => {
  const draft = structuredClone(base);
  const [first,second] = draft.scenes;
  const name = second.name;
  second.name = '   ';
  assert.throws(() => validateStudio(draft),/display name must be non-empty/);
  second.name = ' ' + first.name.toUpperCase().replaceAll(' ','  ') + ' ';
  assert.throws(() => validateStudio(draft),/Dialogue scenes already has an entry named/);
  second.name = draft.enemyData.enemies[0].name;
  validateStudio(draft);
  second.name = name;
  const [firstMove, secondMove] = draft.enemyData.enemies[0].moves;
  secondMove.label = firstMove.label.toUpperCase();
  assert.throws(() => validateStudio(draft),/moves already has an entry named/);
});

test('publishing rechecks display names against concurrently edited records', async () => {
  const draft = structuredClone(base);
  draft.gameData.cards.strike.name = 'Studio Strike';
  const upstream = structuredClone(gameData);
  upstream.cards.defend.name = 'STUDIO   STRIKE';
  const {request,pushes} = await dialogueGitHubFixture({
    beforeCommit:edit => edit({'content/game-data.json':formatJSON(upstream)}),
  });
  const pending = edits(draft);
  const original = structuredClone(pending);
  await assert.rejects(publishStudio(token,pending,{request}),/Cards already has an entry named/);
  assert.deepEqual(pending,original);
  assert.equal(pushes.length,0);
});

test('the publish identifies overlapping records after a GitHub race and keeps the input', async () => {
  const draft = structuredClone(base);
  draft.gameData.cards.strike.name = 'Studio Strike';
  const upstream = structuredClone(gameData);
  upstream.cards.strike.name = 'Upstream Strike';
  const {request,pushes} = await dialogueGitHubFixture({
    beforeCommit:edit => edit({'content/game-data.json':formatJSON(upstream)}),
  });
  const pending = edits(draft);
  const original = structuredClone(pending);
  await assert.rejects(publishStudio(token,pending,{request}),error => {
    assert.deepEqual(error.conflicts,['cards/strike']);
    return true;
  });
  assert.equal(pushes.length,0);
  assert.deepEqual(pending,original);
});

test('pre-Studio saves resume during an event, combat, campsite and victory dialogue', async () => {
  const fixture = name => read('./fixtures/studio-saves/' + name + '.json');
  const event = decodeRun(await fixture('event'));
  assert.equal(event.phase,'event');
  assert.equal(event.event,eventsById['ashen-cistern']);
  assert.equal(JSON.parse(encodeRun(event)).event,'ashen-cistern');
  assert.deepEqual(JSON.parse(encodeRun(event)).eventStream.bag,['toll-furnace']);
  assert.ok(event.takeEvent('heal'));

  const combat = decodeRun(await fixture('combat'));
  assert.equal(combat.phase,'battle');
  assert.ok(combat.battle.enemies.length);
  if (combat.dialogue) while (combat.dialogue) assert.ok(dialogueAction(combat,'dialogue-advance'));
  assert.ok(combat.endTurn());

  const camp = decodeRun(await fixture('camp'));
  assert.equal(camp.phase,'camp');
  assert.ok(currentDialogue(camp).history.length);
  while (camp.dialogue) assert.ok(dialogueAction(camp,'dialogue-advance'));
  assert.ok(camp.camp(true));

  const victoryScene = {id:'studio-fixture-victory',trigger:{on:'victory'},cast:{left:['brock']},
    beats:[{id:'line',type:'line',speaker:'brock',segments:[{text:'We made it.'}]}]};
  const victory = decodeRun(await fixture('victory'),{dialogueScenes:[...dialogueScenes,victoryScene]});
  assert.equal(victory.phase,'victory');
  assert.equal(currentDialogue(victory).text,'We made it.');
  assert.ok(dialogueAction(victory,'dialogue-advance'));
  assert.equal(victory.dialogue,null);
});

test('v3 combat saves with the original effect fields retain enemy and card effects', () => {
  const game = new Game(seededRandom('studio-effects'));
  game.startBattle('parish-plumb-line');
  const saved = JSON.parse(encodeRun(game));
  const {cardEffects,...legacy} = saved.combat;
  legacy.powers = {...cardEffects,riposte:6};
  legacy.enemies = legacy.enemies.map(({effects,...enemy}) => ({...enemy,powers:{...effects,thorns:3}}));
  const restored = decodeRun(JSON.stringify({...saved,version:3,combat:legacy}));
  assert.equal(restored.battle.cardEffects.riposte,6);
  assert.ok(restored.battle.enemies.every(enemy => enemy.effects.thorns === 3));
  assert.ok(restored.endTurn());
});

test('saved combat maps a reordered move, filters stale bags and retains committed socket rules', async () => {
  const raw = JSON.parse(await read('./fixtures/studio-saves/combat.json'));
  const savedEnemy = raw.combat.enemies[0];
  const profile = enemyData.enemies.find(enemy => enemy.id === savedEnemy.key);
  const moves = enemyMoveIds[savedEnemy.key];
  const runtime = (await import('../eldritch-catalogue.mjs')).eldritchFoes[savedEnemy.key].moves;
  const expected = profile.moves[savedEnemy.next].label;
  const hand = raw.combat.hand.find(card => card && cards[card.key].slots[0] === '*');
  const card = cards[hand.key];
  const originalSlots = card.slots;
  const originalTier = eldritchEncounters[raw.combat.encounter].tier;
  const otherTier = originalTier === 'easy' ? 'hard' : 'easy';
  raw.encounters[0][otherTier].bag = [raw.combat.encounter];

  const die = raw.combat.dice.shift();
  hand.sockets[0].push(die);
  moves.reverse();
  runtime.reverse();
  card.slots = ['6','6'];
  try {
    const loaded = decodeRun(JSON.stringify(raw));
    assert.ok(loaded);
    assert.equal(enemyIntent(loaded.battle.enemies[0],loaded.battle).label,expected);
    assert.deepEqual(loaded.encounterStreams[0][otherTier].bag,[]);
    const held = loaded.battle.hand.find(card => card?.id === hand.id);
    assert.deepEqual(slotRules(held),['*']);
    assert.equal(held.sockets[0][0].id,die.id);
    const reloaded = decodeRun(encodeRun(loaded));
    assert.deepEqual(slotRules(reloaded.battle.hand.find(card => card?.id === hand.id)),['*']);
  } finally {
    moves.reverse();
    runtime.reverse();
    card.slots = originalSlots;
  }
});
