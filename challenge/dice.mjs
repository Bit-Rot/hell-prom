import { curses, smithable } from './combat.mjs?v=50';
import { arcane, mundane, random } from './floor.mjs?v=41';

import { earned, tier } from './unlocks.mjs?v=49';
export const magic = {
  Holleigh: 'Illusion',
  Wendy: 'Illusion',
  Stasi: 'Enchantment',
  Mirlande: 'Angelic',
  Nidal: 'Divination',
  Hunter: 'Demonic',
  Shaun: 'Angelic',
  Ryan: 'Enchantment',
  Talia: 'Divination',
  Caleb: 'Demonic',
};
export const pairs = ['Hammer/Fire', 'Boot/Sneak', 'Eye/Ear', 'Rope/Pick', 'Heal/Mask'];
export const cast = {
  Holleigh: [['Rope', 'Boot'], 'bo', 'Save me a seat when you get back.'],
  Wendy: [['Mask', 'Ear'], 'tibby', 'I can hear footsteps upstairs.'],
  Stasi: [['Sneak', 'Pick'], 'vesper', 'Tell them I sent you.'],
  Mirlande: [['Hammer', 'Heal'], 'posey', 'Take a breath before you go.'],
  Nidal: [['Eye', 'Ear'], 'petra', 'I drew a map. The rooms moved again.'],
  Hunter: [['Hammer', 'Eye'], 'chet', 'Keep moving, even when it gets loud.'],
  Shaun: [['Boot', 'Fire'], 'greer', 'Give the door a shove if it sticks.'],
  Ryan: [['Rope', 'Mask'], 'cal', 'I packed extra bandages this time.'],
  Talia: [['Sneak', 'Heal'], 'dru', 'The bell sounds different tonight.'],
  Caleb: [['Pick', 'Fire'], 'atlas', 'Take the long way if you need to.'],
};
export const names = Object.keys(cast);
export const tierOne = [0, 0, 1, 1, 2, 2];
// The first two slots are opposite faces. Rolling samples the definition,
// never the renderer's orientation or the result of a previous throw.
export function die(family, label, id, level = 1, progress) {
  let faces;
  if (family === 'sanity') faces = [...tierOne];
  else if (family === 'character') {
    const [a, b] = cast[label][0],
      c = magic[label];
    faces = [
      a,
      b,
      earned(progress, label, 2) ? a : null,
      earned(progress, label, 4) ? b : null,
      earned(progress, label, 7) ? c : null,
      earned(progress, label, 9) ? c : null,
    ];
  } else if (!mundane.includes(label)) faces = [label, null, null, null, null, null];
  else if (level === 1) faces = [label, null, label, null, null, null];
  else if (level === 2) faces = [label, null, label, null, label, label];
  else {
    const both = pairs.find((p) => p.split('/').includes(label));
    faces = [both, null, both, both, both, both];
  }
  return { id, family, label, faces };
}
export const utilityDie = (r, label, id) => die('utility', label, id, tier(r, 'utility'));
export const character = (name, r) => die('character', name, 'character-' + name, 1, r);
export const sanityDie = (i) => die('sanity', 'Sanity ' + (i + 1), 'sanity-' + i);
export function owned(r) {
  if (r.status === 'lobby') return r.utility;
  return r.status === 'playing' ? [...r.utility, ...r.party.map((n) => character(n, r)), ...r.sanity] : [];
}
export function pool(run) {
  if (run.pending.target != null) return run.sanity;
  const needs = outcomes(run.pending).flatMap((o) => o.needs);
  const all = [
    ...run.party.map((n) => character(n, run)),
    ...run.utility.map((d, index) => ({ ...d, index })),
  ];
  return all.filter((d) => d.faces.some((face) => needs.some((need) => matches(face, need))));
}
export function inWorld(p) {
  return !!p && p.type !== 'replace';
}
export function singleRoll(p) {
  return p.source === 'dummy';
}
export function hudDice(r) {
  if (inWorld(r.pending)) return [];
  return owned(r);
}
export function locked(p, index) {
  return p.frozen.includes(index) || Object.values(p.slots).includes(p.dice[index].id);
}
export function roll(run) {
  const p = run.pending;
  const dice = pool(run);
  if (!dice.length) {
    p.dice = [];
    return;
  }
  // Practice uses real dice without changing the next roll in the run.
  const practice = p.source === 'dummy';
  const stream = practice ? '/practice/' + (run.practiceRolls ?? 0) : '/roll/' + run.rolls++;
  if (practice) run.practiceRolls = (run.practiceRolls ?? 0) + 1;
  const rand = random(run.settings.seed + stream);
  // Keep seeded utility throws stable when only a subset comes to the tray.
  const samples = Array.from(
    { length: p.target != null ? dice.length : run.party.length + run.utility.length },
    () => rand(6),
  );
  p.dice = dice.map(({ faces, family, ...die }, i) => {
    if (p.dice && locked(p, i)) return p.dice[i];
    const face =
      samples[
        p.target != null ? i : die.index != null ? run.party.length + die.index : run.party.indexOf(die.label)
      ];
    return { ...die, face, value: faces[face] };
  });
  autoSlot(run);
}
export function matches(value, need) {
  return (
    typeof value === 'string' &&
    value.split('/').some((face) => (need === 'Arcane' ? arcane.includes(face) : face === need))
  );
}
export function socketOf(p, id) {
  return Object.keys(p.slots).find((key) => p.slots[key] === id);
}
// Bind each slot to a physical die. Equal faces on separate dice are
// interchangeable, but one die can only occupy one socket at a time.
export function place(p, id, socket) {
  const previous = socketOf(p, id);
  if (previous) delete p.slots[previous];
  if (socket) p.slots[socket] = id;
}
export function outcomes(p) {
  const dice = p.dice ?? [];
  if (p.target != null) {
    const total = dice.reduce((n, d) => n + d.value, 0);
    const success = total >= p.target;
    return [
      {
        name: p.source === 'boss' ? 'Enter boss room' : 'Stay calm',
        needs: ['Sum ≥ ' + p.target],
        used: p.dice && success ? [] : null,
      },
      { name: 'Lose 1 Sanity die', needs: ['Below ' + p.target], used: !success && p.dice ? [] : null },
    ];
  }
  if (p.source === 'dummy')
    return [
      { name: 'Dodge the swing', needs: ['Boot'] },
      { name: 'Hex the dummy', needs: ['Demonic'] },
      { name: 'Finish practice', needs: [] },
    ];
  if (p.source === 'campfire')
    return [
      { name: 'Repair shelter', needs: ['Hammer'], effect: { hp: 12 } },
      { name: 'Rekindle fire', needs: ['Fire'], effect: { sanity: 1 } },
      { name: 'Purify wounds', needs: ['Heal'], effect: { hp: 8, cleanse: true } },
      { name: 'Rest in the dark', needs: [], effect: { target: 3 } },
    ];
  if (p.source === 'forge')
    return [
      { name: 'Reforge a card', needs: ['Hammer'], effect: { method: 'reforge' } },
      { name: 'Melt a card', needs: ['Fire'], effect: { method: 'melt' } },
      { name: 'Fish something shiny out', needs: ['Rope'], effect: { silver: 15 } },
      { name: 'Reach into the flames', needs: [], effect: { silver: 15, hp: -8 } },
    ];
  return [];
}

