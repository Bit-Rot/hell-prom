import assert from 'node:assert/strict';
import test from 'node:test';
import {frontier} from '../campaign-map.mjs';
import {eventsById} from '../content.mjs';
import {encounters} from '../encounters.mjs';
import {Game,seededRandom} from '../game.mjs';
import {decodeRun,encodeRun} from '../run-storage.mjs';
import {layoutStoryGraph} from '../studio-story-graph.mjs';
import {buildStoryLinks} from '../studio-story-links.mjs';

test('story links trace alternative sources, blocked conditions and direct fights across record types', () => {
  const event = {id:'same',name:'Message',act:1,when:[{runTag:'won'}],options:[
    ['Start the fight','','fight:same'],['Read the letter','','heal',{grantRunTags:['read']}],
  ]};
  const encounter = {id:'same',tier:'event',act:1,when:[{runTag:'read'}],grantRunTags:['won']};
  const scene = {id:'answer',trigger:{on:'battle',encounter:'same',when:[{notRunTag:'won'},{permanentTag:'read'}]},
    beats:[{type:'grant',tag:'read'},{type:'branch',branches:[{when:[{runTag:'event-completed:same'}]}]}],retired:true};
  const nodes = buildStoryLinks({gameData:{events:{same:event}},enemyData:{encounters:[encounter]},scenes:[scene]});
  const fight = nodes.get('encounters/same');
  const question = nodes.get('events/same');
  const answer = nodes.get('scenes/answer');
  assert.deepEqual(fight.before.get(question.key).map(edge => edge.kind),['Starts fight when chosen','Can appear later']);
  assert.match(fight.before.get(question.key)[1].reason,/Read the letter grants read/);
  assert.deepEqual(fight.requires[0].sources,[question.key,answer.key]);
  assert.match(fight.after.get(answer.key).find(edge => edge.kind === 'Checks during dialogue').reason,/Victory via Message/);
  assert.ok(fight.after.get(answer.key).some(edge => edge.kind === 'Blocked when tag is present'));
  assert.deepEqual(question.before.get(fight.key).map(edge => edge.kind),['Can appear later']);
  assert.deepEqual(answer.requires.find(check => check.kind === 'permanentTag').sources,[]);
  assert.equal(answer.record.retired,true);
});

test('Combat Banter links its encounter and callback tag sources even when the scripted scene can take priority', () => {
  const fight = {id:'example',name:'Example',tier:'easy',act:1};
  const script = {id:'script',trigger:{on:'battle',encounter:fight.id},beats:[]};
  const camp = {id:'camp',trigger:{on:'camp'},beats:[{type:'grant',tag:'heard'}]};
  const snapshot = {
    gameData:{events:{},characters:{brock:{name:'Brock'}}},
    enemyData:{encounters:[fight]},scenes:[script,camp],
    combatDialogue:{example:{brock:[{text:'Hello',runTag:'heard',taggedText:'Welcome back'}]}},
  };
  const nodes = buildStoryLinks(snapshot);
  const banter = nodes.get('combat/example');
  assert.equal(banter.record.name,'Example Combat Banter');
  assert.equal(banter.before.get('encounters/example')[0].kind,'Fallback dialogue');
  assert.equal(banter.before.get('scenes/camp')[0].kind,'Checks during dialogue');
  assert.match(banter.before.get('scenes/camp')[0].reason,/Brock · Banter line 1/);
  assert.equal(nodes.get('scenes/script').before.get('encounters/example')[0].kind,'Can play at battle start');
  const empty = buildStoryLinks({...snapshot,combatDialogue:{}},{id:fight.id,encounter:fight});
  assert.equal(empty.get('combat/example').record.retired,true);
  assert.ok(empty.get('combat/example').before.has('encounters/example'));
});

test('story layout forks, rejoins once, and keeps a blocking return out of the forward rows', () => {
  const nodes = new Map(['start','left','right','join','end'].map(key => [key,{before:new Map(),after:new Map()}]));
  const add = (from,to,kind = 'Can appear later') => {
    const reasons = [{kind,reason:'Test link'}];
    nodes.get(from).after.set(to,reasons);
    nodes.get(to).before.set(from,reasons);
  };
  add('start','left');
  add('start','right');
  add('left','join');
  add('right','join');
  add('join','end');
  const local = layoutStoryGraph(nodes,'start',2,(a,b) => a.localeCompare(b));
  assert.deepEqual(local.rows,[['start'],['left','right'],['join']]);
  assert.equal(local.more,true);

  add('join','start','Blocked when tag is present');
  const expanded = layoutStoryGraph(nodes,'join',4,(a,b) => a.localeCompare(b));
  assert.deepEqual(expanded.rows,[['start'],['left','right'],['join'],['end']]);
  assert.deepEqual(expanded.links.filter(link => link.returns).map(({from,to}) => [from,to]),[['join','start']]);
  assert.equal(expanded.more,false);
});

