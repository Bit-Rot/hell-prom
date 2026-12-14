import assert from 'node:assert/strict';
import test from 'node:test';
import {encounterPools,encounters,legacyEncounterPools} from '../encounters.mjs';
import {Game, enemyIntent, seededRandom} from '../game.mjs';
import {normalizeProgression, progressionOptions, stepProgression} from '../progression.mjs';
import {PROFILE_KEY, RUN_KEY, decodeProfile, decodeRun, encodeProfile, encodeRun, isActiveRun, migrateLegacyProfile} from '../run-storage.mjs';

const run = (stats = {}) => new Game(seededRandom('save-test'),undefined,stats);
const parsedRun = game => JSON.parse(encodeRun(game));
function restored(game) {
  const copy = decodeRun(encodeRun(game));
  assert.ok(copy);
  assert.deepEqual(parsedRun(copy),parsedRun(game));
  return copy;
}

function win(game) {
  game.battle.enemies.forEach(enemy => { enemy.hp = 0; });
  assert.ok(game.clearBattleIfDone());
}

test('Hell-Prom imports progression once and leaves Ember Lite campaign saves untouched', () => {
  const legacyRun = encodeRun(new Game(seededRandom('old-save'),'knight'));
  const legacyProfile = '{"version":1,"settings":{"growth":20}}';
  const entries = new Map([['ember-lite.run',legacyRun],['ember-lite.progression',legacyProfile]]);
  const storage = {
    getItem:key => entries.get(key) ?? null,
    setItem:(key,value) => entries.set(key,value),
  };
  migrateLegacyProfile(storage);
  assert.equal(storage.getItem(RUN_KEY),null);
  assert.equal(decodeProfile(storage.getItem(PROFILE_KEY)).growth,20);
  entries.set(PROFILE_KEY,encodeProfile({growth:40,unlockIds:['flex']}));
  migrateLegacyProfile(storage);
  assert.equal(storage.getItem(RUN_KEY),null);
  assert.deepEqual(decodeProfile(storage.getItem(PROFILE_KEY)).unlockIds,['flex']);
  assert.equal(storage.getItem('ember-lite.run'),legacyRun);
  assert.equal(storage.getItem('ember-lite.progression'),legacyProfile);
});

test('run tag queries combine scopes and keep each grant and removal independent', () => {
  const {tags} = run();
  const initialTags = tags.runEntries();
  assert.equal(tags.hasRunTag('saw-signal'),false);
  assert.equal(tags.addRunTag('saw-signal'),true);
  assert.equal(tags.addRunTag('saw-signal'),false);
  assert.equal(tags.hasPermanentTag('saw-signal'),false);
  assert.equal(tags.hasRunTag('Saw-signal'),false);
  assert.equal(tags.addRunTag('saw-signal.after-dark'),true);
  assert.equal(tags.hasRunTag('saw'),false);

  assert.equal(tags.grantPermanentTag('saw-signal'),true);
  assert.equal(tags.grantPermanentTag('saw-signal'),false);
  assert.equal(tags.removeRunTag('saw-signal'),true);
  assert.equal(tags.removeRunTag('saw-signal'),false);
  assert.equal(tags.hasPermanentTag('saw-signal'),true);
  assert.equal(tags.hasRunTag('saw-signal'),true);

  for (const invalid of [null, 2, {}, '', '  ']) {
    assert.equal(tags.addRunTag(invalid),false);
    assert.equal(tags.grantPermanentTag(invalid),false);
    assert.equal(tags.hasRunTag(invalid),false);
  }
  assert.deepEqual(tags.runEntries(),[...initialTags,'saw-signal.after-dark']);
  assert.equal(run().tags.hasRunTag('saw-signal'),false);
});

