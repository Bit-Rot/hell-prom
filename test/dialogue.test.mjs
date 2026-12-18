import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {legacyCampIds} from '../dialogue-camp-migration.mjs';
import {sceneCompletedTag} from '../dialogue-conditions.mjs';
import {frontier} from '../campaign-map.mjs';
import {combatDialogue, dialogueScenes} from '../dialogue-scenes.mjs';
import {eldritchEncounters} from '../eldritch-catalogue.mjs';
import {currentDialogue, dialogueAction, enterDialogue} from '../dialogue.mjs';
import {validateCombatPool} from '../dialogue-schema.mjs';
import {playableIds} from '../roster.mjs';
import {Game, seededRandom} from '../game.mjs';
import {decodeRun, encodeRun} from '../run-storage.mjs';
import {readScene, validateScene} from '../tools/build-dialogue.mjs';
import {gameSpec, PlaySession} from '../tools/playtest-game.mjs';
import {replayEngine} from '../tools/playtest-results.mjs';

const choice = await readScene(new URL('./fixtures/dialogue-choice.yml', import.meta.url));
const scriptedScenes = dialogueScenes.filter(scene => !legacyCampIds.has(scene.id));
const start = (seed = 'lantern-route-30', scenes = scriptedScenes, permanentTags) =>
  new Game(seededRandom(seed), undefined, undefined, undefined, {dialogueScenes:scenes, permanentTags});
const advance = game => assert.equal(dialogueAction(game, 'dialogue-advance'), true);
const finish = game => {
  while (game.dialogue) advance(game);
};

test('the checked-in catalogue is current and YAML rejects duplicate keys', async () => {
  const compiler = fileURLToPath(new URL('../tools/build-dialogue.mjs', import.meta.url));
  execFileSync(process.execPath, [compiler, '--check']);
  const directory = await mkdtemp(join(tmpdir(), 'hell-prom-dialogue-'));
  try {
    const file = join(directory, 'duplicate.yml');
    await writeFile(file, 'id: first\nid: duplicate\n');
    await assert.rejects(readScene(file), /Map keys must be unique/);
  } finally {
    await rm(directory, {recursive:true});
  }
});

test('dialogue validation rejects broken references, cues, cycles and missing fallbacks', () => {
  function invalid(scene, change, message) {
    const draft = structuredClone(scene);
    change(draft);
    assert.throws(() => validateScene(draft), message);
  }
  const battle = dialogueScenes.find(scene => scene.trigger.on === 'battle');
  const camp = dialogueScenes.find(scene => scene.id === 'campfire-lantern');
  const opening = dialogueScenes.find(scene => scene.trigger.on === 'opening');
  invalid(battle, scene => { scene.trigger.encounter = 'missing'; }, /invalid trigger encounter/);
  invalid(battle, scene => { scene.beats[0].branches[0].to = 'missing'; }, /unknown beat missing/);
  invalid(battle, scene => { scene.beats[0].branches.pop(); }, /unconditional branch/);
  invalid(battle, scene => { scene.beats.at(-1).next = 'listen'; }, /cycle/);
  invalid(camp, scene => { scene.beats.find(beat => beat.id === 'rattle').segments[1].sound = 'missing'; }, /unknown sound/);
  invalid(camp, scene => { scene.beats.find(beat => beat.id === 'rattle').segments[1].focus = 'brock'; }, /focus must be in the cast/);
  invalid(opening, scene => { scene.beats[2].variants.forEach(v => { v.when = [{party:'riley'}]; }); }, /unconditional variant/);
  invalid(choice, scene => { scene.skippable = true; }, /skippable scene/);
  invalid(choice, scene => { scene.beats[1].options.pop(); }, /unconditional choice/);
  invalid(choice, scene => { scene.trigger.when = [{party:'missing'}]; }, /unknown party member/);
  invalid(choice, scene => { scene.cast['upper-left'] = 'felix'; }, /unknown field/);
  invalid(opening, scene => { scene.cast.left.push('parish-wicklimpet'); }, /cast left must list up to 5/);
  invalid(battle, scene => { scene.cast.right = ['missing-enemy']; }, /invalid cast/);
  invalid(battle, scene => { scene.cast.right = ['brock']; }, /invalid cast/);
  invalid(battle, scene => {
    scene.cast.right = ['parish-wicklimpet'];
    scene.beats[1].segments[0].expressions['parish-wicklimpet'] = 'happy';
  }, /uses its neutral encounter art/);
});

