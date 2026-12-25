// Functional fixtures, never balance samples.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actions,
  lobby,
  step,
  report,
  resumeSave,
  restart,
  openEncounter,
  threshold,
  featureKeys,
} from '../challenge/run.mjs';
import { classmates, starters, offered } from '../challenge/unlocks.mjs';
import { distances, eventNames } from '../challenge/floor.mjs';
import { checkOptions, pool } from '../challenge/dice.mjs';
import { numeric, inventory, totals, requirements, stats } from '../challenge/variants.mjs';
import {
  gain,
  offerLoot,
  bagSlots,
  balance,
  count,
  provisions,
  trinkets,
  bill,
} from '../challenge/inventory.mjs';
import { combatGame } from '../challenge/combat.mjs';
import { finish } from './challenge-fixture.mjs';
import { ExperimentSession, replayExperiment } from '../tools/playtest-experiments.mjs';

const act = (r, type, value) => step(r, { type, value });
const saved = (r) => resumeSave(JSON.parse(JSON.stringify(r)));
const fresh = (mode, options = {}) => lobby({ mode, party: starters, ...options });
const start = (mode, options) => act(fresh(mode, options), 'start');
const check = (run, source) => {
  const r = structuredClone(run);
  if (featureKeys.includes(source)) {
    r.rooms[r.current][source] = true;
    return act(r, source);
  }
  openEncounter(r, { event: source });
  return r;
};
const options = (r) => checkOptions(r).choices;
function boss(r) {
  r = structuredClone(r);
  openEncounter(r, { kind: 'boss' });
  return finish(r);
}
test('120 trios, all 28 requirements, exact reachability and seeded attribute rerolls', () => {
  const base = start(numeric);
  assert.deepEqual(Object.values(totals(base, classmates)), [20, 20, 20, 20]);
  assert.deepEqual(Object.values(totals(base)), [6, 6, 6, 6]);
  assert.equal(threshold(base), 12);
  for (const k of stats)
    assert.equal(
      Object.values(requirements)
        .flat()
        .filter(([a]) => a === k).length,
      7,
    );
  for (const name of classmates)
    assert.equal(
      Object.values(totals(base, [name])).reduce((a, b) => a + b),
      8,
    );
  let parties = 0;
  const combos = new Set();
  for (const [i, a] of classmates.entries())
    for (let j = i + 1; j < classmates.length; j++)
      for (const c of classmates.slice(j + 1)) {
        const party = [a, classmates[j], c];
        const r = start(numeric, { party });
        const sizes = totals(r);
        assert.equal(r.sanity.length, sizes.Sanity);
        combos.add(JSON.stringify(sizes));
        parties++;
        for (const [site, rows] of Object.entries(requirements)) {
          const encounter = check(r, site);
          if (featureKeys.includes(site)) {
            assert.equal(encounter.rolls, 0);
            assert.deepEqual(pool(encounter), []);
            assert.throws(() => act(encounter, 'roll'));
            for (const [i, [stat, n]] of rows.entries()) {
              const row = options(encounter)[i];
              assert.equal(row.total, null);
              assert.equal(row.required, n);
              assert.equal(row.poolSize, sizes[stat]);
              assert.equal(row.selectable, 2 * sizes[stat] >= n);
              if (!row.selectable) {
                assert.throws(() => act(encounter, 'chooseCheck', stat));
                continue;
              }
              const ready = act(encounter, 'chooseCheck', stat);
              assert.equal(ready.rolls, 0);
              assert.equal(pool(ready).length, sizes[stat]);
              assert.throws(() => act(ready, 'accept', i));
              const rolled = act(ready, 'roll');
              assert.equal(rolled.rolls, 1);
              assert.equal(rolled.pending.dice.length, sizes[stat]);
              assert.ok(rolled.pending.dice.every((d) => d.attribute === stat));
              const result = options(rolled)[i];
              assert.equal(!!result.used, result.total >= n);
              assert.ok(!actions(rolled).some((a) => ['chooseCheck', 'roll'].includes(a.type)));
            }
            continue;
          }
          const dice = pool(encounter);
          assert.equal(
            dice.length,
            rows.reduce((n, [stat]) => n + sizes[stat], 0),
          );
          assert.ok(dice.every((d) => String(d.faces) === '0,0,1,1,2,2'));
          const outcomes = options(encounter).flatMap((c) => c.rewards ?? [c]);
          for (const [i, [stat, n]] of rows.entries()) {
            const row = outcomes[i];
            assert.equal(row.attribute, stat);
            assert.equal(row.required, n);
            assert.equal(row.impossible, 2 * sizes[stat] < n);
            assert.equal(!!row.used, !row.blocked && row.total >= n);
          }
        }
        const q = check(r, 'forge');
        const reroll = act(q, 'reroll', 'Strength');
        assert.equal(reroll.luck, q.luck - 1);
        const others = (s) => s.pending.dice.filter((d) => d.attribute !== 'Strength');
        assert.deepEqual(others(reroll), others(q));
        assert.deepEqual(act(saved(q), 'reroll', 'Strength').pending.dice, reroll.pending.dice);
        r.rooms[0].rest = true;
        r.sanity.pop();
        assert.equal(act(act(r, 'rest'), 'restore', 'sanity').sanity.length, sizes.Sanity);
      }
  assert.equal(parties, 120);
  assert.equal(combos.size, 103);
});
test('each first-bell floor has all five sites, early access, three mysteries and a shop', () => {
  for (const mode of [numeric, inventory]) {
    let r = start(mode);
    const events = new Set();
    assert.equal(r.settings.seed, 'first-bell');
    for (let i = 0; i < 3; i++) {
      assert.equal(r.act, i);
      const dist = distances(r.rooms);
      for (const k of featureKeys) assert.equal(r.rooms.filter((d) => d[k]).length, 1);
      assert.ok(r.rooms.some((d) => dist[d.id] <= 3 && featureKeys.some((k) => d[k])));
      assert.equal(r.rooms.filter((d) => d.kind === 'shop').length, 1);
      assert.equal(r.rooms.filter((d) => d.event).length, 3);
      for (const d of r.rooms) if (d.event) events.add(d.event);
      if (r.bag) {
        assert.equal(r.rooms.filter((d) => d.silverPile).length, 5);
        const drops = r.rooms.filter((d) => d.drop);
        assert.equal(drops.length, 6);
        assert.ok(drops.every((d) => d.hallucination));
        assert.equal(new Set(drops.map((d) => d.drop)).size, 6);
        assert.ok(drops.some((d) => trinkets[d.drop]));
      }
      r = boss(r);
      if (r.bag && i < 2) r = act(saved(r), 'continue');
    }
    assert.equal(r.status, 'won');
    assert.deepEqual(events, new Set(Object.keys(eventNames)));
  }
});
test('selection is free until rolling, then a site keeps only the selected check and its result', () => {
  let r = check(start(numeric), 'locker');
  r = act(r, 'chooseCheck', 'Strength');
  assert.equal(act(r, 'leave').rooms[0].attempt, undefined);
  r = act(saved(r), 'chooseCheck', 'Speed');
  assert.equal(r.rolls, 0);
  const rolled = act(r, 'roll');
  assert.deepEqual(rolled.pending, act(saved(r), 'roll').pending);
  assert.equal(rolled.luck, 3);
  assert.throws(() => act(rolled, 'reroll', 'Strength'));
  assert.throws(() => act(rolled, 'chooseCheck', 'Strength'));
  assert.throws(() => act(rolled, 'accept', 0));
  const rerolled = act(rolled, 'reroll', 'Speed');
  assert.equal(rerolled.luck, 2);
  const again = act(saved(act(rerolled, 'leave')), 'locker');
  assert.equal(again.pending.checkAttribute, 'Speed');
  assert.deepEqual(again.pending.dice, rerolled.pending.dice);
  assert.throws(() => act(again, 'roll'));
  for (const d of again.pending.dice) d.value = 0;
  assert.throws(() => act(again, 'accept', 1));
  for (const d of again.pending.dice) d.value = 2;
  const result = act(again, 'accept', 1);
  assert.equal(result.silver, 15);
  assert.equal(result.luck, 2);
  assert.ok(!result.rooms[0].locker);
});
test('paid Booth services are still available without a roll', () => {
  const q = check(start(numeric), 'booth');
  q.silver = 15;
  q.sanity.pop();
  const r = act(q, 'accept', 3);
  assert.equal(r.sanity.length, 6);
  assert.equal(r.silver, 0);
  assert.equal(r.rolls, 0);
});
test('pre-selection saves keep existing rolls and both earned Locker rewards', () => {
  let r = check(start(numeric), 'locker');
  delete r.pending.checkAttribute;
  // Prior builds rolled both attribute pools on entry.
  r.pending.dice = pool(r).map((d) => ({
    id: d.id,
    label: d.label,
    attribute: d.attribute,
    face: 4,
    value: 2,
  }));
  r = saved(r);
  r = act(r, 'reroll', 'Speed');
  const again = act(saved(act(r, 'leave')), 'locker');
  assert.deepEqual(again.pending.dice, r.pending.dice);
  assert.equal(again.rolls, r.rolls);
  for (const strength of [0, 2])
    for (const speed of [0, 2]) {
      for (const d of again.pending.dice) d.value = d.attribute === 'Strength' ? strength : speed;
      assert.equal(options(again).length, 1);
      if (!strength && !speed) assert.throws(() => act(again, 'accept', 0));
      else {
        const after = act(again, 'accept', 0);
        assert.equal(after.silver, speed ? 15 : 0);
        assert.equal(after.luck, again.luck + (strength ? 1 : 0));
        assert.ok(!after.rooms[0].locker);
      }
    }
});
test('Sanity losses and affliction effects happen at explicit risk checks only', () => {
  for (const site of ['campfire', 'dance']) {
    const r = start(numeric);
    r.sanity[0].affliction = 'wrath';
    const q = check(r, site);
    for (const d of q.pending.dice) d.value = 2;
    const success = act(q, 'accept', 0);
    assert.equal(success.hp, site === 'dance' ? 44 : 48);
    const risk = act(q, 'accept', 3);
    assert.equal(risk.pending.target, 6);
    risk.pending.dice.forEach((d) => (d.value = 0));
    const loss = act(risk, 'accept', 1);
    assert.equal(loss.hp, 46);
    assert.equal(loss.sanity.length, 5);
    r.sanity.length = 1;
    assert.equal(act(act(check(r, site), 'accept', 3), 'accept', 1).status, 'sanity');
  }
});
test('inventory Mysteries have no dice or follow-up checks, even empty-handed', () => {
  const base = start(inventory);
  base.luck = 0;
  for (const d of base.sanity) d.affliction = 'wrath';
  for (const source of Object.keys(eventNames)) {
    const r = check(base, source);
    assert.equal(r.rolls, 0);
    assert.ok(options(r).some((c) => c.used));
    for (const c of options(r)) {
      assert.equal(c.effect.target, undefined);
      assert.deepEqual(c.needs, []);
      assert.equal(c.effect.silver, undefined);
    }
  }
  gain(base, 'Gold', 25);
  let q = act(check(base, 'gym'), 'accept', 2);
  q = act(q, 'card', 1);
  assert.equal(balance(q), 25);
  assert.deepEqual(act(q, 'back').deck, base.deck);
  q = act(saved(q), 'card', 2);
  assert.equal(balance(q), 10);
  assert.equal(q.deck.filter((c) => c.up).length, 2);
  const fire = act(check(base, 'campfire'), 'accept', 0);
  assert.equal(fire.pending, null);
  assert.equal(fire.hp, 48);
});
test('every provision interaction charges once, including canceled cleansing, beds and treasure', () => {
  const base = start(inventory, { capacity: 20 });
  for (const item of provisions) gain(base, item);
  base.sanity.pop();
  base.sanity[0].affliction = 'greed';
  base.hp = 24;
  gain(base, 'Gold', 20);
  for (const site of featureKeys) {
    const r = check(base, site);
    assert.deepEqual(act(r, 'leave').bag, base.bag);
    for (const [i, o] of options(r).entries()) {
      assert.ok(o.used);
      let after = act(r, 'accept', i);
      if (after.pending?.type === 'purify') {
        assert.deepEqual(act(after, 'back').bag, base.bag);
        after = act(saved(after), 'purify', base.sanity[0].id);
        assert.equal(after.sanity[0].affliction, undefined);
      }
      if (o.item) assert.equal(count(after, o.item), 0);
      assert.equal(after.hp, base.hp + (o.effect.hp ?? 0));
      assert.equal(balance(after), 20 + Math.min(0, o.effect.gold ?? 0));
      if (after.loot.length) after = act(saved(after), 'takeAll');
      assert.equal(balance(after), 20 + (o.effect.gold ?? 0));
      for (const item of o.effect.loot ?? []) assert.equal(count(after, item), 1);
      assert.equal(after.pending, null);
    }
  }
  base.rooms[0].rest = base.rooms[0].treasure = true;
  const bed = act(act(base, 'rest'), 'restore', 'both');
  assert.equal(bed.hp, 40);
  assert.equal(bed.sanity.length, 2);
  assert.equal(count(bed, 'Food'), 0);
  assert.equal(act(base, 'eat').hp, 28);
  const chest = act(base, 'treasure');
  assert.equal(count(act(chest, 'leave'), 'Key'), 1);
  const claimed = act(chest, 'unlockChest', chest.pending.cards[0]);
  assert.equal(count(claimed, 'Gem'), 0);
  assert.equal(count(act(claimed, 'takeLoot', 0), 'Gem'), 1);
  assert.equal(count(claimed, 'Key'), 0);
  assert.equal(claimed.deck.length, 10);
});
test('even an empty pack waits for loot, including map piles and crate drops', () => {
  const r = start(inventory);
  r.rooms[0].silverPile = true;
  r.rooms[0].hallucination = true;
  r.rooms[0].drop = 'Gem';
  const found = act(r, 'goldPile');
  assert.equal(balance(found), 0);
  assert.ok(found.loot[0].qty >= 12);
  assert.throws(() => act(saved(found), 'hallucination'));
  const taken = act(saved(found), 'placeLoot', '0:6');
  assert.equal(balance(taken), found.loot[0].qty);
  assert.equal(bagSlots(saved(taken))[6].item, 'Gold');
  assert.throws(() => act(taken, 'goldPile'));
  const gem = act(taken, 'hallucination');
  assert.equal(count(gem, 'Gem'), 0);
  assert.deepEqual(gem.loot, [{ item: 'Gem', qty: 1 }]);
  const left = act(saved(gem), 'leaveLoot');
  assert.equal(count(left, 'Gem'), 0);
  assert.equal(left.fractals, gem.fractals);
  assert.throws(() => act(left, 'hallucination'));
});

