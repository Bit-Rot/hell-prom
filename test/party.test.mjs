import assert from 'node:assert/strict';
import test from 'node:test';
import {BOSS_TURNS, frontier} from '../campaign-map.mjs';
import {cards, characters, events} from '../content.mjs';
import {encounterPools} from '../encounters.mjs';
import {Game, seededRandom} from '../game.mjs';
import {GameplayTags} from '../gameplay-tags.mjs';
import {ordinaryRelics} from '../relics.mjs';
import {buildRunContent, characterTraitTags, pairUnlocks, partyTraitTags, playableCharacters, playableIds, unlockCardIds} from '../roster.mjs';
import {decodeProfile, decodeRun, encodeProfile, encodeRun} from '../run-storage.mjs';

const listed = pool => Object.values(pool).flat();
const gameFor = (seed, selection = playableIds, unlocks = []) => new Game(seededRandom(seed),selection,{},unlocks);

test('a new run requires 2–5 distinct roster IDs and is independent of selection order', () => {
  const save = JSON.parse(encodeRun(gameFor('invalid')));
  for (const invalid of [[],['max'],['brock','brock'],['felix','missing'],['max',['felix']],
    [...playableIds,'brock'],[...playableIds.slice(1),'warrior'],[...playableIds.slice(1),'riley']]) {
    assert.throws(() => gameFor('party-order',invalid),/Choose 2–5 distinct characters/);
    save.state.characterIds = invalid;
    assert.equal(decodeRun(JSON.stringify(save)),null);
  }
  const forward = gameFor('party-order',playableIds,['brace','chisel-burst']);
  const reverse = gameFor('party-order',[...playableIds].reverse(),['chisel-burst','brace']);
  assert.deepEqual(forward.characterIds,['brock','candice','max','felix','riley']);
  assert.equal(forward.deck.length,11);
  assert.deepEqual(forward.relicPool,ordinaryRelics);
  assert.deepEqual(forward.pool,reverse.pool);
  assert.equal(encodeRun(forward),encodeRun(reverse));
  for (const game of [forward,reverse]) game.startBattle(encounterPools[0].easy[0]);
  assert.equal(encodeRun(forward),encodeRun(reverse));
});

test('all 26 parties build and resume with only their starters, traits and reward pools', () => {
  const baseline = gameFor('rosters');
  let count = 0;
  for (let mask = 0; mask < 2 ** playableIds.length; mask++) {
    const ids = playableIds.filter((id,index) => mask & (1 << index));
    if (ids.length < 2) continue;
    count++;
    const chosen = ids.map(id => playableCharacters[id]);
    const base = chosen.flatMap(member => member.base);
    const pairs = pairUnlocks.filter(pair => pair.ids.every(id => ids.includes(id)));
    const enabled = [...base,...chosen.flatMap(member => member.unlocks),...pairs.flatMap(pair => pair.cards)];
    const game = gameFor('rosters',[...ids].reverse(),unlockCardIds);
    assert.deepEqual(game.map,baseline.map);
    assert.equal(game.hp,baseline.hp);
    assert.equal(game.openingDice,baseline.openingDice);
    assert.deepEqual(new Set(listed(gameFor('rosters',ids).pool)),new Set(base));
    const roster = Object.fromEntries(playableIds.map(id => [id,{...playableCharacters[id],relics:[id]}]));
    assert.deepEqual(buildRunContent(ids,[],{roster,sharedRelics:['shared']}).relicPool,['shared',...ids]);
    for (const run of [game,decodeRun(encodeRun(game))]) {
      assert.deepEqual(run.characterIds,ids);
      assert.deepEqual(run.deck.map(card => card.key),
        ['strike','strike','strike','defend','defend','defend',...chosen.map(member => member.starter)]);
      assert.deepEqual(run.tags.runEntries(),chosen.map(member => member.traitTag));
      assert.deepEqual(new Set(listed(run.pool)),new Set(enabled));
      assert.deepEqual(run.relicPool,ordinaryRelics);
      assert.ok(run.reward('normal').every(id => enabled.includes(id)));
    }
  }
  assert.equal(count,26);
});

