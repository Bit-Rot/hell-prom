import assert from 'node:assert/strict';
import {test} from 'node:test';
import {oncePerRun, sceneCompletedTag} from '../dialogue-conditions.mjs';
import {eventsById} from '../content.mjs';
import {currentDialogue, dialogueAction, enterDialogue} from '../dialogue.mjs';
import {applyDialogueEdits, makeDialogueEdits} from '../dialogue-edits.mjs';
import {combatDialogue, dialogueScenes} from '../dialogue-scenes.mjs';
import {validateDialogueScenes} from '../dialogue-schema.mjs';
import {Game, seededRandom} from '../game.mjs';
import {decodeRun, encodeRun, isActiveRun} from '../run-storage.mjs';
import {planDialogueEdits} from '../tools/apply-dialogue.mjs';

const eventId = 'parish-recover-the-cloth';
const eventTag = 'event-completed:' + eventId;
const victoryScene = (id, priority, when) => ({
  id, priority, trigger:{on:'victory', when},
  cast:{left:['candice']},
  beats:[{id:'line-1', type:'line', speaker:'candice', segments:[{text:id}]}],
});
const general = victoryScene('general-victory', 10, [{runTag:'won-this-run'}]);
const special = victoryScene('event-victory', 20, [{runTag:eventTag}]);

function win(game) {
  for (const enemy of game.battle.enemies) enemy.hp = 0;
  assert.ok(game.clearBattleIfDone());
}

test('victory dialogue prefers the highest matching scene and resumes across a save', () => {
  for (const [completeEvent, scene] of [[false, general], [true, special]]) {
    const permanentTags = new Set();
    const game = new Game(seededRandom('win-dialogue'), undefined, undefined, undefined,
      {dialogueScenes:[general, special], permanentTags});
    game.phase = 'event';
    game.event = eventsById[eventId];
    if (completeEvent) {
      assert.ok(game.takeEvent('fight:' + eventId));
      assert.equal(game.tags.hasRunTag(eventTag), false);
      win(game);
    } else assert.ok(game.takeEvent('leave'));
    assert.equal(game.tags.hasRunTag(eventTag), completeEvent);
    assert.equal(permanentTags.has('won-a-run'), false);

    game.advance();
    game.map.turn = 47;
    assert.ok(game.startBoss());
    win(game);
    assert.equal(game.phase, 'victory');
    assert.equal(permanentTags.has('won-a-run'), true);
    assert.equal(currentDialogue(game).scene, scene.id);
    assert.equal(isActiveRun(game), true);
    const loaded = decodeRun(encodeRun(game), {dialogueScenes:[general, special], permanentTags});
    assert.deepEqual(currentDialogue(loaded), currentDialogue(game));
    assert.ok(dialogueAction(loaded, 'dialogue-advance'));
    assert.equal(isActiveRun(loaded), false);

    const next = new Game(seededRandom('next-run'), undefined, undefined, undefined, {permanentTags});
    assert.equal(next.tags.hasPermanentTag('won-a-run'), true);
    assert.equal(next.tags.hasRunTag('won-this-run'), false);
    assert.equal(next.tags.hasRunTag(eventTag), false);
  }
});

test('a designer can reorder overlapping rules and campsite scenes respect their rank', () => {
  assert.throws(() => validateDialogueScenes([general, {...special, priority:10}]), /priority 10 is already used/);
  const beat = {id:'line-1',type:'line',speaker:'candice',segments:[{text:'Camp'}]};
  const otherCamp = {id:'camp-general',priority:10,trigger:{on:'camp'},cast:{left:['candice']},beats:[beat]};
  const rankedCamp = oncePerRun({...otherCamp,id:'camp-event',skippable:true,priority:20,
    trigger:{on:'camp',when:[{runTag:eventTag},{party:'candice'}]}});
  validateDialogueScenes([rankedCamp,otherCamp]);
  assert.throws(() => validateDialogueScenes([{...otherCamp,priority:undefined}]),/priority must be a whole number/);
  const game = new Game(seededRandom('ranked-camp'), undefined, undefined, undefined,
    {dialogueScenes:[otherCamp, rankedCamp, special, {...general, priority:30}]});
  enterDialogue(game,'camp');
  assert.equal(currentDialogue(game).scene,otherCamp.id);
  assert.ok(dialogueAction(game,'dialogue-advance'));
  game.tags.addRunTag(eventTag);
  game.tags.addRunTag('won-this-run');
  enterDialogue(game, 'victory');
  assert.equal(currentDialogue(game).scene, general.id);
  assert.ok(dialogueAction(game, 'dialogue-advance'));
  enterDialogue(game, 'camp');
  assert.equal(currentDialogue(game).scene, rankedCamp.id);
  assert.ok(dialogueAction(game, 'dialogue-skip'));
  assert.ok(game.tags.hasRunTag(sceneCompletedTag(rankedCamp.id)));
  enterDialogue(game, 'camp');
  assert.equal(currentDialogue(game).scene, otherCamp.id);
});