test('the opening casts the five party members and encounters can name an enemy speaker', () => {
  assert.deepEqual(currentDialogue(start()).cast,
    {left:['candice','brock','riley','max','felix'], right:[]});
  const battle = structuredClone(dialogueScenes.find(scene => scene.trigger.on === 'battle'));
  battle.cast.right = ['parish-wicklimpet'];
  battle.beats[2].speaker = 'parish-wicklimpet';
  const game = start('enemy-speaker', [validateScene(battle)]);
  assert.ok(game.startBattle('parish-candlewater'));
  assert.equal(currentDialogue(game).name, 'Wicklimpet');
  assert.deepEqual(currentDialogue(game).cast, {left:['brock','felix'], right:['parish-wicklimpet']});
});

test('party composition controls openings, campsites and the Candlewater fallback', () => {
  const lantern = dialogueScenes.find(scene => scene.id === 'campfire-lantern');
  for (let mask = 0; mask < 2 ** playableIds.length; mask++) {
    const ids = playableIds.filter((id,index) => mask & (1 << index));
    if (ids.length < 2) continue;
    const game = new Game(seededRandom('cast'),ids,{},[],{dialogueScenes,combatDialogue});
    const opening = currentDialogue(game);
    assert.equal(opening.scene,ids.length === 5 ? 'run-opening' : 'small-party-opening');
    if (ids.length < 5) assert.deepEqual(opening.cast,{left:[],right:[]});
    assert.deepEqual(currentDialogue(decodeRun(encodeRun(game))),opening);
    finish(game);
    const camp = enterDialogue(game,'camp');
    assert.ok(camp);
    const {left,right} = currentDialogue(game).cast;
    assert.ok([...left,...right].every(id => ids.includes(id)));
    finish(game);
    assert.notEqual(enterDialogue(game,'camp'),camp);
    finish(game);
    // This scene has only a tag condition, so both sides of its cast must also be checked.
    game.dialogueScenes = [lantern];
    assert.equal(enterDialogue(game,'camp'),ids.includes('max') && ids.includes('riley') ? lantern.id : undefined);
    finish(game);
    game.dialogueScenes = dialogueScenes;
    game.dialogueRng = () => .9;
    assert.ok(game.startBattle('parish-candlewater'));
    const view = currentDialogue(game);
    const scripted = ids.includes('brock') && ids.includes('felix');
    assert.equal(view.scene,scripted ? 'candlewater' : 'combat-parish-candlewater');
    assert.equal(view.cast.left.length,2);
    assert.ok(view.cast.left.every(id => ids.includes(id)));
  }
});

test('opening snapshots and restores the random line without perturbing campaign RNG', () => {
  const games = [start(), start(), start('lantern-route-30', [])];
  const [game, duplicate, control] = games;
  assert.equal(game.phase, 'map');
  assert.equal(currentDialogue(game).scene, 'run-opening');
  assert.equal(game.explore('1,0'), false);
  for (const model of [game, duplicate]) {
    advance(model);
    advance(model);
  }
  const view = currentDialogue(game);
  const step = game.dialogue.path.at(-1);
  assert.equal(step.variant, duplicate.dialogue.path.at(-1).variant);
  assert.match(step.variant, /^(corsage|formalwear)$/);
  assert.equal(view.history.length, 2);
  assert.equal(view.beat, 'dress-code');
  const save = encodeRun(game);
  const loaded = decodeRun(save);
  assert.deepEqual(currentDialogue(loaded), view);
  assert.equal(loaded.dialogueRng.getState(), game.dialogueRng.getState());
  finish(loaded);
  assert.equal(loaded.dialogue, null);
  assert.deepEqual(loaded.map, control.map);
  assert.equal(loaded.rng.getState(), control.rng.getState());
  for (const model of [loaded, control]) assert.ok(model.explore('1,0'));
  assert.deepEqual(loaded.battle, {...control.battle, aiRng:loaded.battle.aiRng});
  assert.equal(loaded.rng.getState(), control.rng.getState());

  const updated = dialogueScenes.map(scene => scene.id === view.scene ?
    {...scene, beats:scene.beats.filter(beat => beat.id !== view.beat)} : scene);
  const fallback = decodeRun(save, {dialogueScenes:updated});
  assert.equal(fallback.dialogue, null);
  assert.equal(fallback.phase, 'map');
  assert.ok(fallback.explore('1,0'));
});

