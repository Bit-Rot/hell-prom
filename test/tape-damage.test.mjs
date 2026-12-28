import test from 'node:test';
import assert from 'node:assert/strict';
import * as cards from '../isometric/tape-cards.mjs';
import { blank, mend, newFight, resolve, special, starterDice } from '../isometric/riso-dice.mjs';

test('HP protection keeps hit effects, recoil, ache and healing even on a lethal turn', () => {
  const foe = { hp: 30, moves: [{ dmg: 20, dot: 1, jam: true }] };
  const s = newFight(foe, 3, 32, starterDice(), ['deeproots'], 0, () => 0);
  s.ache = 4;
  const faces = [special({ self: 8, thorn: 3 }), mend(2), blank()];
  const hit = resolve(s, faces, { preventHpLoss: true });
  assert.equal(s.hp, 5);
  assert.equal(hit.recoil, 8);
  assert.equal(hit.taken, 19);
  assert.equal(hit.ached, 2);
  assert.equal(hit.aching, 2);
  assert.equal(s.rooted, true);
  assert.equal(s.jam, 0);
  assert.equal(s.foeHP, 27);
  assert.equal(hit.lost, false);
  assert.equal(resolve(s, [blank(), blank(), blank()]).lost, true);
});

test('Card fights respect live HP protection without dropping foe effects', () => {
  const party = ['sofia', 'mirlande', 'hunter'];
  const s = cards.newFight({
    foe: { hp: 30, moves: [{ dmg: 20, dot: 1 }] }, hp: 3, maxHP: 32,
    party, deck: cards.deckFor(cards.starterCards(), party), random: () => 0.5,
  });
  let protectedHP = true;
  s.preventHpLoss = () => protectedHP;
  const hit = cards.endTurn(s);
  assert.equal(hit.lost, false);
  assert.equal(s.hp, 3);
  assert.ok(s.ache > 0);
  protectedHP = false;
  assert.equal(cards.endTurn(s).lost, true);
});
