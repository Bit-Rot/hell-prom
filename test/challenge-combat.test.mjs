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
import { lobby, step, report, actions, resolveCombat, resumeSave } from '../challenge/run.mjs';
import {
  battleView,
  beginFight,
  combatGame,
  endFight,
  offers,
  placeAndCast,
  smithable,
} from '../challenge/combat.mjs';
import { combatants, mark } from '../challenge/combatants.mjs';
import { tiltAxis } from '../challenge/card-layer.mjs';
import { prints } from '../challenge/illustrations.mjs';
import { ExperimentSession, replayExperiment } from '../tools/playtest-experiments.mjs';

import { allHearts, catalogue } from './challenge-fixture.mjs';
const party = ['Stasi', 'Ryan', 'Talia'];
const act = (r, type, value) => step(r, { type, value });
const start = (names = party) =>
  act({ ...lobby({ unlocks: catalogue, party: names }), hearts: allHearts }, 'start');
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

test('each act keeps the original boss and Blinkfang move cycles with independent combat resources', () => {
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
        if (kind === 'boss') assert.deepEqual(g.battle.enemies, ref.battle.enemies);
        else assert.equal(g.battle.enemies[0].maxHp, 35);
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
    'place:14:6:0',
    'play:6',
    'end-turn',
    'reroll:18',
    'place:19:1:0',
    'play:1',
    'place:20:2:0',
    'play:2',
    'place:17:8:0',
    'end-turn',
    'place:21:8:0',
    'play:8',
    'place:22:4:0',
    'play:4',
    'place:23:7:0',
    'play:7',
    'end-turn',
    'place:24:9:0',
    'play:9',
    'place:25:3:0',
    'play:3',
    'place:26:8:0',
    'play:8',
  ];
  let hp = 48;
  for (const move of trace) {
    const resumed = combat(roundTrip(s.run), move);
    const state = send('combat', move);
    assert.deepEqual(resumed, s.run);
    if (move === 'end-turn' && state.pending.battle.turn === 2) hp -= 6;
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

test('card hover retains motion on exit and springs back at different frame rates', () => {
  for (const hz of [30, 60, 144]) {
    const axis = { value: 0, speed: 0 };
    for (let i = 0; i < hz; i++) tiltAxis(axis, 0.5, 1 / hz);
    assert.equal(axis.value, 0.5);
    assert.ok(tiltAxis(axis, 0, 1 / hz));
    assert.ok(axis.value > 0 && axis.value < 0.5);
    let low = 0;
    for (let i = 1; i < hz; i++) {
      tiltAxis(axis, 0, 1 / hz);
      low = Math.min(low, axis.value);
    }
    assert.ok(low < -0.02 && low > -0.06);
    assert.deepEqual(axis, { value: 0, speed: 0 });
  }
});

const drop = (r, move) => resolveCombat(r, (game) => placeAndCast(game, move));

test('only the card receiving a die casts, and only after the last required socket', () => {
  const r = act(start(), 'enter', 'e');
  const b = r.pending.combat.battle;
  const first = b.hand.find((c) => c.id === 1);
  Object.assign(first, { key: 'rapid', sockets: [[], []], progress: [0, 0] });
  Object.assign(b.hand[0], { key: 'ratchet-guard', sockets: [], progress: [] });
  const partial = drop(r, 'place:10:1:0');
  assert.deepEqual(partial, combat(r, 'place:10:1:0'));
  const done = drop(roundTrip(partial), 'place:11:1:1');
  assert.deepEqual(done, combat(combat(partial, 'place:11:1:1'), 'play:1'));
  assert.equal(battleView(done).hand[0].ready, true);
});

test('auto-cast respects Countdown, Stun, lethal die damage and failed Blind placements', () => {
  const r = act(start(), 'enter', 'e');
  const b = r.pending.combat.battle;
  const card = b.hand.find((c) => c.id === 1);
  card.key = 'wind-up';
  card.statuses.push('stunned');
  const unlocked = drop(r, 'place:12:1:-1');
  assert.deepEqual(unlocked, combat(r, 'place:12:1:-1'));
  const partial = drop(unlocked, 'place:10:1:0');
  assert.deepEqual(partial, combat(unlocked, 'place:10:1:0'));
  assert.deepEqual(drop(partial, 'place:11:1:0'), combat(combat(partial, 'place:11:1:0'), 'play:1'));
  card.statuses = [];
  card.key = 'bash';
  b.dice[0].statuses.push('blind');
  b.draw.at(-1).key = 'ratchet-guard';
  const failed = drop(r, 'place:10:1:0');
  assert.deepEqual(failed, combat(r, 'place:10:1:0'));
  assert.ok(battleView(failed).hand.some((c) => c?.key === 'ratchet-guard' && c.ready));
  r.hp = 1;
  b.dice[1].statuses.push('dieBurn');
  assert.equal(drop(r, 'place:11:1:0').status, 'hp');
});

const duel = (n) =>
  act(act(lobby({ seed: 'duel-' + n, party: ['Stasi', 'Mirlande', 'Hunter'] }), 'start'), 'enter', 'e');

test('default combat rooms deal each formation once, independent of route and save', () => {
  const expected = [
    'amber-darter/slate-hewn',
    'blinkfang',
    'hearth-sentinel/coal-cantor',
    'rime-lantern',
    'rivet-ram',
  ];
  const r = start();
  const rooms = r.rooms.filter((room) => room.kind === 'combat');
  const deal = (state, room) => {
    const run = structuredClone(state);
    run.current = room.id;
    beginFight(run, 'combat');
    return run.pending.combat.battle.enemies.map((e) => e.key).join('/');
  };
  for (const act of [0, 1, 2]) {
    r.act = act;
    const forward = rooms.map((room) => deal(r, room));
    const resumed = roundTrip(r);
    assert.deepEqual(
      [...rooms]
        .reverse()
        .map((room) => deal(resumed, room))
        .reverse(),
      forward,
    );
    assert.deepEqual(forward.sort(), expected);
  }
});

test('the Ram pauses to guard, while the Lantern spoils a roll before a stronger hit', () => {
  const ram = duel(9);
  const guard = combat(ram, 'end-turn');
  assert.equal(guard.hp, 35);
  assert.equal(battleView(guard).enemies[0].intent.block, 4);
  const slam = combat(guard, 'end-turn');
  assert.equal(slam.hp, 35);
  assert.equal(battleView(slam).enemies[0].block, 4);
  assert.equal(battleView(slam).enemies[0].intent.damage, 13);
  const lantern = duel(4);
  assert.equal(battleView(lantern).enemies[0].intent.damage, 9);
  const frozen = combat(lantern, 'end-turn');
  assert.equal(frozen.hp, 39);
  assert.equal(battleView(frozen).enemies[0].intent.damage, 12);
  const dice = frozen.pending.combat.battle.dice;
  assert.deepEqual(
    dice.filter((d) => d.statuses.includes('frozen')).map((d) => d.value),
    [1],
  );
  const thawed = combat(frozen, 'end-turn');
  assert.equal(thawed.hp, 27);
  assert.equal(battleView(thawed).enemies[0].intent.status.id, 'frozen');
});

test('the starter hand can block the Lantern with two dice and still strike before Freeze', () => {
  let run = duel(4);
  // Spend the 6 and 3 on Defend, keeping the 5 for Strike.
  for (const [die, card] of [[10, 4], [12, 6], [11, 2]]) {
    run = combat(run, `place:${die}:${card}:0`);
    run = combat(run, 'play:' + card);
  }
  const before = battleView(run);
  assert.equal(before.block, 9);
  assert.equal(before.enemies[0].hp, 16);
  assert.equal(before.loose.length, 0);
  const next = roundTrip(combat(run, 'end-turn'));
  assert.equal(next.hp, 48);
  const after = battleView(next);
  assert.equal(after.block, 0);
  assert.equal(after.enemies[0].intent.damage, 12);
  assert.equal(after.loose.filter((die) => die.statuses.includes('frozen')).length, 1);
});

test('paired damage, escalating hits and interruptible party strength match the telegraphs', () => {
  const darters = combat(duel(3), 'end-turn');
  assert.equal(darters.hp, 34);
  assert.deepEqual(
    battleView(darters).enemies.map((e) => [e.intent.damage, e.intent.hits ?? 1]),
    [
      [3, 2],
      [11, 1],
    ],
  );
  const choir = duel(66);
  const buffed = combat(choir, 'end-turn');
  assert.equal(buffed.hp, 40);
  assert.deepEqual(
    battleView(buffed).enemies.map((e) => [e.strength, e.intent.damage]),
    [
      [2, 6],
      [2, 3],
    ],
  );
  choir.pending.combat.battle.enemies[1].hp = 5;
  const hit = combat(combat(combat(choir, 'place:12:2:0'), 'target:1'), 'play:2');
  const remaining = battleView(combat(roundTrip(hit), 'end-turn')).enemies;
  assert.deepEqual(
    remaining.map((e) => [e.id, e.hp, e.strength, e.intent.damage]),
    [[0, 16, 0, 4]],
  );
});

test('a surviving second enemy keeps its own intent and target ID across reload', () => {
  const r = duel(3);
  const [first, last] = r.pending.combat.battle.enemies;
  first.hp = 5;
  last.hp = 3;
  const killed = combat(combat(r, 'place:12:2:0'), 'play:2');
  const saved = roundTrip(killed);
  assert.deepEqual(
    battleView(saved).enemies.map((e) => [e.id, e.hp, e.intent.damage]),
    [[1, 3, 8]],
  );
  assert.throws(() => combat(saved, 'target:0'));
  const final = combat(combat(saved, 'place:10:1:0'), 'play:1');
  assert.equal(final.pending.type, 'reward');
  assert.equal(final.pending.cards.length, 3);
});

test('area attacks count both health bars and can finish a pair together', () => {
  const r = duel(3);
  const b = r.pending.combat.battle;
  b.hand[0].key = 'wide-arc';
  b.dice[0].value = 4;
  const sweep = (state) => combat(combat(state, 'place:10:2:0'), 'play:2');
  const hit = battleView(sweep(r));
  assert.deepEqual(
    hit.enemies.map((e) => e.hp),
    [4, 9],
  );
  assert.match(hit.line, /8 damage/);
  for (const enemy of b.enemies) enemy.hp = 4;
  assert.equal(sweep(r).pending.type, 'reward');
});

test('End Fight charges current HP once, ignores Block and grants the normal reward', () => {
  const r = duel(3);
  r.hp = 7;
  r.pending.combat.battle.block = 20;
  const won = resolveCombat(r, endFight);
  assert.equal(r.hp, 7);
  assert.equal(won.hp, 1);
  assert.equal(won.pending.type, 'reward');
  assert.deepEqual(won.pending.cards, offers(r, 'reward'));
  assert.equal(roundTrip(won).hp, 1);
  assert.equal(act(won, 'skip').hp, 1);
});

test('End Fight can finish a boss, but a lethal cost ends the run without rewards', () => {
  const r = duel(4);
  beginFight(r, 'boss');
  const won = resolveCombat(r, endFight);
  assert.equal(won.act, 1);
  assert.equal(won.bossEssence, r.bossEssence + 1);
  assert.equal(won.hp, r.hp - 6);
  for (const hp of [6, 2]) {
    const lost = resolveCombat({ ...r, hp }, endFight);
    assert.equal(lost.hp, 0);
    assert.equal(lost.status, 'hp');
    assert.equal(lost.pending, null);
    assert.equal(lost.bossEssence, r.bossEssence);
    assert.equal(lost.act, 0);
  }
});