test('profile and run tag saves stay separate and tolerate older or malformed tag fields', () => {
  const game = run();
  const initialTags = game.tags.runEntries();
  game.tags.addRunTag('met-felix');
  game.tags.grantPermanentTag('survived-expedition');
  const snapshot = parsedRun(game);
  assert.deepEqual(snapshot.state.runTags,[...initialTags,'met-felix']);
  assert.doesNotMatch(JSON.stringify(snapshot),/survived-expedition/);
  assert.equal(decodeRun(JSON.stringify(snapshot)).tags.hasRunTag('survived-expedition'),false);

  const older = structuredClone(snapshot);
  delete older.state.runTags;
  assert.deepEqual(decodeRun(JSON.stringify(older)).tags.runEntries(),[]);
  snapshot.state.runTags.push('met-felix',false,' ',{collection:'Set',entries:2});
  const permanentTags = new Set(['answered-signal']);
  const restored = decodeRun(JSON.stringify(snapshot),{permanentTags});
  assert.deepEqual(restored.tags.runEntries(),[...initialTags,'met-felix']);
  assert.equal(restored.tags.hasRunTag('answered-signal'),true);
  assert.equal(restored.tags.hasPermanentTag('met-felix'),false);
  permanentTags.add('learned-after-save');
  assert.equal(restored.tags.hasRunTag('learned-after-save'),true);

  const profile = decodeProfile(encodeProfile({
    skips:2, unlockIds:['flex'], permanentTags:['answered-signal', 3, 'answered-signal', ''],
  }));
  assert.deepEqual(profile.permanentTags,['answered-signal']);
  assert.deepEqual(profile.unlockIds,['flex']);
  assert.equal(profile.skips,2);
  assert.deepEqual(decodeProfile('{"version":1,"settings":{"growth":20}}').permanentTags,[]);
  assert.deepEqual(decodeProfile('{"version":1,"settings":{"permanentTags":"answered-signal"}}').permanentTags,[]);

  const next = new Game(seededRandom('next-run'),undefined,{},[],{permanentTags});
  assert.deepEqual(next.tags.runEntries(),initialTags);
  assert.equal(next.tags.hasRunTag('learned-after-save'),true);
  assert.equal(next.tags.hasRunTag('met-felix'),false);
});

test('turn bonuses survive saved combat and older saves default safely', () => {
  const game = run();
  game.startBattle('sludge');
  const defend = game.battle.hand.findIndex(card => card?.key === 'defend');
  assert.ok(game.placeDie(game.addDie(2).id,defend,0));
  assert.ok(game.play(defend));
  game.battle.cardEffects.riposte = 6;
  assert.ok(game.reroll(game.battle.dice[0].id));
  game.battle.countdownsCompleted = 1;
  const copy = restored(game);
  assert.equal(copy.battle.cardBlockGained,true);
  assert.equal(copy.battle.cardEffects.riposte,6);
  assert.equal(copy.battle.riposteTriggered,false);
  assert.equal(copy.battle.rerollsUsed,1);
  assert.equal(copy.battle.countdownsCompleted,1);
  const legacy = parsedRun(game);
  for (const key of ['cardBlockGained','riposteTriggered','rerollsUsed','countdownsCompleted']) delete legacy.combat[key];
  delete legacy.combat.cardEffects.riposte;
  delete legacy.state.stats.infiniteSkips;
  const older = decodeRun(JSON.stringify(legacy));
  assert.ok(older);
  assert.equal(older.stats.infiniteSkips,false);
  older.startTurn();
  assert.equal(older.battle.cardBlockGained,false);
  assert.equal(older.battle.riposteTriggered,false);
  assert.equal(older.battle.rerollsUsed,0);
  assert.equal(older.battle.countdownsCompleted,0);
});

test('older combat saves resume merged bosses with only their remaining health', () => {
  const game = run();
  game.startBattle('parish-two-tolls');
  const saved = parsedRun(game);
  saved.version = 3;
  const [enemy] = saved.combat.enemies;
  Object.assign(enemy,{hp:12,maxHp:38,next:1});
  saved.combat.moveIds = ['lunge-behind-the-bell'];
  const firstForm = decodeRun(JSON.stringify(saved));
  const [first] = firstForm.battle.enemies;
  assert.deepEqual([first.key,first.hp,first.maxHp],['parish-vestrybell',49,75]);
  assert.equal(enemyIntent(first,firstForm.battle).label,'Catch on the Beam');

  Object.assign(enemy,{key:'parish-vestryclapper',hp:17,maxHp:38,next:1});
  saved.combat.moveIds = ['toll-with-both-weights'];
  const secondForm = decodeRun(JSON.stringify(saved));
  const [second] = secondForm.battle.enemies;
  assert.deepEqual([second.key,second.hp,second.maxHp],['parish-vestrybell',17,74]);
  assert.equal(enemyIntent(second,secondForm.battle).label,'Toll with Both Weights');
  restored(secondForm);

  const legacy = run();
  legacy.startBattle('broken-crucible');
  const pending = parsedRun(legacy);
  pending.version = 3;
  Object.assign(pending.combat.enemies[0],{hp:0,maxHp:51,form:'tempered-crucible'});
  const resumed = decodeRun(JSON.stringify(pending));
  const [crucible] = resumed.battle.enemies;
  assert.deepEqual([crucible.key,crucible.hp,crucible.maxHp],['broken-crucible',85,136]);
  assert.equal(crucible.form,undefined);
  assert.equal(enemyIntent(crucible).id,'RESPAWN');
});