test('targeted stacking and Take all preserve leftovers and make swaps reversible', () => {
  const r = start(inventory, { capacity: 3 });
  gain(r, 'Gold', 58);
  gain(r, 'Food', 3);
  offerLoot(r, 'Gold', 10);
  offerLoot(r, 'Food', 4);
  offerLoot(r, 'Heirloom');
  const placed = act(r, 'placeLoot', '0:0');
  assert.equal(balance(placed), 60);
  assert.equal(placed.loot[0].qty, 8);
  assert.throws(() => act(placed, 'placeLoot', '0:0'));
  assert.throws(() => act(placed, 'placeLoot', '1:3'));
  const all = act(saved(placed), 'takeAll');
  assert.equal(balance(all), 68);
  assert.equal(count(all, 'Food'), 4);
  assert.deepEqual(all.loot, [
    { item: 'Food', qty: 3 },
    { item: 'Heirloom', qty: 1 },
  ]);
  assert.throws(() => act(all, 'takeAll'));
  const swap = act(all, 'placeLoot', '1:0');
  assert.equal(balance(swap), 8);
  assert.equal(swap.loot[1].qty, 60);
  const reverse = act(saved(swap), 'placeLoot', '1:0');
  assert.deepEqual(reverse.bag, all.bag);
  assert.deepEqual(reverse.loot, all.loot);
  assert.deepEqual(placed.metrics.decisions.at(-1).loot, r.loot);
});

