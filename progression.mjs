import {gameData} from './game-data.mjs';

const progression = gameData.balance.progression;
export const progressionOptions = progression.options;

export function normalizeProgression(settings) {
  return Object.fromEntries(Object.entries(progressionOptions).map(([key,{steps}]) => [
    key, steps.includes(settings?.[key]) ? settings[key] : steps[0],
  ]));
}

export function stepProgression(settings, key, direction) {
  if (!Object.hasOwn(progressionOptions,key) || ![-1,1].includes(direction)) return false;
  const {steps,checkbox} = progressionOptions[key];
  if (checkbox) return false;
  const next = steps[steps.indexOf(settings[key]) + direction];
  if (next === undefined) return false;
  settings[key] = next;
  return true;
}

export function combatGold(base, bonus) {
  return base + Math.round(base * bonus / 100);
}

export function xpToNextLevel(level) {
  const {baseXp, xpGrowthScale, levelGrowth} = progression;
  return Math.round(baseXp + xpGrowthScale * (levelGrowth ** (level - 1) - 1) / (levelGrowth - 1));
}

export function fightXp(act, kind, growth = 0) {
  const base = progression.fightXp[act - 1][kind === 'event' ? 'normal' : kind];
  return base + Math.ceil(base * growth / 100);
}

export function cardRarityWeights(rare, uncommon, offset, luck) {
  const rareEnd = Math.max(0, Math.min(100, rare + offset));
  const uncommonEnd = Math.max(rareEnd, Math.min(100, rare + offset + uncommon));
  const multiplier = 1 + luck / 100;
  return {rare:rareEnd * multiplier, uncommon:(uncommonEnd - rareEnd) * multiplier, common:100 - uncommonEnd};
}