test('a camp scene can play once while Candlewater repeats on each matching entry', () => {
  const game = start();
  finish(game);
  assert.ok(game.explore('-1,0'));
  assert.ok(game.takeEvent('leave'));
  assert.ok(game.explore('-2,0'));
  assert.equal(currentDialogue(game).scene, 'campfire-lantern');
  assert.equal(game.camp(true), false);
  assert.equal(game.tags.hasRunTag('heard-lantern-rattle'), false);
  advance(game);
  assert.equal(currentDialogue(game).segments[1].sound, 'lantern-rattle');
  const camp = decodeRun(encodeRun(game), {dialogueScenes:scriptedScenes, combatDialogue:{}});
  assert.equal(currentDialogue(camp).beat, 'rattle');
  finish(camp);
  assert.equal(camp.tags.hasRunTag('heard-lantern-rattle'), true);
  assert.ok(camp.camp(true));

  assert.ok(camp.explore('1,0'));
  assert.equal(camp.battle.encounter, 'parish-candlewater');
  assert.equal(currentDialogue(camp).beat, 'heard');
  assert.equal(camp.battle.turn, 1);
  assert.equal(camp.endTurn(), false);
  assert.equal(camp.winFight(), false);
  assert.equal(camp.targetEnemy(camp.battle.target), false);
  assert.ok(dialogueAction(camp, 'dialogue-skip'));
  assert.equal(camp.battle.turn, 1);
  assert.ok(camp.endTurn());
  camp.advance();
  assert.ok(camp.startBattle('parish-candlewater'));
  assert.equal(currentDialogue(camp).beat, 'heard');
  finish(camp);
  assert.equal(camp.phase, 'battle');

  camp.advance();
  assert.ok(camp.explore('-3,1'));
  assert.ok(camp.takeEvent('leave'));
  const secondCamp = camp.map.tiles.find(tile => frontier(camp.map).has(tile.id) && tile.kind === 'camp');
  assert.ok(secondCamp);
  assert.ok(camp.explore(secondCamp.id));
  assert.equal(currentDialogue(camp),null);
  assert.equal(camp.tags.runEntries().filter(tag => tag === 'heard-lantern-rattle').length, 1);
  assert.ok(camp.camp(false));
  assert.equal(camp.phase, 'choice');
});

test('skipping a camp does not grant the tag and an older save can enter future scenes', () => {
  const saved = JSON.parse(encodeRun(start('lantern-route-30', [])));
  delete saved.state.dialogue;
  delete saved.dialogueRng;
  const game = decodeRun(JSON.stringify(saved), {dialogueScenes:scriptedScenes});
  assert.equal(game.dialogue, null);
  assert.ok(game.explore('-1,0'));
  assert.ok(game.takeEvent('leave'));
  assert.ok(game.explore('-2,0'));
  assert.ok(dialogueAction(game, 'dialogue-skip'));
  assert.equal(game.tags.hasRunTag('heard-lantern-rattle'), false);
  assert.ok(game.camp(true));
  assert.ok(game.explore('1,0'));
  assert.equal(currentDialogue(game).scene,'candlewater');
  assert.equal(currentDialogue(game).beat,'first-time');
});