test('old formation minions escape correctly after a saved fight resumes', () => {
  const game = run();
  game.startBattle('archive-missing-predicate');
  const saved = parsedRun(game);
  saved.version = 3;
  saved.combat.enemies[1].parent = 0;
  const loaded = decodeRun(JSON.stringify(saved));
  const [foe,minion] = loaded.battle.enemies;
  assert.equal(minion.parent,undefined);
  assert.equal(minion.effects.minion,1);
  loaded.loseEnemyHp(foe,foe.hp);
  assert.equal(minion.escaped,true);
});

test('a saved Bump upgrade can finish a previously committed six', () => {
  const game = new Game(seededRandom('saved-bump'));
  game.deck = [game.makeCard('bump',true)];
  game.startBattle('sludge');
  const hand = game.battle.hand[0];
  const six = game.addDie(6);
  assert.equal(game.canPlace(six.id,0,0),false);
  game.battle.dice = game.battle.dice.filter(die => die.id !== six.id);
  hand.sockets[0].push(six);
  const copy = restored(game);
  assert.ok(copy.play(0));
  assert.equal(copy.battle.dice.at(-1).value,6);
  assert.equal(copy.canPlace(copy.battle.dice.at(-1).id,0,0),false);
  assert.ok(copy.placeDie(copy.addDie(3).id,0,0));
  assert.ok(copy.play(0));
  assert.equal(copy.battle.dice.at(-1).value,5);
});

test('profile settings default to zero, step through every rank, and survive reload', () => {
  const settings = decodeProfile(null);
  const expected = {
    growth:[0,20,40,60,80,100],
    skips:[0,2,4,6,8,10],
    rerolls:[0,2,4,6,8,10],
    bans:[0,2,4,6,8,10],
    maxHpBonus:[0,5,10,15,20,25],
    handSizeBonus:[0,1,2],
    victoryHeal:[0,2,4,6],
    goldGain:[0,20,40,60,80,100],
  };
  const steppers = Object.entries(progressionOptions).filter(([,opt]) => !opt.checkbox);
  assert.deepEqual(Object.fromEntries(steppers.map(([key,opt]) => [key,opt.steps])),expected);
  for (const [key,steps] of Object.entries(expected)) {
    assert.equal(settings[key],0);
    assert.equal(stepProgression(settings,key,-1),false);
    for (const step of steps.slice(1)) {
      assert.ok(stepProgression(settings,key,1));
      assert.equal(settings[key],step);
      assert.deepEqual(decodeProfile(encodeProfile(settings)),settings);
    }
    assert.equal(stepProgression(settings,key,1),false);
    for (const step of steps.slice(0,-1).reverse()) {
      assert.ok(stepProgression(settings,key,-1));
      assert.equal(settings[key],step);
    }
  }
  assert.equal(stepProgression(settings,'luck',1),false);
  assert.deepEqual(decodeProfile('invalid'),{...normalizeProgression(),unlockIds:[],permanentTags:[]});
  assert.equal(normalizeProgression({growth:23,skips:8}).growth,0);
  assert.equal(normalizeProgression({growth:23,skips:8}).skips,8);
});

test('infinite skips default off and persist independently in profiles and runs', () => {
  const profile = JSON.parse(encodeProfile({skips:2,infiniteSkips:true}));
  assert.equal(decodeProfile(JSON.stringify(profile)).infiniteSkips,true);
  delete profile.settings.infiniteSkips;
  assert.equal(decodeProfile(JSON.stringify(profile)).infiniteSkips,false);
  assert.equal(normalizeProgression({infiniteSkips:1}).infiniteSkips,false);

  const game = run({skips:2,infiniteSkips:true});
  game.startBattle('parish-candlewater');
  win(game);
  game.xp = 0;
  const copy = restored(game);
  assert.equal(copy.stats.infiniteSkips,true);
  assert.equal(copy.skipLevelUp(),false);
  assert.ok(copy.openLevelUpReward());
  const xp = copy.xp;
  const bonus = copy.skipXp;
  assert.ok(copy.skipLevelUp());
  assert.equal(copy.stats.skips,2);
  assert.equal(copy.xp,xp + bonus);
});

