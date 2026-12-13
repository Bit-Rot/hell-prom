import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {eldritchEncounters, eldritchFoes} from '../eldritch-catalogue.mjs';
import {foes} from '../encounters.mjs';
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
  enemy.moves.push({...move});
  assert.throws(() => compileCatalogue(data),/duplicate ID/);
  enemy.moves.pop();
  const encounter = data.encounters[0];
  encounter.enemies = ['missing-enemy'];
  assert.throws(() => compileCatalogue(data),new RegExp(encounter.id + '\\.enemies: unknown enemy missing-enemy'));
});
