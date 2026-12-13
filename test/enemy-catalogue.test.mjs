import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {eldritchEncounters, eldritchFoes} from '../eldritch-catalogue.mjs';
import {encounters, foes} from '../encounters.mjs';
import {eventsById} from '../content.mjs';
import {bossSchedule,frontier} from '../campaign-map.mjs';
import {currentDialogue} from '../dialogue.mjs';
import {decodeRun,encodeRun} from '../run-storage.mjs';
import {enemyIntentKinds, intentDetails} from '../enemy-rules.mjs';
import {Game, enemyIntent, seededRandom} from '../game.mjs';
import {compileCatalogue, renderCatalogue} from '../tools/build-enemies.mjs';

const source = () => JSON.parse(readFileSync(new URL('../content/enemies.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));

test('the game module matches the editable catalogue and its encounter order', () => {
  const compiled = compileCatalogue(source());
  assert.deepEqual(compiled.foes,eldritchFoes);
  assert.deepEqual(compiled.encounters,eldritchEncounters);
  assert.deepEqual(Object.keys(compiled.encounters),Object.keys(eldritchEncounters));
  const module = readFileSync(new URL('../eldritch-catalogue.mjs',import.meta.url),'utf8').replace(/\r\n/g,'\n');
  assert.equal(renderCatalogue(compiled),module,'Regenerate using node tools/build-enemies.mjs');
});

test('compiling an edit preserves move order and separates authoring notes from combat rules', () => {
  const data = source();
  const enemy = data.enemies[0];
  enemy.notes = 'Keep the opening defensive.';
  enemy.moves = [
    {id:'prepare',label:'Prepare',block:9,notes:'A setup turn.'},
    {id:'strike',label:'Strike',damage:7,times:2},
  ];
  const compiled = compileCatalogue(data);
  assert.equal(compiled.foes[enemy.id].notes,undefined);
  assert.deepEqual(compiled.foes[enemy.id].moves,[
    {label:'Prepare',block:9},
    {label:'Strike',damage:7,times:2},
  ]);
});

test('starting effects apply to newly spawned enemies and use enemy debuff rules', () => {
  const data = source();
  const enemy = data.enemies[0];
  enemy.startingEffects = [
    {type:'buff',id:'strength',stacks:2},
    {type:'buff',id:'dexterity',stacks:1},
    {type:'buff',id:'thorns',stacks:3},
    {type:'debuff',id:'weak',stacks:1},
    {type:'debuff',id:'vulnerable',stacks:2},
    {type:'debuff',id:'poison',stacks:3},
  ];
  const original = foes[enemy.id];
  foes[enemy.id] = compileCatalogue(data).foes[enemy.id];
  try {
    const game = new Game(seededRandom('starting effects'));
    game.startBattle('parish-candlewater');
    const [first] = game.battle.enemies;
    const hp = first.hp;
    assert.deepEqual([first.strength,first.dexterity,first.effects.thorns,first.weak,first.vulnerable,first.poison],
      [2,1,3,1,2,3]);
    assert.equal(enemyIntent(first,game.battle).block,6);
    game.enemyTurn(first);
    assert.deepEqual([first.hp,first.weak,first.vulnerable,first.poison],[hp - 3,0,1,2]);
    const summon = game.summonEnemy(first,[enemy.id]);
    assert.deepEqual([summon.strength,summon.vulnerable,summon.poison],[2,2,3]);
    assert.equal(summon.effects.thorns,3);
  } finally {
    foes[enemy.id] = original;
  }
  enemy.startingEffects.push({type:'debuff',id:'weak',stacks:2});
  assert.throws(() => compileCatalogue(data),/duplicate starting effect weak/);
  enemy.startingEffects = [{type:'buff',id:'thorns',stacks:0}];
  assert.throws(() => compileCatalogue(data),/stacks: expected an integer of 1 or more/);
  enemy.startingEffects = [{type:'buff',id:'weak',stacks:1}];
  assert.throws(() => compileCatalogue(data),/unknown starting buff weak/);
});

test('typed moves resolve mixed effect categories and summon as many enemies as fit', () => {
  const data = source();
  const {id,moves} = data.enemies[0];
  const summons = 'parish-weirhare';
  moves[0].effects = [
    {type:'damage',amount:2,hits:2}, {type:'block',amount:4}, {type:'block',amount:3,target:'allies'},
    {type:'buff',id:'strength',amount:2}, {type:'buff',id:'thorns',amount:1},
    {type:'debuff',id:'weak',amount:1}, {type:'debuff',id:'vulnerable',amount:2},
    {type:'cardStatus',id:'stunned',count:1}, {type:'diceStatus',id:'frozen',count:2},
    {type:'heal',amount:3}, {type:'obstruction',id:'cinders',count:2}, {type:'land'},
    {type:'summon',enemy:summons,count:2}, {type:'summon',enemy:'parish-latchnewt',count:2},
  ];
  const original = foes[id];
  foes[id] = compileCatalogue(data).foes[id];
  try {
    const game = new Game(seededRandom('authored move'));
    game.startBattle('parish-candlewater');
    const [enemy] = game.battle.enemies;
    enemy.hp -= 4;
    enemy.effects.soar = 1;
    const hp = game.hp, enemyHp = enemy.hp;
    const intent = enemyIntent(enemy,game.battle);
    assert.deepEqual(enemyIntentKinds(intent),new Set(['block','buff','debuff','card-status','dice-status','heal','land','summon']));
    const details = intentDetails(intent);
    assert.match(details.heal,/3 HP/);
    assert.match(details.summon,/up to 4 enemies/);
    assert.match(details['card-status'],/Stunned.*Cinders/);
    const allyBlocks = new Map();
    game.enemyTurn(enemy,allyBlocks);
    assert.equal(game.hp,hp - 4);
    assert.equal(enemy.hp,enemyHp + 3);
    assert.equal(enemy.block,4);
    assert.equal(enemy.strength,2);
    assert.equal(enemy.effects.thorns,1);
    assert.equal(enemy.effects.soar,0);
    assert.equal(game.battle.weak,1);
    assert.equal(game.battle.afflictions.vulnerable,2);
    assert.deepEqual(game.battle.statusQueue,[{id:'stunned',count:1},{id:'frozen',count:2}]);
    assert.equal(game.battle.draw.filter(card => card.obstruction === 'cinders').length,2);
    const allies = game.battle.enemies.slice(1);
    assert.deepEqual(allies.map(ally => ally.key),[summons,summons,'parish-latchnewt']);
    assert.ok(allies.every(ally => ally.parent === enemy.id && ally.effects.minion && allyBlocks.get(ally) === 3));
    game.battle.enemies.pop();
    enemy.next = 0;
    assert.equal(enemyIntent(enemy,game.battle).summons,undefined);
  } finally {
    foes[id] = original;
  }
});

test('the seven merged bosses retain their first name and use their final moves from the opening turn', () => {
  const bosses = [
    ['parish-two-tolls','parish-vestrybell','parish-vestryclapper',[73,79]],
    ['parish-drinking-light','parish-votivecistern','parish-cisternwick',[72,78]],
    ['archive-writ-of-two-hands','archive-sole-signatory','archive-signatory-in-duplicate',[89,97]],
    ['archive-aisle-that-closes','archive-chief-keeper','archive-shelf-behind',[81,89]],
    ['archive-deposition-tomorrow','archive-no-date-witness','archive-future-deposition',[91,99]],
    ['moon-the-harbor-closes','moon-harbor-hinge','moon-hinge-unpinned',[113,127]],
    ['moon-tide-by-another-clock','moon-tide-loom','moon-loom-unspooled',[117,132]],
  ];
  for (const [fight,boss,formerForm,hp] of bosses) {
    assert.equal(eldritchFoes[formerForm].retired,true,formerForm);
    assert.deepEqual(eldritchFoes[boss].hp,hp,boss);
    assert.deepEqual(eldritchFoes[boss].moves,eldritchFoes[formerForm].moves,boss);
    const game = new Game(seededRandom(fight));
    game.startBattle(fight);
    assert.equal(game.battle.enemies.length,1);
    const [enemy] = game.battle.enemies;
    assert.equal(enemy.key,boss);
    assert.equal(enemyIntent(enemy,game.battle).label,eldritchFoes[formerForm].moves[0].label);
    game.loseEnemyHp(enemy,enemy.maxHp);
    assert.equal(enemy.key,boss);
    assert.ok(game.clearBattleIfDone());
  }
  assert.ok(Object.values(foes).every(enemy => !('phase' in enemy) && !('leader' in enemy)));
});

test('formation minions flee after the last non-minion while summons follow their summoner', () => {
  for (const [fight,key] of [
    ['archive-missing-predicate','archive-cleft-pen'], ['moon-the-anchored-chorus','moon-bell-anchor'],
  ]) {
    const game = new Game(seededRandom(fight));
    game.startBattle(fight);
    const [enemy,minion] = game.battle.enemies;
    assert.equal(minion.key,key);
    assert.equal(minion.effects.minion,1);
    assert.equal(minion.parent,undefined);
    game.loseEnemyHp(enemy,enemy.hp);
    assert.equal(minion.escaped,true);
    assert.equal(minion.hp,0);
    assert.ok(game.clearBattleIfDone());
  }
  const game = new Game(seededRandom('mixed minions'));
  game.startBattle('archive-missing-predicate');
  const [boss,minion] = game.battle.enemies;
  const other = game.makeEnemy('parish-wicklimpet',2);
  game.battle.enemies.push(other);
  const summon = game.summonEnemy(boss,['moon-needle-fry']);
  game.loseEnemyHp(boss,boss.hp);
  assert.equal(summon.escaped,true);
  assert.ok(minion.hp > 0);
  game.loseEnemyHp(other,other.hp);
  assert.equal(minion.escaped,true);
});

test('victory tags unlock queued encounters, gate event choices and persist in saves', () => {
  const data = source();
  const unlock = 'studio-lantern-lit';
  const blocked = 'studio-lantern-used';
  const permanent = 'studio-met-the-warden';
  const fallback = 'parish-candlewater';
  const gated = 'parish-hare-step';
  const fromEvent = 'moon-the-cup-wager';
  const fightData = id => data.encounters.find(fight => fight.id === id);
  fightData(fallback).grantRunTags = [unlock];
  fightData(gated).when = [{runTag:unlock},{notRunTag:blocked},{permanentTag:permanent}];
  fightData(fromEvent).when = [{runTag:unlock},{notPermanentTag:blocked}];
  fightData(fromEvent).grantRunTags = [blocked];
  const compiled = compileCatalogue(data);
  const keys = [fallback,gated,fromEvent];
  const originals = keys.map(id => [id,encounters[id]]);
  for (const id of keys) encounters[id] = compiled.encounters[id];
  const complete = game => {
    for (const enemy of game.battle.enemies) game.loseEnemyHp(enemy,enemy.hp);
    assert.equal(game.clearBattleIfDone(),true);
  };
  try {
    const game = new Game(seededRandom('encounter tag rotation'));
    const stream = game.encounterStreams[0].easy;
    stream.bag = [fallback,gated];
    const eligible = key => game.canEncounter(key);
    assert.equal(game.startBattle(gated),false);
    assert.equal(game.bagDraw(stream,eligible),fallback);
    assert.deepEqual(stream.bag,[gated]);
    assert.ok(game.startBattle(fallback));
    assert.equal(game.tags.hasRunTag(unlock),false);
    complete(game);
    assert.equal(game.tags.hasRunTag(unlock),true);
    assert.equal(game.tags.hasPermanentTag(unlock),false);
    assert.equal(game.canEncounter(gated),false);
    game.tags.grantPermanentTag(permanent);
    const resumed = decodeRun(encodeRun(game),{permanentTags:new Set([permanent])});
    assert.ok(resumed.canEncounter(gated));
    assert.equal(resumed.bagDraw(resumed.encounterStreams[0].easy,key => resumed.canEncounter(key)),gated);

    const action = 'fight:' + fromEvent;
    game.phase = 'event';
    game.event = eventsById[fromEvent];
    assert.ok(game.canEvent(action));
    assert.ok(game.takeEvent(action));
    complete(game);
    assert.equal(game.tags.hasRunTag(blocked),true);
    assert.equal(game.tags.hasRunTag('event-completed:' + fromEvent),true);
    assert.equal(game.canEncounter(gated),false);

    const locked = new Game(seededRandom('locked event only'));
    locked.phase = 'event';
    locked.event = eventsById[fromEvent];
    assert.equal(locked.canEvent(action),false);
    assert.equal(locked.takeEvent(action),false);
    locked.phase = 'map';
    const tile = locked.map.tiles.find(tile => frontier(locked.map).has(tile.id));
    tile.kind = 'event';
    locked.eventStream = {items:[{act:1,options:[['Fight','',action]]}],bag:[],rng:locked.rng};
    assert.ok(locked.explore(tile.id));
    assert.equal(locked.phase,'map');
    assert.equal(locked.battle,null);
  } finally {
    for (const [id,fight] of originals) encounters[id] = fight;
  }
});

test('boss selection honors tags and victory dialogue can use the tags granted by the boss', () => {
  const lockedBoss = 'moon-the-harbor-closes';
  const fallback = 'moon-tide-by-another-clock';
  const victoryTag = 'harbor-open';
  const original = encounters[lockedBoss];
  encounters[lockedBoss] = {...original,when:[{runTag:'open-the-gate'}],grantRunTags:[victoryTag]};
  const victoryScene = {
    id:'harbor-victory',trigger:{on:'victory',when:[{runTag:victoryTag}]},cast:{left:['brock']},
    beats:[{id:'line',type:'line',speaker:'brock',segments:[{text:'The harbor is open.'}]}],
  };
  function atBoss() {
    const game = new Game(seededRandom('gated boss'),undefined,{},[],{dialogueScenes:[victoryScene]});
    game.map.turn = bossSchedule(game.map).at(-1) - 1;
    game.encounterStreams[2].boss.bag = [fallback,lockedBoss];
    return game;
  }
  try {
    const locked = atBoss();
    assert.ok(locked.startBoss());
    assert.equal(locked.battle.encounter,fallback);

    const unlocked = atBoss();
    unlocked.tags.addRunTag('open-the-gate');
    assert.ok(unlocked.startBoss());
    assert.equal(unlocked.battle.encounter,lockedBoss);
    const [boss] = unlocked.battle.enemies;
    unlocked.loseEnemyHp(boss,boss.hp);
    assert.ok(unlocked.clearBattleIfDone());
    assert.equal(unlocked.phase,'victory');
    assert.equal(currentDialogue(unlocked).text,'The harbor is open.');
  } finally {
    encounters[lockedBoss] = original;
  }
});

test('invalid content identifies the failing enemy, move, or encounter', () => {
  const data = source();
  const enemy = data.enemies[0];
  const move = enemy.moves[0];
  move.effects = [['unknown-effect',1]];
  assert.throws(() => compileCatalogue(data),new RegExp(enemy.id + '\\.moves\\.' + move.id + '\\.effects'));
  move.effects = [{type:'cardStatus',id:'frozen',count:1}];
  assert.throws(() => compileCatalogue(data),/unknown card status frozen/);
  move.effects = [{type:'summon',enemy:'parish-weirhare',count:0}];
  assert.throws(() => compileCatalogue(data),/count: expected an integer of 1 or more/);
  move.effects = [{type:'summon',enemy:'missing-enemy',count:2}];
  assert.throws(() => compileCatalogue(data),/unknown enemy missing-enemy/);
  move.effects = [];
  enemy.minion = 'true';
  assert.throws(() => compileCatalogue(data),/minion: expected a checkbox value/);
  delete enemy.minion;
  enemy.moves.push({...move});
  assert.throws(() => compileCatalogue(data),/duplicate ID/);
  enemy.moves.pop();
  const encounter = data.encounters[0];
  encounter.enemies = ['missing-enemy'];
  assert.throws(() => compileCatalogue(data),new RegExp(encounter.id + '\\.enemies: unknown enemy missing-enemy'));
});

test('encounter tag validation keeps each required pool available and rejects malformed tags', () => {
  const data = source();
  const [fight] = data.encounters;
  fight.grantRunTags = ['marked','marked '];
  assert.throws(() => compileCatalogue(data),/grantRunTags: duplicate tag/);
  delete fight.grantRunTags;
  fight.when = [{unknown:'x'}];
  assert.throws(() => compileCatalogue(data),/when.*unknown field/);
  fight.when = [{runTag:'x',notRunTag:'y'}];
  assert.throws(() => compileCatalogue(data),/choose exactly one tag condition/);
  for (const entry of data.encounters) {
    if (entry.act === 1 && entry.tier === 'easy') entry.when = [{runTag:'marked'}];
  }
  assert.throws(() => compileCatalogue(data),/act 1 needs at least one enabled normal encounter without tag conditions/);
});
