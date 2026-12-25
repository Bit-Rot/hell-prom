import test from 'node:test';
import assert from 'node:assert/strict';
import { lobby, step, resolveCombat } from '../challenge/run.mjs';
import { beginFight, placeAndCast } from '../challenge/combat.mjs';
import { watchHits } from '../challenge/impact.mjs';

function fight() {
  const state = step(lobby({ seed: 'duel-3', party: ['Stasi', 'Mirlande', 'Hunter'] }), { type: 'start' });
  beginFight(state, 'combat', ['amber-darter', 'slate-hewn']);
  return state;
}

test('watching a card leaves the save and both random streams unchanged', () => {
  const state = fight();
  const cast = (game) => placeAndCast(game, 'place:10:1:0');
  const expected = resolveCombat(state, cast);
  const actual = resolveCombat(state, (game) => {
    const beats = watchHits(game);
    cast(game);
    assert.equal(beats.length, 1);
    assert.deepEqual(beats[0].get(0), { lost: 5, hp: 3, max: 8, block: 0 });
  });
  assert.deepEqual(actual, expected);
});

test('area contacts share a beat and use block, HP caps and remaining life', () => {
  resolveCombat(fight(), (game) => {
    const [a, b] = game.battle.enemies;
    a.block = 5;
    b.effects.capHit = 2;
    const beats = watchHits(game);
    game.hit(4, 2, true);
    assert.deepEqual(
      beats.map((beat) => [...beat.values()].map((t) => t.lost)),
      [
        [0, 2],
        [3, 2],
      ],
    );
    assert.equal(beats[0].get(0).block, 1);
    assert.equal(beats[1].get(0).block, 0);
    game.damageEnemy(a, 99);
    assert.equal(beats[2].get(0).lost, 5);
    assert.equal(beats[2].get(0).hp, 0);
    game.damageEnemy(a, 99);
    assert.equal(beats.length, 3);
  });
});

test('long chains keep all damage in at most five beats', () => {
  resolveCombat(fight(), (game) => {
    const beats = watchHits(game);
    game.hit(1, 7);
    assert.deepEqual(
      beats.map((beat) => beat.get(0).lost),
      [1, 1, 1, 1, 3],
    );
    assert.equal(beats.at(-1).get(0).hp, 1);
  });
});
