import assert from 'node:assert/strict';
import test from 'node:test';
import {curses, presetSettings, rules} from '../experiments/config.mjs';
import {applyAction, createExpedition, inspectExpedition, newProfile, shortestRoute} from '../experiments/engine.mjs';
import {layouts, makeSchool} from '../experiments/school.mjs';
import {loadExperiment, settingsFromUrl, shareUrl, storageKeys, storeExperiment, storeSettings} from '../experiments/storage.mjs';
import {ExperimentSession, replayExperiment} from '../tools/playtest-experiments.mjs';

function expedition(settings, preset = 'tiles') {
  return createExpedition(preset, {...presetSettings(preset), ...settings}, newProfile());
}
const state = trial => inspectExpedition(trial.run);
const act = (trial, type, args = {}) => Object.assign(trial, applyAction(trial.run, trial.profile, {type, ...args}));
function enter(trial, door, choice = 0, confirm = true) {
  act(trial, 'enter', {door, confirm});
  if (trial.run.pending.type === 'entrance') act(trial, 'resolve', {choice});
}
const visitFour = trial => {
  enter(trial, 'lobby/e');
  enter(trial, 'lobby/s');
  enter(trial, 'lobby/n');
  enter(trial, 'hall/e');
};

test('authored wings are connected, cardinal and reproducible', () => {
  for (const id of Object.keys(layouts)) {
    const school = makeSchool(id, 'review');
    const queue = ['lobby'];
    const seen = new Set(queue);
    for (const room of queue) {
      for (const {to, shortcut} of Object.values(school[room].exits)) {
        assert.ok(Object.values(school[to].exits).some(other => other.to === room && shortcut === other.shortcut));
        if (!seen.has(to) && !shortcut) { seen.add(to); queue.push(to); }
      }
    }
    assert.equal(seen.size, Object.keys(school).length, id);
    assert.equal(seen.size, 15);
    assert.deepEqual(school, makeSchool(id, 'review'));
  }
});

test('tile and schematic maps share the same connectivity, costs and rewards', () => {
  const tile = expedition({map:'tiles', knowledge:'full'});
  const floor = expedition({map:'floor', knowledge:'full'});
  assert.deepEqual(state(tile).connections, state(floor).connections);
  assert.deepEqual(state(tile).rooms, state(floor).rooms);
  for (const run of [tile, floor]) {
    visitFour(run);
    enter(run, 'hall/s');
    act(run, 'interact', {feature:'cupboard', choice:0});
  }
  assert.deepEqual(state(tile).rooms, state(floor).rooms);
  assert.deepEqual({hp:tile.run.hp, inventory:tile.run.inventory, supplies:tile.run.supplies},
    {hp:floor.run.hp, inventory:floor.run.inventory, supplies:floor.run.supplies});
});

test('free revisits and room route costs preserve the exploration clock', () => {
  const free = expedition({});
  enter(free, 'lobby/e');
  enter(free, 'lobby/s');
  act(free, 'move', {room:'hall'});
  assert.equal(free.run.wing.turn, 2);
  assert.equal(free.run.metrics.movement, 0);
  assert.ok(free.run.metrics.revisits);

  const room = expedition({movement:'room'});
  enter(room, 'lobby/e');
  enter(room, 'lobby/s');
  const school = makeSchool('west', room.run.settings.seed);
  const path = shortestRoute(room.run, school, 'hall');
  assert.equal(path.cost, 2);
  assert.deepEqual(path.steps, ['shop', 'lobby', 'hall']);
  assert.equal(room.run.wing.movement, 3);
  act(room, 'move', {room:'hall'});
  assert.equal(room.run.wing.movement, 1);
  assert.throws(() => act(room, 'move', {room:'shop'}), /refresh movement/);
  assert.equal(room.run.wing.turn, 2);
  act(room, 'rest');
  assert.equal(room.run.wing.turn, 3);
  assert.equal(room.run.wing.movement, 3);
});