test('extra hand slots persist and pre-upgrade combats keep their in-progress hand', () => {
  for (const bonus of [0,1,2]) {
    const game = run({handSizeBonus:bonus});
    game.startBattle('sludge');
    assert.equal(restored(game).battle.hand.filter(Boolean).length,4 + bonus);
  }

  const game = run({handSizeBonus:2});
  game.startBattle('sludge');
  const saved = parsedRun(game);
  delete saved.state.stats.handSizeBonus;
  const legacy = decodeRun(JSON.stringify(saved));
  assert.equal(legacy.battle.hand.length,6);
  legacy.startBattle('sludge');
  assert.equal(legacy.battle.hand.length,4);
});

test('a saved boss reward preserves a claimed Core and removes an unclaimed Core offer', () => {
  const game = run();
  game.map.turn = 15;
  assert.ok(game.startBoss());
  win(game);
  game.rewardRelic = 'emberCore';
  const unclaimed = decodeRun(encodeRun(game));
  assert.equal(unclaimed.takeRewardRelic(),false);
  assert.equal(unclaimed.openingDice,3);
  assert.deepEqual(unclaimed.rewardCards,game.rewardCards);

  assert.ok(game.addRelic('emberCore'));
  const claimed = decodeRun(encodeRun(game));
  assert.equal(claimed.rewardRelic,undefined);
  assert.equal(claimed.openingDice,4);
});

test('permanent HP and charges start fresh, victory healing caps, and Gold Gain scales spoils only', () => {
  const profile = normalizeProgression({growth:20,skips:2,rerolls:4,bans:6,maxHpBonus:5,victoryHeal:6,goldGain:20});
  const game = run(profile);
  assert.equal(game.hp,53);
  assert.equal(game.maxHp,53);
  assert.equal(game.gold,99);
  assert.equal(game.stats.skips,2);
  assert.equal(game.stats.rerolls,4);
  assert.equal(game.stats.bans,6);
  assert.ok(game.addRelic('windfall'));
  assert.equal(game.gold,249);
  assert.ok(game.addRelic('bounty'));
  game.startBattle('sludge');
  game.hp = 51;
  const enemy = game.battle.enemies[0];
  game.gold -= 7;
  enemy.stolenGold = 7;
  game.defeatEnemy(enemy);
  assert.equal(game.gold,249);
  game.lootRng = () => .2;
  win(game);
  assert.equal(game.rewardGold,20); // 17 base gold, including Tally Bead, plus rounded +20%.
  assert.equal(game.rewardXp,48);
  assert.equal(game.hp,53);
  assert.equal(game.rewardHealing,2);
  assert.ok(game.takeRewardGold());
  assert.equal(game.gold,269);
  assert.equal(game.takeRewardGold(),false);
  game.clearBattleIfDone();
  assert.equal(game.rewardHealing,2);
  assert.ok(game.openLevelUpReward());
  assert.ok(game.skipLevelUp());
  assert.equal(game.stats.skips,1);
  assert.equal(profile.skips,2);
  assert.equal(run(profile).stats.skips,2);
});

test('victory healing skips defeat and escape and keeps early boss full healing', () => {
  for (const phase of ['defeat','map','reward','victory']) {
    const game = run({victoryHeal:6});
    if (phase === 'reward' || phase === 'victory') {
      game.map.turn = phase === 'reward' ? 15 : 47;
      assert.ok(game.startBoss());
    } else game.startBattle('sludge');
    game.hp = phase === 'defeat' ? 0 : 10;
    if (phase === 'map') for (const enemy of game.battle.enemies) enemy.escaped = true;
    win(game);
    assert.equal(game.phase,phase);
    assert.equal(game.hp,{defeat:0,map:10,reward:48,victory:16}[phase]);
  }
});

test('a resumed battle preserves commits, piles, collections, and future rolls', () => {
  const game = run();
  game.startBattle('sludge');
  const die = game.battle.dice[0];
  const index = game.battle.hand.findIndex((card,i) => card && game.canPlace(die.id,i,0));
  assert.ok(game.placeDie(die.id,index,0));
  game.battle.rodCharge.set(game.battle.hand[index].id,5);
  const copy = restored(game);
  assert.ok(copy.battle.waiting instanceof Set);
  assert.equal(copy.battle.hand[index].sockets[0][0].id,die.id);
  assert.equal(copy.battle.rodCharge.get(game.battle.hand[index].id),5);
  assert.equal(copy.battle.aiRng,copy.enemyRng);
  assert.equal(copy.battle.draw[0],copy.deck.find(card => card.id === copy.battle.draw[0].id));
  for (const player of [game,copy]) {
    assert.ok(player.reroll(player.battle.dice[0].id));
    assert.ok(player.endTurn());
  }
  assert.deepEqual(parsedRun(copy),parsedRun(game));
});