test('pending choices persist, filter by party and both tag scopes, and have two outcomes', () => {
  const game = start('choice', [choice]);
  game.tags.addRunTag('lantern-keeper');
  game.tags.addRunTag('saw-the-flame');
  advance(game);
  assert.deepEqual(currentDialogue(game).choices.map(option => option.id), ['take', 'leave']);
  assert.equal(dialogueAction(game, 'dialogue-skip'), false);
  assert.equal(dialogueAction(game, 'dialogue-advance'), false);
  assert.equal(dialogueAction(game, 'dialogue-choose', 'inspect'), false);
  const snapshot = encodeRun(game);
  for (const id of ['take', 'leave']) {
    const loaded = decodeRun(snapshot, {dialogueScenes:[choice]});
    assert.deepEqual(currentDialogue(loaded), currentDialogue(game));
    assert.ok(dialogueAction(loaded, 'dialogue-choose', id));
    assert.equal(loaded.tags.hasRunTag(id === 'take' ? 'took-lantern' : 'left-lantern'), true);
    const line = decodeRun(encodeRun(loaded), {dialogueScenes:[choice]});
    assert.deepEqual(currentDialogue(line), currentDialogue(loaded));
    finish(line);
    assert.equal(line.phase, 'map');
    assert.equal(line.tags.runEntries().filter(tag => tag.endsWith('-lantern')).length, 1);
  }

  const tagged = start('choice', [choice], new Set(['lantern-keeper', 'saw-the-flame']));
  tagged.characterIds = tagged.characterIds.filter(id => id !== 'max');
  advance(tagged);
  assert.deepEqual(currentDialogue(tagged).choices.map(option => option.id), ['inspect', 'leave']);
  const fallback = start('choice', [choice]);
  fallback.characterIds = fallback.characterIds.filter(id => id !== 'max');
  advance(fallback);
  assert.deepEqual(currentDialogue(fallback).choices.map(option => option.id), ['leave']);
});

test('line groups filter eligible variants before drawing', () => {
  const opening = structuredClone(dialogueScenes.find(scene => scene.trigger.on === 'opening'));
  opening.beats[2].variants[0].when = [{runTag:'unearned'}];
  for (let i = 0; i < 12; i++) {
    const game = start(i, [opening]);
    advance(game);
    advance(game);
    assert.equal(game.dialogue.path.at(-1).variant, 'corsage');
  }
});

test('campaign traces contain dialogue steps and the CLI exposes eligible choices', () => {
  const session = new PlaySession({...gameSpec('cli-choice'),dialogueFixture:choice}, null);
  assert.deepEqual(session.state().actions, ['dialogue-advance']);
  const response = session.act('dialogue-advance', 0);
  assert.deepEqual(response.actions, ['dialogue-choose:take', 'dialogue-choose:leave']);
  assert.deepEqual(response.state.dialogue.choices, [['take', 'Take it.'], ['leave', 'Leave it here.']]);
  assert.equal(session.act('dialogue-choose:leave', 1).state.dialogue.text, 'Leave a mark so we can find it later.');
  assert.equal(session.trace.steps[1].visible.dialogue.beat, 'empty-handed');
  assert.equal(replayEngine(session.trace).ok, true);
});


const combatRun = (seed, scenes = []) =>
  new Game(seededRandom(seed), undefined, undefined, undefined, {dialogueScenes:scenes, combatDialogue});

test('every campaign fight can pick two distinct speakers and stage them on the left', () => {
  for (const id of Object.keys(eldritchEncounters)) {
    const game = combatRun(id);
    game.dialogueRng = () => .99;
    assert.ok(game.startBattle(id));
    const first = currentDialogue(game);
    assert.equal(first.scene, 'combat-' + id);
    assert.deepEqual(first.cast, {left:['riley', 'felix'], right:[]});
    const riley = combatDialogue[id].riley[2];
    assert.equal(first.text, riley.text ?? riley);
    assert.equal(game.endTurn(), false);
    advance(game);
    const felix = combatDialogue[id].felix[2];
    assert.equal(currentDialogue(game).text, felix.text ?? felix);
    advance(game);
    assert.equal(currentDialogue(game), null);
    assert.equal(game.battle.turn, 1);
  }
});