test('every Warrior draft card is assigned once alongside five Knight cards and Flex', () => {
  const solo = Object.values(playableCharacters);
  const base = solo.flatMap(character => character.base);
  const individual = solo.flatMap(character => character.unlocks);
  const paired = pairUnlocks.flatMap(pair => pair.cards);
  assert.deepEqual([base.length,individual.length,paired.length],[37,20,29]);
  const all = [...base,...individual,...paired];
  assert.equal(new Set(all).size,86);
  const warrior = listed(characters.warrior.pool);
  assert.equal(warrior.length,80);
  assert.ok(warrior.every(key => all.includes(key)));
  assert.deepEqual(all.filter(key => !warrior.includes(key)).sort(),['angry','boulder','flex','jab','rapid','uppercut']);
  for (const character of solo) {
    assert.equal(cards[character.starter].rarity,'basic');
    assert.deepEqual(character.relics,[]);
    assert.deepEqual(character.unlocks.map(key => cards[key].rarity).sort(),['rare','uncommon','uncommon','uncommon']);
  }
  const expectedPairs = playableIds.flatMap((first,index) => playableIds.slice(index + 1).map(second => first + '+' + second));
  assert.deepEqual(pairUnlocks.map(pair => pair.ids.join('+')).sort(),expectedPairs.sort());
  for (const pair of pairUnlocks) {
    assert.ok(pair.cards.length);
    const enabled = listed(buildRunContent(playableIds,pair.cards).pool);
    assert.deepEqual(new Set(enabled),new Set([...base,...pair.cards]));
  }
  assert.deepEqual(new Set(listed(buildRunContent(playableIds,unlockCardIds).pool)),new Set(all));
  assert.deepEqual(new Set(listed(buildRunContent(playableIds,[]).pool)),new Set(base));
});

const futureRoster = {
  ...playableCharacters,
  brock:{...playableCharacters.brock,relics:['iron','heart','heart']},
  candice:{...playableCharacters.candice,relics:['chemical']},
  nova:{starter:'increment',base:['guarded-cut','lucky'],unlocks:[],relics:['heart'],traitTag:'hearty'},
};
const futureSelection = ['brock','max','felix','riley','nova'];
const futureUnlocks = ['brace','sidewall','boulder','chisel-burst'];
const futureOptions = {roster:futureRoster,sharedRelics:['iron','iron']};

test('selected character traits start in the run scope and shared traits are stored once', () => {
  const game = gameFor('party-traits');
  const traits = ['hearty','composed','resourceful','analytical','empathetic'];
  assert.deepEqual(playableIds.map(id => playableCharacters[id].traitTag),traits);
  assert.ok(traits.every(tag => characterTraitTags.includes(tag)));
  assert.deepEqual(game.tags.runEntries(),traits);
  assert.ok(traits.every(tag => game.tags.hasRunTag(tag) && !game.tags.hasPermanentTag(tag)));
  assert.equal(game.tags.hasRunTag('strong'),false);

  game.tags.removeRunTag('hearty');
  assert.equal(decodeRun(encodeRun(game)).tags.hasRunTag('hearty'),false);
  assert.equal(gameFor('next-party').tags.hasRunTag('hearty'),true);

  const expanded = new GameplayTags({runTags:partyTraitTags(futureSelection,futureRoster)});
  assert.deepEqual(expanded.runEntries(),['hearty','resourceful','analytical','empathetic']);
  assert.equal(expanded.hasRunTag('composed'),false);
});

function futureGame(seed) {
  const game = gameFor(seed);
  const {starters,...content} = buildRunContent(futureSelection,futureUnlocks,futureOptions);
  game.deck = starters.map(key => game.makeCard(key));
  return Object.assign(game,content);
}

function enterRoom(game, kind, eventAction) {
  const id = frontier(game.map).values().next().value;
  const tile = game.map.tiles.find(tile => tile.id === id);
  if (kind === 'treasure') tile.chest = 0;
  else tile.kind = kind;
  if (eventAction) game.eventStream.bag = [events.find(event => event.options.some(option => option[2] === eventAction))];
  assert.ok(game.explore(id));
}

function finishFight(game) {
  for (const enemy of game.battle.enemies) enemy.hp = 0;
  assert.ok(game.clearBattleIfDone());
}