test('interior paths avoid furniture, count distance and require standing at a feature', () => {
  const trial = expedition({movement:'interior'});
  assert.equal(state(trial).doors.find(door => door.id === 'lobby/e').route.cost, 2);
  enter(trial, 'lobby/e');
  assert.deepEqual(state(trial).grid.cell, [0, 2]);
  assert.equal(trial.run.wing.movement, 6);
  assert.throws(() => act(trial, 'move', {room:'hall', cell:[3, 3]}), /refresh movement/);
  assert.throws(() => act(trial, 'interact', {feature:'lost', choice:0}), /Move to this feature/);
  const feature = state(trial).rooms.find(room => room.current).features.find(feature => feature.id === 'lost');
  assert.equal(feature.route.cost, 2);
  assert.deepEqual(feature.route.cells[0], [0, 2]);
  act(trial, 'move', {room:'hall', cell:feature.at});
  act(trial, 'interact', {feature:'lost', choice:0});
  assert.equal(trial.run.inventory.brass, 1);
  assert.equal(trial.run.wing.turn, 1);
  assert.equal(trial.run.metrics.movement, 4);
});

test('concealment redacts unseen destinations, scouting persists and repeated reveals are free', () => {
  const trial = expedition({range:'adjacent'});
  const unopened = state(trial);
  assert.deepEqual(unopened.rooms.map(room => room.id), ['lobby']);
  assert.equal(unopened.connections.length, 0);
  assert.ok(unopened.doors.every(door => door.to === null && door.label === 'Unknown room'));
  assert.doesNotMatch(JSON.stringify(unopened), /Nurse|Cafeteria|nurse\/|footprint/);
  act(trial, 'scout', {door:'lobby/n'});
  assert.equal(trial.run.wing.charges, 1);
  assert.equal(trial.run.wing.turn, 0);
  assert.deepEqual(state(trial).rooms.map(room => room.id).sort(), ['hall', 'lobby', 'nurse', 'shop']);
  act(trial, 'scout', {door:'lobby/n'});
  assert.equal(trial.run.wing.charges, 1);
  enter(trial, 'lobby/e');
  assert.equal(state(trial).rooms.find(room => room.id === 'nurse').state, 'scouted');

  const concealed = expedition({knowledge:'concealed'});
  assert.throws(() => act(concealed, 'scout', {door:'lobby/n'}), /unavailable/);
  assert.equal(concealed.run.wing.charges, 0);
});

test('hostile entrances gate single-use features, with item alternatives and exact or shared traits', () => {
  const trial = expedition({equipment:'free', loadout:['fuse', 'lockpick'], knowledge:'scouting'});
  enter(trial, 'lobby/e');
  act(trial, 'enter', {door:'hall/s'});
  assert.equal(state(trial).pending.encounter.damage, 4);
  assert.throws(() => act(trial, 'interact', {feature:'pump', choice:0, item:'fuse'}), /Resolve/);
  act(trial, 'resolve', {choice:0});
  assert.equal(trial.run.hp, 28);
  assert.equal(trial.run.supplies, 2);
  assert.throws(() => act(trial, 'interact', {feature:'pump', choice:0, item:'lockpick'}), /needs/);
  act(trial, 'interact', {feature:'pump', choice:0, item:'fuse'});
  assert.equal(trial.run.inventory.fuse, 0);
  assert.throws(() => act(trial, 'interact', {feature:'pump', choice:0, item:'fuse'}), /cannot/);
  enter(trial, 'hall/e', 0);
  act(trial, 'interact', {feature:'hidden', choice:0, item:'lockpick'});
  assert.equal(trial.run.inventory.lockpick, 0);
  assert.equal(trial.run.supplies, 12);

  for (const [characters, party, allowed] of [
    ['specific', ['felix', 'max'], true], ['specific', ['candice', 'max'], false],
    ['traits', ['candice', 'max'], true], ['traits', ['felix', 'riley'], true],
    ['off', ['felix', 'max'], undefined],
  ]) {
    const science = expedition({party, characters});
    enter(science, 'lobby/e');
    act(science, 'enter', {door:'hall/e', confirm:true});
    assert.equal(state(science).pending.choices.find(option => option.index === 2)?.allowed, allowed);
  }

  const field = expedition({layout:'field', knowledge:'full'});
  enter(field, 'lobby/n');
  enter(field, 'hall/w');
  assert.ok(state(field).connections.some(connection => connection.locked));
  act(field, 'interact', {feature:'drain', choice:0, item:'fuse'});
  assert.ok(state(field).connections.some(connection => connection.to === 'utility' && !connection.locked));

  const single = expedition({contents:'single'});
  enter(single, 'lobby/e');
  assert.equal(single.run.supplies, 1);
  assert.equal(state(single).rooms.find(room => room.current).features.length, 0);
});

