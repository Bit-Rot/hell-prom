import assert from 'node:assert/strict';
import test from 'node:test';
import { combatSnapshot } from '../game.mjs';
import { playableCharacters } from '../roster.mjs';
import { applyStarterChoices, bonds } from '../challenge/bonds.mjs';
import { beginFight, buildDeck, combatGame } from '../challenge/combat.mjs';
import { classmates, sourceId } from '../challenge/unlocks.mjs';

test('each alternate is an existing personal card, opt-in from five hearts', () => {
  assert.deepEqual(Object.keys(bonds).sort(), [...classmates].sort());
  assert.equal(new Set(classmates.map((name) => bonds[name].starter)).size, 10);
  assert.equal(new Set(classmates.map((name) => bonds[name].relic)).size, 10);
  for (const name of classmates) {
    const source = playableCharacters[sourceId(name)];
    const copy = classmates.find((other) => other !== name && sourceId(other) === sourceId(name));
    const base = ['strike', 'defend', source.starter, source.starter];
    const choose = (hearts, alternate) =>
      applyStarterChoices(
        { hearts: { [name]: hearts }, alternate: { [name]: alternate } },
        [copy, name],
        base,
      );
    assert.ok(source.base.includes(bonds[name].starter));
    assert.deepEqual(choose(4, true), base);
    assert.deepEqual(choose(10, false), base);
    assert.deepEqual(choose(5, true), ['strike', 'defend', source.starter, bonds[name].starter]);
    assert.equal(base.at(-1), source.starter);
  }
});

test('the deck builder keeps alternates attached to their owners after sorting copies', () => {
  const r = {
    party: ['Holleigh', 'Ryan', 'Stasi'],
    unlocks: ['join-Holleigh', 'join-Ryan'],
    hearts: { Holleigh: 5, Stasi: 10, Ryan: 5 },
    alternate: { Holleigh: true, Ryan: true },
  };
  buildDeck(r);
  assert.deepEqual(
    r.deck.map((c) => c.key),
    ['strike', 'strike', 'strike', 'defend', 'defend', 'defend', 'set-stance', 'hilt-check', 'warm-up'],
  );
});

function fight(party, hearts, kind = 'combat') {
  const r = {
    party,
    hearts,
    unlocks: [],
    act: 0,
    current: 1,
    rooms: [{ id: 1, kind }],
    hp: 48,
    settings: { hp: 48, seed: 'relic' },
  };
  buildDeck(r);
  beginFight(r, kind);
  return r;
}

function restored(r) {
  const game = combatGame(JSON.parse(JSON.stringify(r)));
  assert.deepEqual(combatSnapshot(game), r.pending.combat);
  return game;
}

test('a relic needs ten hearts and its owner in the party, even for shared pools', () => {
  const party = ['Stasi', 'Mirlande', 'Hunter'];
  const hearts = Object.fromEntries(classmates.map((name) => [name, party.includes(name) ? 9 : 10]));
  assert.deepEqual(fight(party, hearts).pending.combat, fight(party, {}).pending.combat);
});

test('all ten relics apply to new fights exactly once and survive reloads', () => {
  for (const kind of ['combat', 'boss']) {
    const open = (...party) => {
      const hearts = Object.fromEntries(party.map((name) => [name, 10]));
      return restored(fight(party, hearts, kind)).battle;
    };
    const first = open('Stasi', 'Mirlande', 'Hunter');
    assert.equal(first.tempStrength, 1);
    assert.equal(first.dice[0].value, 6);
    assert.equal(first.rerolls, 2);
    const second = open('Ryan', 'Talia', 'Shaun');
    assert.equal(second.block, 2);
    assert.equal(second.dice.length, 4);
    assert.equal(second.dice.at(-1).value, 2);
    assert.equal(new Set(second.dice.map((d) => d.id)).size, 4);
    assert.equal(second.thorns, 1);
    const third = open('Holleigh', 'Wendy', 'Caleb');
    // The Bell Ringer's Artifact absorbs the first debuff, in party order.
    assert.equal(third.enemies.length, kind === 'boss' ? 1 : 2);
    assert.equal(third.enemies[0].vulnerable, kind === 'boss' ? 0 : 1);
    if (kind === 'boss') assert.equal(third.enemies[0].effects.artifact, 0);
    assert.equal(third.enemies[0].weak, 1);
    assert.equal(third.tempDexterity, 1);
    for (const foe of third.enemies.slice(1)) assert.equal(foe.vulnerable + foe.weak, 0);
    assert.equal(open('Nidal', 'Hunter', 'Talia').rerollFloor, 4);
  }
});

test('reloading after a reroll does not renew a spent opening bonus', () => {
  const r = fight(['Hunter', 'Nidal', 'Ryan'], { Hunter: 10, Nidal: 10, Ryan: 10 });
  const game = restored(r);
  assert.ok(game.reroll(game.battle.dice[0].id));
  assert.ok(game.battle.dice.at(-1).value >= 4);
  r.pending.combat = combatSnapshot(game);
  const resumed = restored(r);
  assert.equal(resumed.battle.rerollFloor, 0);
  assert.equal(resumed.battle.rerolls, 1);
  assert.ok(resumed.endTurn());
  assert.equal(resumed.battle.block, 0);
  assert.equal(resumed.battle.rerolls, 1);
});