test('ordinary fights can open with zero, one or two speakers and bosses always speak twice', () => {
  for (const [id, chance, count] of [
    ['parish-latched-crossing', .19, 0],
    ['parish-latched-crossing', .2, 1],
    ['parish-latched-crossing', .6, 2],
    ['parish-two-tolls', .19, 2],
  ]) {
    const game = combatRun(id);
    let draws = 0;
    game.dialogueRng = () => {
      draws++;
      return chance;
    };
    assert.ok(game.startBattle(id));
    assert.equal(game.dialogue?.combatLines.length ?? 0, count);
    assert.equal(draws, count * 2 + Number(eldritchEncounters[id].tier !== 'boss'));
    finish(game);
    assert.equal(draws, count * 2 + Number(eldritchEncounters[id].tier !== 'boss'));
  }
  const game = combatRun('party-filter');
  game.characterIds = ['candice'];
  assert.ok(game.startBattle('parish-two-tolls'));
  assert.deepEqual(currentDialogue(game).cast.left, ['candice']);
  advance(game);
  assert.equal(currentDialogue(game), null);
});

test('a combat save keeps both selections without using combat or encounter randomness', () => {
  const game = combatRun('boss-save');
  const control = start('boss-save', []);
  const encounter = 'moon-tide-by-another-clock';
  for (const model of [game, control]) assert.ok(model.startBattle(encounter));
  assert.equal(game.rng.getState(), control.rng.getState());
  assert.equal(game.enemyRng.getState(), control.enemyRng.getState());
  assert.deepEqual(game.battle, {...control.battle, aiRng:game.battle.aiRng});
  const save = encodeRun(game);
  const loaded = decodeRun(save);
  assert.deepEqual(currentDialogue(loaded), currentDialogue(game));
  assert.deepEqual(loaded.dialogue.combatLines, game.dialogue.combatLines);
  assert.equal(loaded.dialogueRng.getState(), game.dialogueRng.getState());
  assert.equal(Object.hasOwn(JSON.parse(save).state, 'combatDialogue'), false);
  for (const model of [loaded, game]) advance(model);
  assert.deepEqual(currentDialogue(loaded), currentDialogue(game));
  assert.deepEqual(currentDialogue(decodeRun(encodeRun(loaded))), currentDialogue(game));
  for (const model of [loaded, game]) advance(model);
  assert.equal(loaded.dialogue, null);
  assert.equal(game.dialogue, null);
  assert.equal(game.dialogueRng.getState(), loaded.dialogueRng.getState());

  const broken = JSON.parse(save);
  broken.state.dialogue.combatLines[0][1] = 99;
  const fallback = decodeRun(JSON.stringify(broken));
  assert.equal(fallback.dialogue, null);
  assert.equal(fallback.phase, 'battle');
});

test('combat banter uses variable lists, skips empty speakers and saves the spoken lines', () => {
  const encounter = 'parish-two-tolls';
  const pool = {[encounter]:{brock:['One.'],candice:[],felix:['A.','B.','C.','D.'],max:[],riley:[]}};
  const game = combatRun('variable-banter');
  game.combatDialogue = pool;
  const rng = game.dialogueRng;
  game.dialogueRng = () => .99;
  assert.ok(game.startBattle(encounter));
  game.dialogueRng = rng;
  assert.deepEqual(game.dialogue.combatLines,[['felix','D.'],['brock','One.']]);
  const save = encodeRun(game);
  const afterEdit = decodeRun(save,{combatDialogue:{}});
  assert.equal(currentDialogue(afterEdit).text,'D.');
  advance(afterEdit);
  assert.equal(currentDialogue(afterEdit).text,'One.');

  const legacy = JSON.parse(save);
  legacy.state.dialogue.combatLines = [['felix',3],['brock',0]];
  assert.equal(currentDialogue(decodeRun(JSON.stringify(legacy),{combatDialogue:pool})).text,'D.');
  const shortened = {[encounter]:{...pool[encounter],felix:['A.']}};
  assert.equal(decodeRun(JSON.stringify(legacy),{combatDialogue:shortened}).dialogue,null);

  const quiet = combatRun('empty-banter');
  quiet.combatDialogue = {[encounter]:{brock:[],candice:[],felix:[],max:[],riley:[]}};
  const before = quiet.dialogueRng.getState();
  assert.ok(quiet.startBattle(encounter));
  assert.equal(currentDialogue(quiet),null);
  assert.equal(quiet.dialogueRng.getState(),before);
});