test('level-ups, boss picks, shops, events and transforms all use the same eligible card pool', () => {
  const {pool} = buildRunContent(futureSelection,futureUnlocks,futureOptions);
  const eligible = listed(pool);
  assert.equal(eligible.filter(key => key === 'guarded-cut').length,1);
  for (const key of ['brace','chisel-burst','lucky']) assert.ok(eligible.includes(key));
  for (const key of ['sidewall','boulder','buckler','shield-bash','square-up','increment']) assert.ok(!eligible.includes(key));
  const sources = {
    levelUp(game) {
      game.startBattle(encounterPools[0].easy[0]);
      finishFight(game);
      assert.ok(game.openLevelUpReward());
      return game.levelUpReward.options;
    },
    boss(game) {
      game.map.turn = BOSS_TURNS[0] - 1;
      assert.ok(game.startBoss());
      finishFight(game);
      return game.rewardCards;
    },
    shop(game) {
      enterRoom(game,'shop');
      return game.shop.options.filter(item => item.kind === 'card').map(item => item.key);
    },
    'event-common': eventChoices,
    'event-uncommon': eventChoices,
    'event-reward': eventChoices,
    'event-transform'(game,action) {
      enterRoom(game,'event',action);
      assert.ok(game.takeEvent(action));
      const removed = game.deck[0];
      assert.ok(game.choose(removed.id));
      assert.notEqual(game.deck[0].key,removed.key);
      return [game.deck[0].key];
    },
  };
  function eventChoices(game,action) {
    enterRoom(game,'event',action);
    assert.ok(game.takeEvent(action));
    return game.choice.options;
  }
  const allowedTiers = {'boss':'rare','event-common':'common','event-uncommon':'uncommon'};
  for (const [source,collect] of Object.entries(sources)) {
    const seen = new Set();
    for (let seed = 0; seed < 60; seed++) {
      const offered = collect(futureGame(seed),source);
      assert.ok(offered.length,source);
      assert.equal(offered.length,new Set(offered).size,source);
      for (const key of offered) {
        assert.ok(eligible.includes(key),source + ' offered ' + key);
        if (allowedTiers[source]) assert.equal(cards[key].rarity,allowedTiers[source],source);
        seen.add(key);
      }
    }
    if (allowedTiers[source] === 'uncommon') {
      for (const key of ['brace','chisel-burst']) assert.ok(seen.has(key),source);
    }
  }
});

test('shops, elites, treasure and relic events exclude unselected relics and deduplicate shared relics', () => {
  const {relicPool} = buildRunContent(futureSelection,futureUnlocks,futureOptions);
  assert.deepEqual(relicPool,['iron','heart']);

  const shop = futureGame('relic-test');
  enterRoom(shop,'shop');
  assert.deepEqual(shop.shop.options.filter(item => item.kind === 'relic').map(item => item.key).sort(),['heart','iron']);

  const elite = futureGame('relic-test');
  assert.ok(elite.addRelic('iron'));
  elite.startBattle(encounterPools[0].elite[0]);
  finishFight(elite);
  assert.equal(elite.rewardRelic,'heart');

  const treasure = futureGame('relic-test');
  assert.ok(treasure.addRelic('iron'));
  enterRoom(treasure,'treasure');
  assert.equal(treasure.treasure,'heart');

  const event = futureGame('relic-test');
  enterRoom(event,'event','event-relic');
  assert.ok(event.takeEvent('event-relic'));
  assert.deepEqual([...event.choice.options].sort(),['heart','iron']);
  assert.ok(event.choose('heart'));
  assert.ok(event.addRelic('iron'));
  enterRoom(event,'event','event-relic');
  assert.equal(event.canEvent('event-relic'),false);
});

function hand(...deck) {
  const game = gameFor('starter-casts');
  game.deck = deck.map(([key,up]) => game.makeCard(key,up));
  game.startBattle('sludge');
  return game;
}

function socket(game,key,value) {
  const index = game.battle.hand.findIndex(card => card?.key === key);
  const die = game.addDie(value);
  assert.ok(game.placeDie(die.id,index,0),key);
  return {index,die};
}

function cast(game,key,value) {
  const {index,die} = socket(game,key,value);
  assert.ok(game.play(index),key);
  return die;
}

test('Square Up gains bonus Block only when the player already has Block', () => {
  for (const up of [false,true]) {
    const game = hand(['square-up',up]);
    cast(game,'square-up',1);
    assert.equal(game.battle.block,up ? 5 : 3);
    cast(game,'square-up',6);
    assert.equal(game.battle.block,up ? 12 : 8);
  }
});