test('an absent permanent tag ignores a run-only tag of the same name', () => {
  const tag = 'key-returned';
  const firstVisit = victoryScene('victory-first-key',20,[{notPermanentTag:tag}]);
  validateDialogueScenes([firstVisit,general]);
  const game = new Game(seededRandom('first-key'),undefined,undefined,undefined,
    {dialogueScenes:[firstVisit,general]});
  game.tags.addRunTag(tag);
  game.tags.addRunTag('won-this-run');
  assert.equal(enterDialogue(game,'victory'),firstVisit.id);
  assert.ok(dialogueAction(game,'dialogue-advance'));
  game.tags.grantPermanentTag(tag);
  assert.equal(enterDialogue(game,'victory'),general.id);
});

test('pre-rename exports rebase their old seen tag onto the canonical completion tag', async () => {
  const scene = dialogueScenes.find(entry => entry.id === 'camp-east-exit');
  const toOld = value => value.replace(/^scene-completed:/,'seen-scene:');
  const before = structuredClone(scene);
  const rule = before.trigger.when.find(condition => condition.notRunTag);
  rule.notRunTag = toOld(rule.notRunTag);
  before.beats[0].tag = toOld(before.beats[0].tag);
  const after = structuredClone(before);
  after.beats[1].segments[0].text = 'The old prefix is seen-scene: in dialogue text.';
  const plan = await planDialogueEdits({version:1,scenes:[{before,after}],combat:[]});
  const migrated = plan.catalogue.scenes.find(entry => entry.id === scene.id);
  assert.deepEqual(migrated.trigger,scene.trigger);
  assert.equal(migrated.beats[0].tag,sceneCompletedTag(scene.id));
  assert.equal(migrated.beats[1].segments[0].text,after.beats[1].segments[0].text);
});

test('event menus only grant completion after committing the event result', () => {
  const game = new Game(seededRandom('event-completion'));
  game.phase = 'event';
  game.event = eventsById['hungry-mold'];
  assert.ok(game.takeEvent('event-transform'));
  assert.ok(game.cancelChoice());
  assert.equal(game.tags.hasRunTag('event-completed:hungry-mold'), false);
  assert.ok(game.takeEvent('event-transform'));
  assert.ok(game.choose(game.choice.options[0].id));
  assert.equal(game.tags.hasRunTag('event-completed:hungry-mold'), true);
});

test('a Studio export updates source YAML and compiles a new, ranked scene without overwriting stale edits', async () => {
  const base = {scenes:dialogueScenes, combatDialogue};
  const updated = structuredClone(base);
  const nextPriority = Math.max(0, ...dialogueScenes.map(scene => scene.priority ?? 0)) + 1;
  const camp = updated.scenes.find(scene => scene.id === 'camp-east-exit');
  camp.priority = nextPriority;
  camp.trigger.when = [{runTag:eventTag}];
  const remarks = updated.combatDialogue['parish-candlewater'].brock;
  const text = typeof remarks[0] === 'string' ? remarks[0] : remarks[0].text;
  remarks[0] = text + ' Keep your footing.';
  const newScene = {...special, id:'apply-dialogue-test-victory', priority:nextPriority};
  updated.scenes.push(newScene);
  const edits = makeDialogueEdits(base, updated);
  const plan = await planDialogueEdits(edits);
  assert.equal(plan.files.size, 4);
  assert.ok([...plan.files.keys()].some(url => url.endsWith('/apply-dialogue-test-victory.yml')));
  const generated = [...plan.files].find(([url]) => url.endsWith('/dialogue-scenes.mjs'))[1];
  const module = await import('data:text/javascript,' + encodeURIComponent(generated));
  assert.equal(module.dialogueScenes.find(scene => scene.id === newScene.id).priority, nextPriority);
  assert.deepEqual(module.dialogueScenes.find(scene => scene.id === camp.id).trigger.when, [{runTag:eventTag}]);
  assert.equal(module.combatDialogue['parish-candlewater'].brock[0], remarks[0]);
  assert.deepEqual(makeDialogueEdits(updated, applyDialogueEdits(updated, edits)).scenes, []);
  const stale = structuredClone(base);
  stale.scenes.find(scene => scene.id === camp.id).priority = nextPriority + 1;
  assert.throws(() => applyDialogueEdits(stale, edits), /changed since this draft was exported/);
});

test('an old campsite pair export updates its standalone YAML and keeps the once-per-run condition', async () => {
  const scene = dialogueScenes.find(entry => entry.id === 'camp-east-exit');
  const before = {
    id:scene.id, trigger:{on:'camp'}, campPair:true, skippable:true, cast:scene.cast,
    beats:structuredClone(scene.beats.slice(1)),
  };
  const after = structuredClone(before);
  after.beats[0].segments[0].text = 'Legacy export edit.';
  const plan = await planDialogueEdits({version:1,scenes:[{before,after}],combat:[]});
  const migrated = plan.catalogue.scenes.find(entry => entry.id === scene.id);
  assert.deepEqual(migrated.trigger,scene.trigger);
  assert.equal(migrated.priority,scene.priority);
  assert.equal(migrated.beats[1].segments[0].text,'Legacy export edit.');
  assert.ok([...plan.files.keys()].some(url => url.endsWith('/content/dialogue/camp-east-exit.yml')));
});