test('banter checks every required teammate before drawing and saves the resolved callback', () => {
  const encounter = 'parish-two-tolls';
  const missing = {text:'Wait for Max.',when:[{party:'felix'},{party:'max'}]};
  const callback = {text:'Here.',when:[{party:'brock'}],runTag:'heard',taggedText:'Again.'};
  const pool = {brock:[missing],candice:['Absent.'],max:[],felix:[missing,callback],riley:[]};
  validateCombatPool(pool,encounter);
  for (const when of [[],[{party:'unknown'}],[{party:'max',extra:true}],[{runTag:'heard'}]]) {
    assert.throws(() => validateCombatPool({...pool,brock:[{text:'Hello',when}]},encounter),/party conditions/);
  }
  const game = new Game(seededRandom('callback'),['brock','felix'],{},[],{combatDialogue:{[encounter]:pool}});
  game.tags.addRunTag('heard');
  assert.ok(game.startBattle(encounter));
  assert.deepEqual(game.dialogue.combatLines,[['felix','Again.']]);
  game.tags.removeRunTag('heard');
  assert.equal(currentDialogue(decodeRun(encodeRun(game),{combatDialogue:{}})).text,'Again.');
});

test('published banter requires named teammates and a full roster for five-person references', () => {
  for (const pool of Object.values(combatDialogue)) {
    for (const [speaker,lines] of Object.entries(pool)) {
      for (const line of lines) {
        const text = line.text ?? line;
        const required = [speaker,...(line.when ?? []).map(condition => condition.party)];
        for (const id of playableIds) {
          if (/five (people|voices|of (our|us))/i.test(text) || new RegExp('\\b' + id + '\\b','i').test(text)) {
            assert.ok(required.includes(id),text);
          }
        }
      }
    }
  }
});

test('Candlewater prefers a matching scene and uses tagged banter when conditions fail', () => {
  const id = 'parish-candlewater';
  const scene = dialogueScenes.find(scene => scene.id === 'candlewater');
  const variant = combatDialogue[id].felix.findIndex(line => typeof line === 'object');
  assert.ok(variant >= 0);
  const {runTag,text,taggedText} = combatDialogue[id].felix[variant];

  for (const heard of [false,true]) {
    const game = combatRun('scripted-candlewater',[{...scene,combatFallback:true}]);
    if (heard) game.tags.addRunTag(runTag);
    const rng = game.dialogueRng.getState();
    assert.ok(game.startBattle(id));
    assert.equal(currentDialogue(game).scene,'candlewater');
    assert.equal(currentDialogue(game).beat,heard ? 'heard' : 'first-time');
    assert.equal(game.dialogueRng.getState(),rng);
    const loaded = decodeRun(encodeRun(game));
    assert.deepEqual(currentDialogue(loaded),currentDialogue(game));
  }

  const conditional = {...scene,trigger:{...scene.trigger,when:[{runTag:'reveal-the-lantern'}]}};
  for (const heard of [false,true]) {
    const game = combatRun('combat-lantern',[conditional]);
    if (heard) game.tags.addRunTag(runTag);
    const rolls = [.4,.65,(variant + .5) / combatDialogue[id].felix.length];
    const rng = game.dialogueRng;
    game.dialogueRng = () => rolls.shift();
    assert.ok(game.startBattle(id));
    game.dialogueRng = rng;
    assert.equal(currentDialogue(game).scene,'combat-' + id);
    assert.equal(currentDialogue(game).text,heard ? taggedText : text);
    assert.deepEqual(currentDialogue(decodeRun(encodeRun(game))),currentDialogue(game));
  }

  const eligible = combatRun('matching-candlewater',[conditional]);
  eligible.tags.addRunTag('reveal-the-lantern');
  assert.ok(eligible.startBattle(id));
  assert.equal(currentDialogue(eligible).scene,'candlewater');

  const quiet = combatRun('quiet-candlewater',[conditional]);
  quiet.dialogueRng = () => .1;
  assert.ok(quiet.startBattle(id));
  assert.equal(currentDialogue(quiet),null);
});

