import { character, matches, outcomes } from './dice.mjs?v=61';

// A dual face gets one chance to win. Break ties in favor of a Luck bonus
// since only Luck carries forward to the next simulated check.
function rewards(die, feature) {
  const choices = outcomes({ source: feature })
    .filter((choice) => choice.effect?.cinder)
    .sort((a, b) => (b.effect.luck ?? 0) - (a.effect.luck ?? 0));
  return die.faces.map((face) => choices.find(({ needs }) => matches(face, needs[0]))?.effect);
}

export function matchingFaces(die, feature) {
  return rewards(die, feature).filter(Boolean).length;
}

export function cinderChance(dice, feature, luck = 0) {
  const miss = dice.reduce((p, die) => p * (1 - matchingFaces(die, feature) / die.faces.length), 1);
  return 1 - miss ** (1 + luck);
}

export function simulateCinder(r, feature, context) {
  const dice = [...r.party.map((name) => character(name, r)), ...context.utility];
  const pool = dice
    .map((die) => ({
      die,
      faces: rewards(die, feature),
      // Utility tiers have 2, 4 and 5 marked faces. Use the purchased copy,
      // not the highest tier currently unlocked at the vendor.
      priority: die.family === 'character' ? 0 : die.faces.filter(Boolean).length,
    }))
    .filter(({ faces }) => faces.some(Boolean));
  if (!pool.length) return;

  while (true) {
    const hits = pool
      .map(({ die, faces, priority }) => ({ die, priority, effect: faces[context.random(faces.length)] }))
      .filter(({ effect }) => effect);
    if (hits.length) {
      hits.sort((a, b) => a.priority - b.priority || (b.effect.luck ?? 0) - (a.effect.luck ?? 0));
      const { die, effect } = hits[0];
      r.cinder += effect.cinder;
      context.luck += effect.luck ?? 0;
      if (die.family === 'utility') context.utility.splice(context.utility.indexOf(die), 1);
      return;
    }
    if (context.luck <= 0) return;
    context.luck--;
  }
}
