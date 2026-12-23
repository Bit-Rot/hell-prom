import { arcane, mundane, random } from './floor.mjs';

export const cast = {
  Holleigh: ['Strength', 'bo', 'Save me a seat when you get back.'],
  Wendy: ['Dexterity', 'tibby', 'I can hear footsteps upstairs.'],
  Stasi: ['Charisma', 'vesper', 'Tell them I sent you.'],
  Mirlande: ['Charisma', 'posey', 'Take a breath before you go.'],
  Nidal: ['Intelligence', 'petra', 'I drew a map. The rooms moved again.'],
  Hunter: ['Constitution', 'chet', 'Keep moving, even when it gets loud.'],
  Shaun: ['Strength', 'greer', 'Give the door a shove if it sticks.'],
  Ryan: ['Constitution', 'cal', 'I packed extra bandages this time.'],
  Talia: ['Wisdom', 'dru', 'The bell sounds different tonight.'],
  Caleb: ['Wisdom', 'atlas', 'Take the long way if you need to.'],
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
        ? [cast[label][0], cast[label][0], null, null, null, null]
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
// Practice uses two guaranteed faces, independent of loadout and run RNG.
export const practiceDice = [
  die('character', 'Wendy', 'practice-dexterity'),
  die('utility', 'Demonic', 'practice-demonic'),
];
export function pool(run) {
  if (run.pending.source === 'dummy') return practiceDice;
  if (run.pending.target != null) return run.sanity;
  const needs = outcomes(run.pending).flatMap((o) => o.needs);
  const all = [...run.party.map(character), ...run.utility.map((d, index) => ({ ...d, index }))];
  return all.filter((d) => d.faces.some((face) => needs.some((need) => matches(face, need))));
}
export function inWorld(p) {
  return !!p && p.type !== 'shop';
}
export function singleRoll(p) {
  return ['hallucination', 'silverPile', 'dummy'].includes(p.source);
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
  if (p.source === 'dummy') {
    p.dice = dice.map(({ id, faces }) => ({ id, label: faces[0], face: 0, value: faces[0] }));
    autoSlot(run);
    return;
  }
  if (!dice.length) {
    p.dice = [];
    return;
  }
  const rand = random(run.settings.seed + '/roll/' + run.rolls++);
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
    if (singleRoll(p) && p.source !== 'dummy') p.slots = {};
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
  const list =
    p.source === 'dummy'
      ? [
          ['Dodge the swing', ['Dexterity']],
          ['Hex the dummy', ['Demonic']],
          ['Finish practice', []],
        ]
      : p.source === 'campfire'
        ? [
            ['Restore HP and 1 Sanity die', ['Fire', 'Heal', 'Arcane']],
            ['Restore HP or 1 Sanity die', ['Fire', 'Heal']],
            ['Face a Sanity check (3)', []],
          ]
        : p.source === 'forge'
          ? [
              ['Upgrade ' + p.card, ['Hammer']],
              ['Turn ' + p.card + ' into a curse', []],
            ]
          : [
              [
                'Gain ' +
                  p.amount +
                  (p.source === 'silverPile' ? ' Silver' : p.amount === 1 ? ' Fractal' : ' Fractals'),
                p.faces,
                true,
              ],
              [p.source === 'silverPile' ? 'Forfeit the Silver' : 'Let it fade', []],
            ];
  return list.map(([name, needs, either = false], i) => {
    const used = needs.map((face, j) =>
      dice.findIndex((d) => d.id === p.slots[i + '/' + j] && matches(d.value, face)),
    );
    if (either) {
      const index = used.find((i) => i >= 0);
      return { name, needs, either, used: index == null ? null : [index] };
    }
    const ready = p.dice && !used.includes(-1) && new Set(used).size === used.length;
    return { name, needs, used: ready ? used : null };
  });
}

// Find a different die for each socket. A wildcard can take a die that
// another socket needs, so try the other candidates before ruling it out.
function covers(needs, faces) {
  if (!needs.length) return true;
  const [need, ...rest] = needs;
  return faces.some(
    (options, i) =>
      options.some((value) => matches(value, need)) &&
      covers(
        rest,
        faces.filter((_, j) => i !== j),
      ),
  );
}
export function checkOptions(r) {
  const p = r.pending;
  const available = pool(r).map((d) => d.faces);
  const rolled = p.dice?.map((d) => [d.value]);
  const next = available.map((faces, i) => (rolled && locked(p, i) ? rolled[i] : faces));
  let improves = false;
  const choices = outcomes(p).map((choice, i) => {
    const { needs } = choice;
    if (p.target == null && !needs.length) return choice;
    const possible = (faces) => {
      if (choice.either) return needs.some((face) => covers([face], faces));
      if (p.target == null) return covers(needs, faces);
      const bound = faces.reduce(
        (total, options) => total + (i ? Math.min(...options) : Math.max(...options)),
        0,
      );
      return i ? bound < p.target : bound >= p.target;
    };
    let blocked = '';
    if (!possible(available)) blocked = p.target == null ? 'Missing required faces' : 'Out of reach';
    else if (rolled && !possible(rolled)) {
      if (singleRoll(p)) blocked = 'Missing required faces';
      else if (!r.luck) blocked = 'No Luck left';
      else if ((p.target == null || !i) && possible(next)) improves = true;
    }
    return { ...choice, blocked };
  });
  return { choices, canReroll: improves };
}

// Fill the first available outcome in display order. Never move a player's
// placement on reroll or commit a reward on their behalf.
export function autoSlot(run) {
  const p = run.pending;
  if (!run.settings.autoSlot || p.type !== 'check' || p.target != null) return;
  const rows = [...checkOptions(run).choices.entries()].filter(
    ([, choice]) => !choice.blocked && !choice.used,
  );
  // A partial three-symbol reward shouldn't take dice from a complete two-symbol one.
  const complete = ([row, choice]) => {
    const loose = p.dice.filter((d) => !socketOf(p, d.id)).map((d) => [d.value]);
    return (
      choice.either ||
      covers(
        choice.needs.filter((_, col) => !p.slots[row + '/' + col]),
        loose,
      )
    );
  };
  rows.sort((a, b) => Number(complete(b)) - Number(complete(a)));
  for (const [row, choice] of rows) {
    for (const [col, face] of choice.needs.entries()) {
      const key = row + '/' + col;
      if (p.slots[key]) continue;
      const die = p.dice.find((d) => !socketOf(p, d.id) && matches(d.value, face));
      if (!die) continue;
      place(p, die.id, key);
      if (choice.either) break;
    }
  }
}