test('new CLI traces record and replay random combat dialogue', () => {
  const session = new PlaySession(gameSpec('boss-lines', {}, {encounter:'archive-writ-of-two-hands'}), null);
  const opening = session.state();
  assert.match(opening.state.dialogue.scene, /^combat-/);
  assert.deepEqual(opening.actions, ['dialogue-advance', 'dialogue-skip']);
  assert.ok(session.act('dialogue-advance', 0).state.dialogue);
  assert.equal(session.act('dialogue-advance', 1).state.dialogue, undefined);
  assert.equal(replayEngine(session.trace).ok, true);
});

test('campsites select the highest eligible scene without consuming dialogue RNG', () => {
  const game = start('camp-priority', dialogueScenes);
  finish(game);
  game.phase = 'camp';
  const rng = game.dialogueRng.getState();
  const ranked = dialogueScenes.filter(scene => scene.trigger.on === 'camp')
    .sort((a,b) => b.priority - a.priority);
  for (const scene of ranked) {
    assert.equal(enterDialogue(game,'camp'),scene.id);
    assert.ok(game.tags.hasRunTag(sceneCompletedTag(scene.id)));
    finish(game);
  }
  assert.equal(enterDialogue(game,'camp'),undefined);
  assert.equal(game.dialogue,null);
  assert.equal(game.dialogueRng.getState(),rng);
});

test('a campsite save restores the current conversation and migrates previously played pairs to tags', () => {
  const game = start('lantern-route-646', dialogueScenes);
  finish(game);
  assert.ok(game.explore('-1,1'));
  assert.ok(game.takeEvent('leave'));
  assert.ok(game.explore('-2,2'));
  assert.equal(currentDialogue(game).scene, 'camp-lantern-and-tape');
  assert.equal(game.camp(true), false);
  advance(game);
  advance(game);
  assert.equal(currentDialogue(game).beat, 'rattle');
  const legacy = JSON.parse(encodeRun(game));
  legacy.state.runTags = legacy.state.runTags.filter(tag => tag !== sceneCompletedTag('camp-lantern-and-tape'));
  legacy.state.campConversationsSeen = ['camp-lantern-and-tape'];
  legacy.state.dialogue.path = legacy.state.dialogue.path.filter(step => step.beat !== 'mark-scene-seen');
  const loaded = decodeRun(JSON.stringify(legacy));
  assert.deepEqual(currentDialogue(loaded),currentDialogue(game));
  assert.ok(loaded.tags.hasRunTag(sceneCompletedTag('camp-lantern-and-tape')));

  for (const model of [game, loaded]) {
    finish(model);
    assert.equal(model.tags.hasRunTag('heard-lantern-rattle'), true);
    assert.ok(model.camp(true));
    model.phase = 'camp';
    enterDialogue(model, 'camp');
  }
  const next = currentDialogue(loaded);
  assert.deepEqual(next, currentDialogue(game));
  assert.notDeepEqual(next.cast, {left:['max'], right:['riley']});
  assert.equal(loaded.tags.runEntries().filter(tag => tag.startsWith('scene-completed:')).length,2);
});

test('run and permanent save tags use the canonical completion prefix after reload', () => {
  const game = start('campsite-completion-format',dialogueScenes);
  finish(game);
  const label = 'camp-lantern-and-tape';
  const saved = JSON.parse(encodeRun(game));
  saved.state.runTags.push('seen-scene:' + label);
  const profile = new Set(['seen-scene:previous-campaign']);
  const restored = decodeRun(JSON.stringify(saved),{permanentTags:profile});
  assert.ok(restored.tags.runEntries().includes(sceneCompletedTag(label)));
  assert.ok(profile.has(sceneCompletedTag('previous-campaign')));
  assert.equal(enterDialogue(restored,'camp'),'camp-east-exit');
});