test('older bags acquire stable slots, including when an earlier stack is discarded', () => {
  const r = start(inventory);
  r.bag = [
    { item: 'Key', qty: 1 },
    { item: 'Gold', qty: 45 },
  ];
  const after = act(saved(r), 'discard', 0);
  assert.equal(bagSlots(after)[1].item, 'Gold');
  offerLoot(after, 'Gem');
  const bag = bagSlots(act(saved(after), 'takeLoot', 0));
  assert.equal(bag[0].item, 'Gem');
  assert.equal(bag[1].item, 'Gold');
});

test('preparation spends credit before bank, drops stack, overflow gates actions and survives reload', () => {
  let r = fresh(inventory, { capacity: 3 });
  r.bank = 10;
  for (let i = 0; i < 4; i++) r = act(r, 'provision', 'Key');
  assert.throws(() => act(r, 'provision', 'Food'));
  r = act(r, 'undo', 'Key');
  assert.equal(bill(r), 30);
  r = act(act(r, 'provision', 'Food'), 'start');
  assert.equal(r.bank, 5);
  gain(r, 'Food', 5);
  gain(r, 'Gold', 72);
  assert.deepEqual(
    r.loot.map((s) => s.qty),
    [2, 60, 12],
  );
  const copy = saved(r);
  assert.throws(() => act(copy, 'eat'));
  assert.throws(() => act(copy, 'enter', 'e'));
  r = act(act(copy, 'discardLoot'), 'placeLoot', '0:0');
  assert.equal(r.loot[0].item, 'Key');
  assert.equal(balance(r), 60);
  assert.equal(act(r, 'leaveLoot').loot.length, 0);
  assert.equal(restart(r).bank, 5);
});
test('provision stock, shop costs and Greed use carried Gold', () => {
  const r = start(inventory);
  gain(r, 'Gold', 90);
  openEncounter(r, { kind: 'shop' });
  assert.equal(new Set(r.pending.provisions.map((o) => o.item)).size, 3);
  const { item, cost } = r.pending.provisions[0];
  const bought = act(saved(r), 'supply', item);
  assert.equal(balance(bought), 90 - cost);
  assert.equal(count(bought, item), 0);
  assert.equal(count(act(saved(bought), 'takeAll'), item), 1);
  assert.throws(() => act(bought, 'supply', item));
  const c = r.pending.offers[0];
  assert.equal(balance(act(r, 'buyCard', c.key)), 90 - c.cost);
  r.sanity[0].affliction = 'greed';
  r.pending = { type: 'check', source: 'boss', target: 12, frozen: [], slots: {} };
  assert.equal(balance(act(act(r, 'roll'), 'accept', 1)), 80);
});
test('equipped trinkets use opening effects once, swap in full packs and are lost on defeat', () => {
  const r = start(inventory, { capacity: 4 });
  for (const k of Object.keys(trinkets)) gain(r, k);
  let run = act(r, 'equip', 0);
  gain(run, 'Food');
  const base = structuredClone(r);
  openEncounter(base, { kind: 'combat' });
  const original = combatGame(base).battle;
  for (const [i, k] of Object.keys(trinkets).entries()) {
    if (i) run = act(run, 'equip', 0);
    assert.equal(run.equipped, k);
    const q = saved(run);
    openEncounter(q, { kind: 'combat' });
    assert.ok(!actions(q).some((a) => ['eat', 'equip', 'discard'].includes(a.type)));
    const b = combatGame(saved(q)).battle;
    for (const [j, field] of ['block', 'rerolls', 'tempStrength'].entries())
      assert.equal(b[field], original[field] + (i === j ? (i ? 1 : 2) : 0));
    assert.equal(b.dice.length, original.dice.length + Number(i === 3));
    if (i === 3) assert.equal(b.dice.at(-1).value, 2);
  }
  for (const lost of [
    act(run, 'abandon'),
    restart(run),
    act(check({ ...run, hp: 4 }, 'blood'), 'accept', 2),
  ]) {
    assert.deepEqual(lost.bag, []);
    assert.deepEqual(lost.collection, []);
    assert.equal(lost.equipped, null);
  }
});
test('return, continue and final victory settle once, uncarried collection stays safe', () => {
  let r = start(inventory);
  for (const k of ['Food', 'Tarnished Medal', 'Brass Knuckles', 'Gem', 'Heirloom', 'Gold']) gain(r, k);
  r = act(r, 'equip', 1);
  for (let i = 0; i < 3; i++) {
    const cleared = saved(boss(r));
    const home = i === 2 ? cleared : act(cleared, 'returnHome');
    assert.equal(home.bank, 26);
    assert.equal(home.cinder, 1);
    assert.equal(home.bossEssence, i + 1);
    assert.equal(home.collection.length, 2);
    assert.deepEqual(home.bag, []);
    const next = act(act(act(saved(home), 'lobby'), 'wear', 'Tarnished Medal'), 'pack', 'Brass Knuckles');
    assert.equal(restart(next).collection.length, 2);
    let party = act(next, 'unpack', 0);
    for (const n of starters) party = act(party, 'select', n);
    assert.deepEqual(restart(act(party, 'start')).collection, ['Brass Knuckles']);
    if (i < 2) {
      r = act(cleared, 'continue');
      assert.equal(r.bank, 0);
      assert.equal(r.equipped, 'Tarnished Medal');
    }
  }
});
test('both CLI presets replay JSON traces and keep Challenge Dice independent', () => {
  const original = fresh(undefined);
  assert.equal(actions(lobby()).filter((a) => a.type === 'select').length, 3);
  for (const mode of [numeric, inventory]) {
    const s = new ExperimentSession(mode, { party: starters, seed: 'first-bell' }, 'fixture');
    assert.equal(actions(lobby({ mode })).filter((a) => a.type === 'select').length, 10);
    assert.ok(offered(s.run).every((u) => !['Utility Dice', 'Magic Seeds'].includes(u.group)));
    if (mode === inventory) s.act({ type: 'provision', value: 'Food' });
    s.act({ type: 'start' });
    s.act({ type: 'enter', value: 'e' });
    assert.ok(replayExperiment(JSON.parse(JSON.stringify(s.trace))).ok);
  }
  assert.deepEqual(saved(original), original);
  assert.ok(report(original).actions.some((a) => a.type === 'buy'));
});
