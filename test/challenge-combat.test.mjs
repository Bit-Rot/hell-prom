import assert from 'node:assert/strict';
import test from 'node:test';
import { cards } from '../content.mjs';
import {
  Game,
  seededRandom,
  standaloneCombat,
  slotRules,
  accepts,
  countdownCost,
  combatSnapshot,
  enemyIntent,
} from '../game.mjs';
import { playableCharacters, pairUnlocks, buildRunContent, playableIds, unlockCardIds } from '../roster.mjs';
import { lobby, step, report, actions, resumeSave } from '../challenge/run.mjs';
import { beginFight, combatGame, offers, smithable } from '../challenge/combat.mjs';
import { combatants, mark } from '../challenge/combatants.mjs';
import { needsEnemy } from '../challenge/card-ui.mjs';
import { prints } from '../challenge/illustrations.mjs';
import { ExperimentSession, replayExperiment } from '../tools/playtest-experiments.mjs';

import { catalogue } from './challenge-fixture.mjs';
const party = ['Stasi', 'Ryan', 'Talia'];
const act = (r, type, value) => step(r, { type, value });
const start = (names = party) => act(lobby({ unlocks: catalogue, party: names }), 'start');
const combat = (r, value) => act(r, 'combat', value);
const roundTrip = (r) => resumeSave(JSON.parse(JSON.stringify(r)));
const all = buildRunContent(playableIds, unlockCardIds);
const keys = new Set([...all.starters, ...Object.values(all.pool).flat()]);

test('ten trios use only shared starters, their own specials and eligible solo/pair cards', () => {
  let count = 0;
  const seen = new Set();
  for (const [i, a] of playableIds.entries())
    for (const [j, b] of playableIds.entries())
      for (const [k, c] of playableIds.entries()) {
        if (i >= j || j >= k) continue;
        count++;
        const ids = [a, b, c],
          team = ids.map((id) => playableCharacters[id]);
        const r = start(team.map((t) => t.name));
        assert.deepEqual(
          r.deck.map((c) => c.key),
          ['strike', 'strike', 'strike', 'defend', 'defend', 'defend', ...team.map((t) => t.starter)],
        );
        const pool = new Set([
          ...team.flatMap((t) => [...t.base, ...t.unlocks]),
          ...pairUnlocks.filter((p) => p.ids.every((id) => ids.includes(id))).flatMap((p) => p.cards),
        ]);
        for (const key of r.deck.map((c) => c.key)) seen.add(key);
        for (let n = 0; n < 1000; n++) {
          const list = offers(r, 'test-' + n, 4);
          assert.equal(new Set(list).size, 4);
          for (const key of list) {
            assert.ok(pool.has(key), key);
            seen.add(key);
          }
        }
        assert.deepEqual(offers(r, 'reward'), offers(roundTrip(r), 'reward'));
      }
  assert.equal(count, 10);
  assert.equal(keys.size, 93);
  assert.deepEqual(seen, keys);
  assert.equal(Object.keys(cards).length - keys.size, 34);
  assert.deepEqual(new Set(Object.keys(prints)), keys);
  assert.equal(new Set(Object.values(prints).map((v) => JSON.stringify(v))).size, 93);
  for (const name of ['Holleigh', 'Shaun', 'Wendy', 'Caleb', 'Nidal'])
    assert.throws(() => act(lobby(), 'select', name));
});

test('each roster card in both forms takes its own legal sockets and resolves through the shared engine', () => {
  // Fixed rule inputs, without using gameplay or planner decisions.
  for (const key of keys)
    for (const up of [false, true]) {
      const card = { id: 1, key, up };
      const deck = [card, ...[2, 3, 4].map((id) => ({ key: 'defend', id, up: false }))];
      const g = standaloneCombat({
        deck,
        party: playableIds,
        seed: key,
        hp: 40,
        maxHp: 48,
        enemies: ['bell-ringer'],
      });
      const index = g.battle.hand.findIndex((c) => c.id === 1);
      g.battle.enemies[0].hp = 200;
      for (const [socket, rule] of slotRules(card).entries()) {
        const face = [6, 5, 4, 3, 2, 1].find((n) => accepts(rule, n));
        for (let n = 0; n < Math.max(1, Math.ceil(countdownCost(rule) / face)); n++)
          assert.ok(g.placeDie(g.addDie(face).id, index, socket), key + ' ' + rule);
      }
      assert.ok(g.play(index), key + ' ' + up);
      assert.equal(g.battle.casts, 1, key);
      assert.equal(g.phase, 'battle');
      assert.equal(g.map, undefined);
      assert.equal(g.xp, undefined);
    }
});