test('event choice and victory tags enable the next draw and survive pending-choice and combat saves', () => {
  const introId = 'toll-furnace';
  const followId = 'ashen-cistern';
  const fightId = 'parish-candlewater';
  const eventFightId = 'parish-recover-the-cloth';
  const oldIntro = eventsById[introId];
  const oldFollow = eventsById[followId];
  const oldEventFight = eventsById[eventFightId];
  const oldFight = encounters[fightId];
  const intro = {act:1,options:[
    ['Read','','event-reward',{grantRunTags:['read']}],['Leave','','leave',{grantRunTags:['left']}],
    ['Heal','','heal',{grantRunTags:['healed']}],
  ]};
  const follow = {act:1,when:[{runTag:'won'},{notRunTag:'left'}],options:[['Leave','','leave']]};
  const eventFight = {act:1,options:[['Fight','','fight:' + eventFightId,{grantRunTags:['won-event-fight']}]]};
  function open(game,event) {
    game.event = event;
    game.phase = 'event';
    game.eventOffers = new Map();
  }
  function drawFollow(game) {
    game.eventStream.items = [follow];
    game.eventStream.bag = [follow];
    const tile = game.map.tiles.find(tile => frontier(game.map).has(tile.id));
    delete tile.chest;
    tile.kind = 'event';
    assert.equal(game.explore(tile.id),true);
  }
  function win(game) {
    for (const enemy of game.battle.enemies) game.loseEnemyHp(enemy,enemy.hp);
    assert.equal(game.clearBattleIfDone(),true);
  }
  const newGame = () => new Game(seededRandom('story links fixture'));
  const resume = game => decodeRun(encodeRun(game),{dialogueScenes:[],combatDialogue:{}});
  Object.assign(eventsById,{[introId]:intro,[followId]:follow,[eventFightId]:eventFight});
  encounters[fightId] = {...oldFight,when:[{runTag:'read'}],grantRunTags:['won']};
  try {
    let game = newGame();
    assert.equal(game.canEncounter(fightId),false);
    drawFollow(game);
    assert.equal(game.phase,'map');
    open(game,intro);
    assert.ok(game.takeEvent('leave'));
    assert.ok(game.tags.hasRunTag('left'));
    assert.equal(game.tags.hasRunTag('event-completed:' + introId),false);
    assert.equal(game.canEncounter(fightId),false);
    game.tags.addRunTag('won');
    drawFollow(game);
    assert.equal(game.phase,'map');

    game = newGame();
    open(game,intro);
    assert.ok(game.takeEvent('heal'));
    assert.ok(game.tags.hasRunTag('healed'));
    assert.ok(game.tags.hasRunTag('event-completed:' + introId));
    open(game,intro);
    assert.ok(game.takeEvent('event-reward'));
    assert.equal(game.tags.hasRunTag('read'),false);
    assert.ok(game.cancelChoice());
    assert.equal(game.canEncounter(fightId),false);
    assert.ok(game.takeEvent('event-reward'));
    game = resume(game);
    assert.ok(game.choose(game.choice.options[0]));
    assert.ok(game.canEncounter(fightId));
    assert.ok(game.startBattle(fightId));
    assert.equal(game.tags.hasRunTag('won'),false);
    win(game);
    game.advance();
    drawFollow(game);
    assert.equal(game.event,follow);

    game = newGame();
    open(game,eventFight);
    assert.ok(game.takeEvent('fight:' + eventFightId));
    assert.equal(game.tags.hasRunTag('won-event-fight'),false);
    assert.equal(game.tags.hasRunTag('event-completed:' + eventFightId),false);
    game = resume(game);
    game.hp = 0;
    assert.ok(game.clearBattleIfDone());
    assert.equal(game.phase,'defeat');
    assert.equal(game.tags.hasRunTag('won-event-fight'),false);

    game = newGame();
    open(game,eventFight);
    assert.ok(game.takeEvent('fight:' + eventFightId));
    game = resume(game);
    win(game);
    assert.ok(game.tags.hasRunTag('won-event-fight'));
    assert.ok(game.tags.hasRunTag('event-completed:' + eventFightId));
  } finally {
    Object.assign(eventsById,{[introId]:oldIntro,[followId]:oldFollow,[eventFightId]:oldEventFight});
    encounters[fightId] = oldFight;
  }
});
