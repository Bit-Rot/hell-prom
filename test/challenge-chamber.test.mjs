import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, initial } from '../challenge/chamber/session.mjs';
import { encode, decode, snapshot, saveSession, readSession } from '../challenge/chamber/storage.mjs';
import { scenarios, fresh, launch, presets } from '../challenge/chamber/scenarios.mjs';
import { edit } from '../challenge/chamber/edit.mjs';
import { actions, lobby, step } from '../challenge/run.mjs';
import { roomFeatures } from '../challenge/encounters.mjs';
import { eventNames } from '../challenge/floor.mjs';
import { formations } from '../challenge/formations.mjs';
import { owned } from '../challenge/dice.mjs';

test('every launcher entry uses a playable, serializable game state', () => {
  const ids = scenarios.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const key of [...Object.keys(roomFeatures), ...Object.keys(eventNames), 'shop', 'gate'])
    assert.ok(ids.includes(key));
  assert.equal(scenarios.filter((s) => s.group === 'Battles').length, formations.length + 1);
  for (const preset of Object.keys(presets)) {
    const base = fresh(preset);
    const before = structuredClone(base);
    for (const { id, group } of scenarios) {
      const run = launch(base, id);
      assert.ok(actions(run).length, preset + ' ' + id);
      if (group === 'Mysteries') assert.equal(run.pending.source, id);
      if (group === 'Battles') assert.equal('fight-' + run.pending.foes.join('+'), id);
      const json = encode(snapshot(run));
      assert.equal(encode(decode(json)), json);
    }
    assert.deepEqual(base, before);
  }
});
test('copy, edits, replay and undo never mutate the real save', () => {
  const original = step(lobby({ party: ['Stasi', 'Mirlande', 'Hunter'] }), { type: 'start' });
  const before = structuredClone(original);
  const s = new Session(initial(original, true));
  assert.notEqual(s.value.run.rooms, original.rooms);
  s.modify('stat:hp', 4);
  s.launch('gym');
  const start = structuredClone(s.value);
  s.modify('stat:hp', 1);
  s.retry();
  assert.deepEqual(s.value, start);
  s.undo();
  assert.equal(s.value.run.hp, 1);
  s.retry('other');
  assert.equal(s.value.run.settings.seed, 'other');
  assert.equal(s.value.run.hp, 4);
  s.undo();
  s.retry();
  assert.deepEqual(s.value, start);
  assert.deepEqual(original, before);
});
test('real room actions rearm only inside the test room', () => {
  for (const mode of ['room', 'copy']) {
    const s = new Session(snapshot(fresh(), mode));
    const perform = (type, value) => {
      const old = s.value.run,
        action = { type, value };
      s.commit(old, step(old, action), action);
    };
    perform('silverPile');
    assert.equal(!!s.value.run.rooms[0].silverPile, mode === 'room');
    perform('rest');
    perform('restore', 'hp');
    assert.equal(!!s.value.run.rooms[0].rest, mode === 'room');
    s.retry();
    assert.equal(s.value.run.pending.type, 'rest');
  }
});
test('change a check in place, keep the random stream stable and reset to natural faces', () => {
  let r = launch(fresh(), 'gym');
  const rolls = r.rolls;
  r = edit(r, 'addDie', 'Hammer');
  r = edit(r, 'die:utility-0:tier', 3);
  r = edit(r, 'die:utility-0:force', 0);
  assert.equal(r.pending.dice.find((d) => d.id === 'utility-0').value, 'Hammer/Fire');
  r = edit(r, 'die:character-Hunter:face:5', 'Hammer');
  r = edit(r, 'die:character-Hunter:force', 5);
  assert.equal(r.pending.dice.find((d) => d.id === 'character-Hunter').value, 'Hammer');
  r = edit(r, 'die:utility-0:remove');
  assert.ok(!Object.values(r.pending.slots).includes('utility-0'));
  assert.equal(r.rolls, rolls);
  r = edit(r, 'random');
  assert.ok(owned(r).every((d) => d.fixedFace == null));
  r = edit(r, 'die:character-Hunter:reset');
  assert.deepEqual(owned(r), owned(fresh()));
});
test('Sanity edits affect the real roll and boss transition', () => {
  let r = launch(fresh(), 'gate');
  r = edit(r, 'target', 5);
  r = edit(r, 'die:sanity-0:affliction', 'pride');
  r = edit(r, 'die:sanity-1:face:0', 5);
  r = edit(r, 'die:sanity-1:force', 0);
  r = step(r, { type: 'roll' });
  assert.deepEqual(
    r.pending.dice.map((d) => d.value),
    [5],
  );
  r = step(r, { type: 'accept', value: 0 });
  assert.equal(r.pending.kind, 'boss');
});
test('combat edits preserve the live encounter and do not rewrite the run deck', () => {
  const s = new Session(snapshot(fresh()));
  s.launch('fight-blinkfang');
  const start = structuredClone(s.value);
  s.modify('battle:enemy:0:next', 2);
  s.modify('battle:player:block', 9);
  s.modify('battle:hand:0', 'defend');
  s.modify('battle:pip:0', 6);
  const r = decode(encode(s.value)).run,
    b = r.pending.combat.battle;
  assert.equal(b.enemies[0].next, 2);
  assert.equal(b.block, 9);
  assert.equal(b.hand[0].key, 'defend');
  assert.equal(b.dice[0].value, 6);
  assert.deepEqual(r.deck, start.run.deck);
  s.retry();
  assert.deepEqual(s.value, start);
});
test('reject incompatible imports before changing the active state', () => {
  const s = new Session(snapshot(fresh()));
  const original = encode(s.value);
  for (const change of [{ version: -1 }, { party: ['unknown'] }, { rooms: [] }, { deck: [{ key: 'bad' }] }]) {
    const bad = JSON.parse(original);
    Object.assign(bad.run, change);
    assert.throws(() => s.load(decode(JSON.stringify(bad))));
  }
  assert.equal(encode(s.value), original);
  assert.equal(s.history.length, 0);
});

test('refresh restores the active check and replay recipe without sharing undo history', () => {
  const s = new Session(snapshot(fresh()));
  s.launch('gym');
  const start = encode(s.value);
  s.modify('stat:hp', 11);
  const stored = saveSession(s.value.run, s);
  const { value, checkpoint } = readSession(stored);
  const restored = new Session(value, checkpoint);
  assert.equal(restored.history.length, 0);
  assert.equal(restored.value.run.hp, 11);
  restored.retry();
  assert.equal(encode(restored.value), start);
  restored.retry('seed-two');
  assert.equal(restored.value.run.settings.seed, 'seed-two');
  assert.equal(restored.value.run.pending.source, 'gym');
  const invalid = JSON.parse(stored);
  invalid.checkpoint.value.run.party = [];
  assert.throws(() => readSession(JSON.stringify(invalid)));
});