test('Wind Up completes at four, damages the target and advances the closest other Countdown', () => {
  for (const up of [false,true]) {
    const game = hand(['wind-up',up],['buckler'],['boulder']);
    const {battle} = game;
    const hp = battle.enemies[0].hp;
    socket(game,'buckler',2);
    const close = battle.hand.find(card => card?.key === 'buckler');
    const far = battle.hand.find(card => card?.key === 'boulder');
    const {index} = socket(game,'wind-up',3);
    assert.equal(game.play(index),false);
    cast(game,'wind-up',1);
    assert.equal(battle.enemies[0].hp,hp - 4);
    assert.equal(game.remaining(close),up ? 0 : 1);
    assert.equal(game.remaining(far),10);
    assert.equal(battle.countdownsCompleted,up ? 2 : 1);

    const alone = hand(['wind-up',up]);
    cast(alone,'wind-up',4);
    assert.equal(alone.remaining(alone.battle.hand[0]),4);
  }
});

test('Warm Up deals damage before granting temporary Strength and Flex builds on temporary Strength', () => {
  for (const up of [false,true]) {
    const game = hand(['warm-up',up],['flex',up]);
    const {battle} = game;
    const hp = battle.enemies[0].hp;
    const warm = battle.hand.findIndex(card => card?.key === 'warm-up');
    const flex = battle.hand.findIndex(card => card?.key === 'flex');
    assert.equal(game.canPlace(game.addDie(4).id,warm,0),false);
    assert.equal(game.canPlace(game.addDie(6).id,flex,0),false);
    cast(game,'warm-up',3);
    assert.equal(battle.enemies[0].hp,hp - (up ? 4 : 2));
    assert.equal(battle.tempStrength,1);
    cast(game,'flex',5);
    assert.equal(battle.tempStrength,up ? 4 : 3);
    assert.equal(battle.strength,1);
    game.endTurn();
    assert.equal(battle.tempStrength,0);
    assert.equal(battle.strength,1);
    cast(game,'flex',1);
    assert.equal(battle.tempStrength,up ? 3 : 2);
    assert.equal(battle.strength,1);
  }
});

test('Do Over returns the committed die, grants a reroll and Exerts; Bump retains its upgrade', () => {
  for (const up of [false,true]) {
    const game = hand(['do-over',up],['bump',up]);
    const {battle} = game;
    const index = battle.hand.findIndex(card => card?.key === 'do-over');
    assert.equal(game.canPlace(game.addDie(4).id,index,0),up);
    assert.equal(game.canPlace(game.addDie(5).id,index,0),false);
    const before = battle.rerolls;
    const die = cast(game,'do-over',up ? 4 : 3);
    assert.equal(battle.dice.at(-1),die);
    assert.equal(battle.rerolls,before + 1);
    assert.equal(battle.exerted[0].key,'do-over');
    assert.equal(battle.hand[index],null);
    assert.ok(battle.waiting.has(index));
    cast(game,'bump',3);
    assert.equal(battle.dice.at(-1).value,up ? 5 : 4);
    assert.equal(battle.hand.some(card => card?.key === 'bump' && card.used),up);
  }
});

test('party saves snapshot unlocks and solo saves are retired', () => {
  assert.deepEqual(decodeProfile('{"version":1,"settings":{"skips":2}}').unlockIds,[]);
  const profile = decodeProfile(encodeProfile({unlockIds:['sidewall','brace','unknown','brace']}));
  assert.deepEqual(profile.unlockIds,['brace','sidewall']);
  const party = gameFor('party-save',playableIds,profile.unlockIds);
  profile.unlockIds.splice(0,2,'flex');
  const restored = decodeRun(encodeRun(party));
  assert.equal(encodeRun(restored),encodeRun(party));
  assert.deepEqual(restored.unlockIds,['brace','sidewall']);
  assert.deepEqual(restored.pool,party.pool);
  const invalid = JSON.parse(encodeRun(party));
  invalid.state.characterIds[0] = 'warrior';
  assert.equal(decodeRun(JSON.stringify(invalid)),null);

  for (const id of ['knight','warrior']) {
    const save = encodeRun(gameFor('legacy-save',id));
    assert.equal(JSON.parse(save).version,1);
    assert.equal(decodeRun(save),null);
  }
});