test('immediate bell requires confirmation and waits for the last encounter', () => {
  const trial = expedition({turns:4, pressure:'immediate'});
  enter(trial, 'lobby/e');
  enter(trial, 'lobby/s');
  enter(trial, 'lobby/n');
  assert.equal(state(trial).lastTurn, true);
  assert.throws(() => act(trial, 'enter', {door:'hall/e'}), /Confirm/);
  act(trial, 'enter', {door:'hall/e', confirm:true});
  assert.equal(state(trial).pending.type, 'entrance');
  act(trial, 'resolve', {choice:0});
  assert.equal(state(trial).pending.type, 'boss');
  act(trial, 'resolve-boss');
  assert.equal(trial.run.status, 'cleared');
  assert.equal(trial.profile.wings, 1);
});

test('finish-up closes ordinary doors while allowing free interactions and direct boss access', () => {
  const trial = expedition({turns:4, pressure:'finish'});
  visitFour(trial);
  assert.ok(state(trial).doors.every(door => door.closed || door.boss));
  assert.throws(() => act(trial, 'enter', {door:'hall/s'}), /closed/);
  assert.throws(() => act(trial, 'scout', {door:'hall/s'}), /unavailable/);
  assert.throws(() => act(trial, 'interact', {feature:'research', choice:0}), /time/);
  act(trial, 'move', {room:'shop'});
  act(trial, 'interact', {feature:'bench', choice:0});
  assert.equal(trial.run.inventory.scrap, 2);
  assert.equal(trial.run.wing.turn, 4);
  act(trial, 'boss');
  act(trial, 'resolve-boss');
  assert.equal(trial.profile.stash, 10);
});

test('spreading converts one reachable destination, then thirds, then all after three more turns', () => {
  const trial = expedition({turns:4, pressure:'spreading', movement:'room'});
  visitFour(trial);
  assert.equal(trial.run.wing.bosses.length, 1);
  assert.ok(state(trial).doors.find(door => door.boss));
  const total = Object.keys(makeSchool('west', trial.run.settings.seed)).length;
  for (let overtime = 1; overtime <= 3; overtime++) {
    const before = trial.run.wing.bosses.length;
    const unconverted = total - trial.run.wing.visited.length - 1 - before;
    act(trial, 'move', {room:overtime % 2 ? 'hall' : 'library'});
    act(trial, 'rest');
    assert.equal(trial.run.wing.bosses.length - before, overtime === 3 ? unconverted : Math.ceil(unconverted / 3));
  }
  assert.ok(state(trial).doors.every(door => door.boss));
  assert.ok(state(trial).directBoss);
  act(trial, 'boss');
  act(trial, 'resolve-boss');
  assert.equal(trial.run.status, 'cleared');
});

test('three acts preserve gear and bank supplies while resetting discoveries and drafting eligible curses', () => {
  const trial = expedition({turns:4, knowledge:'scouting'}, 'descent');
  act(trial, 'scout', {door:'lobby/e'});
  visitFour(trial);
  act(trial, 'boss');
  act(trial, 'resolve-boss');
  const health = trial.run.hp;
  const draft = trial.run.draft;
  assert.equal(draft.length, 3);
  assert.ok(draft.every(id => curses[id].eligible?.(trial.run.settings) ?? true));
  assert.equal(trial.profile.stash, 10);
  act(trial, 'next-act', {curse:draft[0]});
  assert.equal(trial.run.wing.layout, 'east');
  assert.deepEqual(trial.run.wing.visited, ['lobby']);
  assert.deepEqual(trial.run.wing.scouted, []);
  assert.equal(trial.run.wing.turn, 0);
  assert.ok(trial.run.hp > health);
  assert.equal(state(trial).bossDamage, 10);
  enter(trial, 'lobby/e');
  enter(trial, 'lobby/w');
  enter(trial, 'lobby/s');
  const eastDoor = trial.run.wing.turn >= state(trial).allowance ? null : 'cafe/n';
  if (eastDoor) enter(trial, eastDoor);
  act(trial, 'boss');
  act(trial, 'resolve-boss');
  assert.equal(trial.run.draft.length, 3);
  assert.ok(!trial.run.draft.includes(draft[0]));
  act(trial, 'next-act', {curse:trial.run.draft[0]});
  assert.equal(trial.run.wing.layout, 'field');
  assert.equal(state(trial).bossDamage, 12);
  assert.equal(trial.run.curses.length, 2);
});

