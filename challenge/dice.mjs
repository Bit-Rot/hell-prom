import { arcane, random } from './floor.mjs';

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
        : [label, null, null, null, null, null];
  return { id, family, label, faces };
}
export const character = (name) => die('character', name, 'character-' + name);
export const sanityDie = (i) => die('sanity', 'Sanity ' + (i + 1), 'sanity-' + i);
export function owned(r) {
  if (r.status === 'lobby') return r.utility;
  return r.status === 'playing' ? [...r.utility, ...r.party.map(character), ...r.sanity] : [];
}
export function pool(run) {
  return run.pending.target != null
    ? run.sanity
    : [...run.party.map(character), ...run.utility.map((d, index) => ({ ...d, index }))];
}
export function roll(run) {
  const p = run.pending;
  const rand = random(run.settings.seed + '/roll/' + run.rolls++);
  p.dice = pool(run).map(({ faces, family, ...die }, i) =>
    p.frozen.includes(i) ? p.dice[i] : { ...die, value: faces[rand(6)] },
  );
}
function match(dice, needs) {
  const used = [];
  for (const face of needs) {
    const i = dice.findIndex(
      (d, i) => !used.includes(i) && (face === 'Arcane' ? arcane.includes(d.value) : d.value === face),
    );
    if (i === -1) return null;
    used.push(i);
  }
  return used;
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
        used: success ? [] : null,
      },
      { name: 'Lose 1 Sanity die', needs: ['Below ' + p.target], used: !success && p.dice ? [] : null },
    ];
  }
  const list =
    p.source === 'campfire'
      ? [
          ['Restore HP & Sanity', ['Fire', 'Heal', 'Arcane']],
          ['Choose a rest', ['Fire', 'Heal']],
          ['Sanity check · 3', []],
        ]
      : p.source === 'forge'
        ? [
            ['Upgrade ' + p.card, ['Hammer']],
            ['Curse ' + p.card, []],
          ]
        : [
            [p.rewards.join(' + '), p.faces],
            [p.rewards[0], [p.faces[0]]],
            ['Crate destroyed', []],
          ];
  return list.map(([name, needs]) => ({ name, needs, used: p.dice ? match(dice, needs) : null }));
}
