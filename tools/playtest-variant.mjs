import {normalizeProgression, progressionOptions} from '../progression.mjs';

export const variant = 'hell-prom';
export const statsOptions = progressionOptions;

export function startingStats(settings) {
  for (const [key, value] of Object.entries(settings)) {
    if (!Object.hasOwn(progressionOptions, key) || !progressionOptions[key].steps.includes(value)) {
      throw new Error('Invalid starting stat ' + key + '=' + value);
    }
  }
  return normalizeProgression(settings);
}