test('both curse drafts offer three effective choices in a concealed single-encounter run', () => {
  const trial = expedition({turns:4, knowledge:'concealed', contents:'single'}, 'descent');
  visitFour(trial);
  act(trial, 'boss');
  act(trial, 'resolve-boss');
  assert.deepEqual([...trial.run.draft].sort(), ['exhaustion', 'hunger', 'periods']);
  act(trial, 'next-act', {curse:'periods'});
  enter(trial, 'lobby/e');
  enter(trial, 'lobby/w');
  enter(trial, 'lobby/s');
  act(trial, 'boss');
  act(trial, 'resolve-boss');
  assert.deepEqual([...trial.run.draft].sort(), ['exhaustion', 'hunger', 'thinWalls']);
  act(trial, 'next-act', {curse:'thinWalls'});
  assert.equal(state(trial).bossDamage, 13);
});

test('death consequences, equipment, upgrades and practice replay use only experiment supplies', () => {
  for (const [death, banked] of [['keep', 5], ['lose', 0], ['half', 2]]) {
    const trial = expedition({turns:4, death});
    visitFour(trial);
    trial.run.hp = 1;
    trial.run.supplies = 5;
    act(trial, 'boss');
    act(trial, 'resolve-boss');
    assert.equal(trial.run.status, 'dead');
    assert.equal(trial.profile.stash, rules.initialStash + banked);
    assert.equal(trial.profile.wings, 0);
    assert.equal(state(trial).summary.banked, banked);
  }
  const trial = expedition({equipment:'purchase', loadout:['film', 'aid']});
  assert.equal(trial.profile.stash, 0);
  assert.throws(() => createExpedition('supplies', {loadout:['film', 'aid']}, trial.profile), /stash/);
  act(trial, 'item', {item:'film'});
  assert.equal(trial.run.wing.charges, 4);
  const replay = createExpedition('supplies', trial.run.settings, {stash:0, wings:3},
    {replay:true, startingScoutingBonus: trial.run.startingScoutingBonus});
  assert.equal(replay.run.wing.charges, 2);
  assert.equal(replay.profile.stash, 0);
  assert.equal(createExpedition('tiles', {}, {stash:0, wings:3}).run.wing.charges, 3);
});

test('versioned saves and shared URLs restore the scenario independently of the campaign', () => {
  const data = new Map([['campaign-fixture', 'untouched']]);
  const storage = {getItem:key => data.get(key), setItem:(key, value) => data.set(key, value)};
  const trial = expedition({layout:'east', seed:'artifact + test', equipment:'free', loadout:['film']}, 'floor');
  storeSettings(storage, 'floor', trial.run.settings);
  const base = 'https://example.test/hell-prom/experiments.html';
  const shared = settingsFromUrl(shareUrl(base, 'floor', trial.run.settings));
  assert.deepEqual(shared, {preset:'floor', settings:trial.run.settings});
  assert.equal(settingsFromUrl(shareUrl(base, 'floor', trial.run.settings, 1)).startingScoutingBonus, 1);
  assert.deepEqual(state(createExpedition(shared.preset, shared.settings)), state(trial));
  enter(trial, 'lobby/w');
  const revision = storeExperiment(storage, trial.run, trial.profile, null);
  const loaded = loadExperiment(storage);
  assert.deepEqual(loaded.run, trial.run);
  assert.deepEqual(loaded.profile, trial.profile);
  assert.equal(loaded.revision, revision);
  assert.equal(data.get('campaign-fixture'), 'untouched');
  assert.throws(() => storeExperiment(storage, trial.run, trial.profile, null), /another tab/);
  assert.ok(data.has(storageKeys.settings) && data.has(storageKeys.profile) && data.has(storageKeys.run));
});

test('CLI redacts hidden rooms and replays explicit actions', () => {
  const session = new ExperimentSession('tiles', {seed:'transcript'}, 'test');
  assert.equal(session.inspect({door:'lobby/e'}).room, undefined);
  assert.equal(session.act({type:'enter', door:'lobby/e'}, 1).error, 'stale-action');
  assert.equal(session.act({type:'enter', door:'lobby/e'}, 0).pending.room, 'Hallway');
  assert.equal(session.act({type:'resolve', choice:0}, 1).seq, 2);
  assert.equal(session.act({type:'interact', feature:'lost', choice:0}, 2).inventory[0].id, 'brass');
  assert.ok(replayExperiment(JSON.parse(JSON.stringify(session.trace))).ok);
});