// Only a socket requires committing a roll.
export function checkOptions(r) {
  const p = r.pending;
  const dice = p.dice ?? [];
  const available = pool(r);
  let improves = false;
  const choices = outcomes(p).map((choice, i) => {
    if (p.target != null) {
      const best = available.reduce(
        (sum, d, j) => sum + (p.dice && locked(p, j) ? dice[j].value : Math.max(...d.faces)),
        0,
      );
      if (!i && p.dice && !choice.used && best >= p.target) improves = true;
      const limit = available.reduce((n, d) => n + (i ? Math.min(...d.faces) : Math.max(...d.faces)), 0);
      const blocked = (i ? limit >= p.target : limit < p.target)
        ? 'Out of reach'
        : p.dice && !choice.used && !r.luck
          ? 'No Luck left'
          : '';
      return { ...choice, blocked };
    }
    const { needs, effect } = choice;
    const relevant = (face) => needs.some((need) => matches(face, need));
    const placed = dice.findIndex((d) =>
      needs.some((face, j) => p.slots[i + '/' + j] === d.id && matches(d.value, face)),
    );
    let blocked = '';
    if (effect?.method && !smithable(r, effect.method).length) blocked = 'No eligible cards';
    else if (effect?.sanity && r.sanity.length >= r.settings.sanity) blocked = 'Sanity full';
    else if (effect?.cleanse && !curses(r).length) blocked = 'No Affliction';
    else if (effect?.hp > 0 && !effect.cleanse && r.hp >= r.settings.hp) blocked = 'HP full';
    else if (needs.length && !dice.some((d) => relevant(d.value))) {
      if (!available.some((d) => d.faces.some(relevant)) || singleRoll(p)) blocked = 'Missing required faces';
      else if (!r.luck) blocked = 'No Luck left';
      else if (available.some((d, j) => !locked(p, j) && d.faces.some(relevant))) improves = true;
    }
    const ready = !blocked && (!needs.length || placed >= 0);
    return {
      ...choice,
      blocked,
      consumes: ready && effect && placed >= 0 && dice[placed].index != null ? dice[placed].id : null,
      used: ready ? (placed >= 0 ? [placed] : []) : null,
      lethal: effect?.hp < 0 && r.hp <= -effect.hp,
    };
  });
  // A player may want a reusable character face even when a purchased die
  // already matches. No reroll can move held or slotted dice.
  const canRoll = p.source === 'campfire' && p.target == null ? dice.some((_, i) => !locked(p, i)) : improves;
  return { choices, canReroll: canRoll && r.luck > 0 && !singleRoll(p) };
}

export function autoSlot(run) {
  const p = run.pending;
  if (!run.settings.autoSlot || p.type !== 'check' || p.target != null) return;
  fillSlots(p, checkOptions(run).choices);
}

export function fillSlots(p, choices) {
  // Choices are in display order. The pool puts reusable character dice first.
  for (const [row, { needs, blocked }] of choices.entries()) {
    if (blocked) continue;
    for (const [column, face] of needs.entries()) {
      const slot = row + '/' + column;
      if (p.slots[slot]) continue;
      const die = p.dice.find((d) => matches(d.value, face) && !socketOf(p, d.id));
      if (die) place(p, die.id, slot);
    }
  }
}