test('resuming deck choices, event bags, and rewards preserves references and one-time claims', () => {
  const game = run({skips:2,rerolls:2,bans:2});
  game.openChoice('camp','upgrade');
  const choice = restored(game);
  const card = choice.choice.options[0];
  assert.equal(card,choice.deck.find(candidate => candidate.id === card.id));
  assert.ok(choice.choose(card.id));
  assert.equal(card.up,true);
  choice.event = choice.bagDraw(choice.eventStream);
  choice.eventOffers = new Map([['new:null',['bash']]]);
  const event = restored(choice);
  assert.equal(event.event,event.eventStream.last);
  assert.deepEqual(event.eventOffers.get('new:null'),['bash']);
  for (let i = 0; i < 35; i++) assert.equal(event.bagDraw(event.eventStream),choice.bagDraw(choice.eventStream));

  event.startBattle('sludge');
  win(event);
  assert.ok(event.takeRewardGold());
  assert.ok(event.openLevelUpReward());
  assert.ok(event.rerollLevelUp());
  const banned = event.levelUpReward.options[0];
  assert.ok(event.banishLevelUpCard(banned));
  assert.ok(event.openLevelUpReward());
  const reward = restored(event);
  assert.equal(reward.takeRewardGold(),false);
  assert.ok(reward.bannedCards.has(banned));
  assert.equal(reward.stats.rerolls,1);
  assert.equal(reward.stats.bans,1);
  assert.ok(reward.skipLevelUp());
  assert.equal(restored(reward).stats.skips,1);
  assert.equal(decodeRun('broken'),null);
  reward.phase = 'victory';
  assert.equal(isActiveRun(reward),false);
  assert.equal(decodeRun(encodeRun(reward)),null);
});

test('an old save keeps its current fight and draws a new enemy after that fight', () => {
  const game = run();
  game.startBattle('sludge');
  const saved = parsedRun(game);
  const [last,...bag] = legacyEncounterPools[0].easy;
  Object.assign(saved.encounters[0].easy,{bag,last});
  const copy = decodeRun(JSON.stringify(saved));
  assert.ok(copy);
  assert.equal(copy.battle.encounter,'sludge');
  assert.ok(copy.endTurn());
  const stream = copy.encounterStreams[0].easy;
  assert.deepEqual(stream.bag,[]);
  assert.equal(stream.last,undefined);
  assert.ok(encounterPools[0].easy.includes(copy.bagDraw(stream)));
});

test('old encounter bags drop deleted fights while preserving live entries and RNG state', () => {
  const game = run();
  game.startBattle('sludge');
  const saved = parsedRun(game);
  const deleted = [
    ['red-horn-warden',0,'boss'],
    ['keel-ripper',0,'elite'],
    ['pond-lancer',2,'hard'],
  ];
  for (const [id,act,tier] of deleted) {
    assert.equal(Object.hasOwn(encounters,id),false);
    assert.equal(game.canEncounter(id),false);
    const bag = encounterPools[act][tier].slice(0,2);
    Object.assign(saved.encounters[act][tier],{bag:[bag[0],id,bag[1]],last:id});
  }
  const copy = decodeRun(JSON.stringify(saved));
  assert.ok(copy);
  assert.equal(copy.battle.encounter,'sludge');
  for (const [,act,tier] of deleted) {
    const stream = copy.encounterStreams[act][tier];
    assert.deepEqual(stream.bag,encounterPools[act][tier].slice(0,2));
    assert.equal(stream.last,undefined);
    assert.equal(stream.rng.getState(),saved.encounters[act][tier].rng);
  }
});

test('older saves recognize reroll-reactive foes and pending Strength loss persists', () => {
  const game = run();
  game.startBattle('parish-plumb-line');
  const saved = parsedRun(game);
  delete saved.combat.enemies[0].effects.strengthOnReroll;
  const migrated = decodeRun(JSON.stringify(saved));
  assert.ok(migrated);
  assert.ok(migrated.reroll(migrated.battle.dice[0].id));
  const copy = restored(migrated);
  const [enemy] = copy.battle.enemies;
  assert.equal(enemy.strength,2);
  assert.equal(enemy.effects.loseStrength,2);
  const hp = copy.hp;
  assert.ok(copy.endTurn());
  assert.equal(hp - copy.hp,6);
  assert.equal(enemy.strength,0);
  assert.equal(enemy.effects.loseStrength,undefined);
});