test('each act uses the unmodified enemy, exact HP and move sequence with independent combat resources', () => {
  for (const act of [0, 1, 2])
    for (const kind of ['boss', 'combat']) {
      const r = start();
      r.act = act;
      r.luck = 0;
      r.hp = 32;
      beginFight(r, kind);
      const g = combatGame(r),
        foe = kind === 'boss' ? 'bell-ringer' : 'blinkfang';
      const ref = new Game(seededRandom('test'));
      const seed = ['first-bell', 'combat', act, 0].join('/');
      ref.rng = seededRandom(seed);
      ref.enemyRng = seededRandom(seed + ':enemy-moves');
      ref.hp = 32;
      ref.beginCombat({ enemies: [foe], tier: kind }, foe);
      for (let n = 0; n < 3; n++) {
        assert.equal(g.battle.hand.length, 4);
        assert.equal(g.battle.dice.length, 3);
        assert.equal(g.battle.rerolls, 1);
        assert.deepEqual(g.battle.enemies, ref.battle.enemies);
        assert.deepEqual(
          enemyIntent(g.battle.enemies[0], g.battle),
          enemyIntent(ref.battle.enemies[0], ref.battle),
        );
        g.endTurn();
        ref.endTurn();
        assert.equal(g.hp, ref.hp);
      }
      if (kind === 'combat') assert.equal(g.hp, 26);
      else assert.ok(g.hp < 32);
      const next = combat(r, 'reroll:10');
      assert.deepEqual(next.sanity, r.sanity);
      assert.equal(next.luck, 0);
      assert.equal(next.rolls, 0);
    }
});

test('Blinkfang cycles through Attack, Block and stacking Strength across saves without Blind', () => {
  let r = act(start(), 'enter', 'e');
  const turn = (expected, hp, block, strength) => {
    const b = report(r).pending.battle;
    const e = b.enemies[0];
    assert.equal(e.key, 'blinkfang');
    assert.deepEqual([e.block, e.strength, r.hp], [block, strength, hp]);
    for (const key of ['damage', 'block', 'strength', 'status', 'statuses'])
      assert.equal(e.intent[key], expected[key], key);
    assert.ok(b.loose.every((d) => d.face != null && !d.statuses.includes('blind')));
    r = combat(roundTrip(r), 'end-turn');
  };
  turn({ damage: 6 }, 48, 0, 0);
  turn({ block: 6 }, 42, 0, 0);
  turn({ strength: 4 }, 42, 6, 0);
  turn({ damage: 10 }, 42, 0, 4);
  turn({ block: 6 }, 32, 0, 4);
  turn({ strength: 4 }, 32, 6, 4);
  turn({ damage: 14 }, 32, 0, 8);
  assert.equal(r.hp, 18);
});

test('buff and debuff intents share directional glyphs while retaining effect names and counts', () => {
  const r = act(start(), 'enter', 'e');
  const glyph = (html) => html.match(/<svg.*?<\/svg>/)[0];
  const intent = (label) => {
    const html = combatants(r, report(r).pending.battle);
    return glyph(html.split(`aria-label="${label}"`)[1]);
  };
  r.pending.combat.battle.enemies[0].next = 2;
  assert.equal(intent('Strength 4'), glyph(mark('buff')));
  assert.notEqual(intent('Strength 4'), glyph(mark('strength')));
  beginFight(r, 'boss');
  r.pending.combat.battle.enemies[0].next = 2;
  assert.equal(intent('Stunned 3'), glyph(mark('debuff')));
  assert.notEqual(glyph(mark('buff')), glyph(mark('debuff')));
});

test('old Blinkfang saves reveal loose and committed dice without rerolling them', () => {
  const r = combat(act(start(), 'enter', 'e'), 'place:11:1:0');
  const battle = r.pending.combat.battle;
  battle.enemies[0].history.push('DISTRACT');
  const before = structuredClone(r);
  battle.dice[0].statuses.push('blind');
  battle.hand.find((c) => c?.id === 1).sockets[0][0].statuses.push('blind');
  assert.deepEqual(roundTrip(r), before);
});

test('direct trace replays attack, reroll, Countdown, skip and exact saves after each action', () => {
  const s = new ExperimentSession(
    'challenge',
    { unlocks: [...catalogue, 'capacity-2'], seed: 'first-bell', party },
    'fixture',
  );
  const send = (type, value) => {
    const next = s.act({ type, value }, s.serial);
    assert.ok(!next.error, value);
    return next;
  };
  send('buy', 'Fire');
  send('buy', 'Heal');
  send('start');
  send('enter', 'e');
  const trace = [
    'place:11:1:0',
    'play:1',
    'place:12:3:0',
    'play:3',
    'place:10:9:0',
    'play:9',
    'end-turn',
    'place:15:2:0',
    'play:2',
    'reroll:13',
    'place:16:8:0',
    'play:8',
  ];
  let hp = 48;
  for (const move of trace) {
    const resumed = combat(roundTrip(s.run), move);
    const state = send('combat', move);
    assert.deepEqual(resumed, s.run);
    if (move === 'end-turn') hp -= 6;
    assert.equal(state.hp, hp);
    assert.ok(!JSON.stringify(state).includes('"rng"'));
    if (move === 'end-turn') {
      assert.ok(state.pending.battle.loose.every((d) => d.face != null));
      assert.deepEqual(
        state.pending.battle.draw.map((c) => c.id),
        state.pending.battle.draw.map((c) => c.id).sort((a, b) => a - b),
      );
    }
    if (move === 'place:15:2:0') assert.notEqual(state.pending.battle.hand[3].slots[0].dice[0].face, null);
  }
  assert.equal(s.run.pending.cards.length, 3);
  assert.equal(s.inspect({ card: 'jab' }).current.key, 'jab');
  const drafted = act(s.run, 'card', 'jab');
  assert.deepEqual(drafted.deck.at(-1), { id: 10, key: 'jab', up: false });
  assert.equal(send('skip').deck.length, 9);
  assert.ok(replayExperiment(JSON.parse(JSON.stringify(s.trace))).ok);
});

