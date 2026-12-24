import { curses, smithable } from './combat.mjs';
import { arcane, mundane, random } from './floor.mjs';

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
export function die(family, label, id) {
  const faces =
    family === 'sanity'
      ? [...tierOne]
      : family === 'character'
        ? [...cast[label][0], null, null, null, null]
        : mundane.includes(label)
          ? [label, null, label, null, null, null]
          : [label, null, null, null, null, null];
  return { id, family, label, faces };
}
// The in-run shop sells a three-symbol die. The lobby vendor sells the standard two.
export function shopDie(label, id) {
  return { id, family: 'utility', label, faces: [label, null, label, null, null, label] };
}
export const character = (name) => die('character', name, 'character-' + name);
export const sanityDie = (i) => die('sanity', 'Sanity ' + (i + 1), 'sanity-' + i);
export function owned(r) {
  if (r.status === 'lobby') return r.utility;
  return r.status === 'playing' ? [...r.utility, ...r.party.map(character), ...r.sanity] : [];
}
export function pool(run) {
  if (run.pending.target != null) return run.sanity;
  const needs = outcomes(run.pending).flatMap((o) => o.needs);
  const all = [...run.party.map(character), ...run.utility.map((d, index) => ({ ...d, index }))];
  return all.filter((d) => d.faces.some((face) => needs.some((need) => matches(face, need))));
}
export function inWorld(p) {
  return !!p && !['shop', 'replace'].includes(p.type);
}
export function quickPickup(p) {
  return p?.source === 'hallucination' || p?.source === 'silverPile';
}
export function singleRoll(p) {
  return quickPickup(p) || p.source === 'dummy';
}
export function hudDice(r) {
  if (quickPickup(r.pending)) return owned(r).filter((d) => !r.pending.dice.some((roll) => roll.id === d.id));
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
  return need === 'Arcane' ? arcane.includes(value) : value === need;
}
export function socketOf(p, id) {
  return Object.keys(p.slots).find((key) => p.slots[key] === id);
}
// Bind each slot to a physical die. Equal faces on separate dice are
// interchangeable, but one die can only occupy one socket at a time.
export function place(p, id, socket) {
  const previous = socketOf(p, id);
  if (previous) delete p.slots[previous];
  if (socket) {
    if (p.source === 'hallucination' || p.source === 'silverPile') p.slots = {};
    p.slots[socket] = id;
  }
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
      { name: 'Repair shelter', needs: ['Hammer'], alternativeHP: 6, effect: { hp: 12 } },
      { name: 'Patch shelter', needs: [], requires: 'Hammer', effect: { hp: 6 } },
      { name: 'Rekindle fire', needs: ['Fire'], effect: { sanity: 1 } },
      { name: 'Feed the fire', needs: [], requires: 'Fire', effect: { sanity: 1, hp: -5 } },
      { name: 'Purify wounds', needs: ['Heal'], effect: { hp: 8, cleanse: true } },
      { name: 'Tend wounds', needs: [], requires: 'Heal', effect: { hp: 8 } },
      { name: 'Rest in the dark', needs: [], effect: { target: 3 } },
    ];
  if (p.source === 'forge')
    return [
      { name: 'Reforge a card', needs: ['Hammer'], effect: { method: 'reforge' } },
      { name: 'Reforge by hand', needs: [], requires: 'Hammer', effect: { method: 'reforge', hp: -6 } },
      { name: 'Salvage a card', needs: ['Fire'], effect: { method: 'melt', silver: 20 } },
      { name: 'Melt a card', needs: [], requires: 'Fire', effect: { method: 'melt' } },
      { name: 'Fish something shiny out', needs: ['Rope'], effect: { silver: 15 } },
      { name: 'Reach into the flames', needs: [], effect: { silver: 15, hp: -8 } },
    ];
  const silver = p.source === 'silverPile';
  const currency = silver ? 'silver' : 'fractals';
  return [
    { name: 'Gain', needs: p.faces, either: true, effect: { [currency]: p.amount } },
    { name: 'Gain', needs: [], effect: { [currency]: silver ? 6 : 1 } },
  ];
}

// Each choice has one fixed effect. A capability unlocks a base action
// just by being in the pool. Only a socket requires committing a roll.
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
    const { needs, requires, effect } = choice;
    const relevant = (face) => needs.some((need) => matches(face, need));
    const placed = dice.findIndex((d) =>
      needs.some((face, j) => p.slots[i + '/' + j] === d.id && matches(d.value, face)),
    );
    let blocked = '';
    if (requires && !available.some((d) => d.faces.includes(requires))) blocked = 'Missing required faces';
    else if (effect?.method && !smithable(r, effect.method).length) blocked = 'No eligible cards';
    else if (effect?.sanity && r.sanity.length >= r.settings.sanity) blocked = 'Sanity full';
    else if (effect?.cleanse && !curses(r).length) blocked = 'No Affliction';
    else if (effect?.hp > 0 && !effect.cleanse && r.hp >= r.settings.hp) blocked = 'HP full';
    else if (choice.alternativeHP && r.hp + choice.alternativeHP >= r.settings.hp)
      blocked = 'No extra healing';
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
  return { choices, canReroll: improves && r.luck > 0 && !singleRoll(p) };
}

export function autoSlot(run) {
  const p = run.pending;
  if (!run.settings.autoSlot || p.type !== 'check' || p.target != null) return;
  checkOptions(run).choices.forEach(({ needs, blocked, used }, i) => {
    if (blocked || used?.length) return;
    for (const [j, face] of needs.entries()) {
      const d = p.dice.find((d) => d.index == null && !socketOf(p, d.id) && matches(d.value, face));
      if (d) {
        place(p, d.id, i + '/' + j);
        break;
      }
    }
  });
}