test('curse expires after one turn, cannot be played, and the final repeatable attack is protected', () => {
  const r = start(['Hunter', 'Ryan', 'Mirlande']);
  r.current = 1;
  r.deck[0].obstruction = r.deck[1].obstruction = 'curse';
  assert.ok(!smithable(r).some((c) => c.id === 3));
  beginFight(r, 'combat');
  const b = r.pending.combat.battle;
  assert.equal(b.hand[1].obstruction, 'curse');
  assert.throws(() => combat(r, 'place:10:1:0'));
  const next = combat(roundTrip(r), 'end-turn');
  assert.ok(next.pending.combat.battle.discard.some((c) => c.id === 1 && c.obstruction === 'curse'));
  assert.equal(next.deck[0].obstruction, 'curse');
  assert.equal(report(next).pending.battle.hand.length, 4);
});

test('Workbench selections and combat counters survive JSON mid-decision', () => {
  const r = start();
  r.current = 1;
  r.deck[0].key = 'workbench';
  beginFight(r, 'combat');
  const g = combatGame(r);
  g.battle.ratchetCharge.set(1, 3);
  g.battle.ghostCards.add(5);
  r.pending.combat = combatSnapshot(g);
  const picking = combat(combat(r, 'place:10:1:0'), 'play:1');
  const marked = combat(picking, 'discard:6');
  assert.equal(report(roundTrip(marked)).pending.battle.discard.selected[0], 6);
  assert.deepEqual(combat(roundTrip(marked), 'confirm-discard'), combat(marked, 'confirm-discard'));
  assert.equal(combat(roundTrip(picking), 'skip-discard').pending.combat.battle.pending, null);
});

test('v9 preserves completed checks and keeps newly playable classmates in the party', () => {
  const r = start();
  delete r.deck;
  delete r.lastCard;
  r.version = 9;
  r.party = ['Holleigh', 'Ryan', 'Wendy'];
  r.hp = 23;
  r.silver = 90;
  r.metrics.rooms = 4;
  r.settings.damage = 8;
  r.settings.acts[1].bossDamage = 9;
  r.pending = { type: 'result', source: 'campfire', title: 'Kept your nerve', message: 'Safe' };
  const restored = roundTrip(r);
  assert.deepEqual(restored.pending, r.pending);
  const waiting = act(act(restored, 'continue'), 'enter', 'e');
  assert.deepEqual(waiting.party, r.party);
  assert.equal(waiting.pending.type, 'fight');
  const battle = roundTrip(waiting);
  assert.equal(battle.hp, 23);
  assert.equal(battle.silver, 90);
  assert.equal(battle.metrics.rooms, 5);
  assert.deepEqual(battle.visited, [0, 1]);
  assert.equal(battle.pending.combat.battle.turn, 1);
  assert.equal(battle.deck.length, 9);
  assert.ok(!('damage' in battle.settings));
  assert.ok(!('bossDamage' in battle.settings.acts[1]));
  assert.deepEqual(report(roundTrip(battle)), report(battle));
  r.pending = { type: 'fight', kind: 'boss', damage: 55 };
  r.party = party;
  const boss = roundTrip(r);
  assert.equal(boss.hp, 23);
  assert.equal(boss.pending.foe, 'bell-ringer');
  assert.ok(!actions(boss).some((a) => a.type === 'fight'));
});

test('only casts that affect a chosen enemy require an enemy drop', () => {
  for (const key of [
    'defend',
    'bump',
    'flint-wheel',
    'pressure-bell',
    'whirlwind',
    'chisel-burst',
    'pressure-release',
    'wide-arc',
  ])
    assert.equal(needsEnemy(key, 1), false, key);
  for (const key of ['strike', 'shield-bash', 'weight-shift', 'blight'])
    assert.equal(needsEnemy(key, 1), true, key);
  assert.equal(needsEnemy('crescent-moon-blade', 1), false);
  assert.equal(needsEnemy('crescent-moon-blade', 2), true);
});
