import {normalizeSettings, supportsExperiment} from './config.mjs';
import {newProfile} from './engine.mjs';

export const storageKeys = {
  settings: 'hell-prom.experiments.settings.v1',
  profile: 'hell-prom.experiments.profile.v1',
  run: 'hell-prom.experiments.expedition.v1',
};

function read(key, storage) {
  try { return JSON.parse(storage.getItem(storageKeys[key])); } catch { return null; }
}
function write(key, value, storage) { storage.setItem(storageKeys[key], JSON.stringify(value)); }

export function loadExperiment(storage) {
  const session = read('run', storage);
  const settings = read('settings', storage);
  const saved = read('profile', storage);
  // Expedition actions commit the run and resulting progression together. The
  // separate progression record is also usable if the active run is cleared.
  const profile = session?.profile ?? saved ?? newProfile();
  // Retired experiments cannot resume, but keep progression and the revision for the next save.
  const supported = entry => supportsExperiment(entry?.preset, entry?.settings?.pressure);
  const run = supported(session?.run) ? session.run : null;
  if (run?.preset === 'floor') run.settings.pressure = 'untimed';
  return {settings: supported(settings) ? settings : null, profile, run, revision: session?.revision ?? null};
}

export function storeExperiment(storage, run, profile, expected) {
  const before = read('run', storage)?.revision ?? null;
  if (before !== expected) throw new Error('The expedition changed in another tab. The latest save has been loaded.');
  const revision = String(Date.now()) + '/' + Math.random().toString(36).slice(2);
  write('run', {run, profile, revision}, storage);
  try { write('profile', profile, storage); } catch { /* The committed session includes progression. */ }
  return revision;
}

export function storeSettings(storage, preset, settings) {
  write('settings', {preset, settings}, storage);
}

export function shareUrl(location, preset, settings, startingScoutingBonus) {
  const url = new URL(location);
  const params = new URLSearchParams({preset});
  for (const [key, value] of Object.entries(settings)) params.set(key, Array.isArray(value) ? value.join(',') : value);
  if (startingScoutingBonus !== undefined) params.set('scoutingBonus', startingScoutingBonus);
  url.search = params.toString();
  return url.toString();
}

export function settingsFromUrl(location) {
  const params = new URL(location).searchParams;
  const preset = params.get('preset');
  const values = Object.fromEntries(params);
  if (!supportsExperiment(preset, values.pressure)) return null;
  values.party = (values.party ?? '').split(',').filter(Boolean);
  values.loadout = (values.loadout ?? '').split(',').filter(Boolean);
  const bonus = params.get('scoutingBonus');
  return {preset, settings: normalizeSettings(preset, values),
    ...(['0', '1'].includes(bonus) ? {startingScoutingBonus: Number(bonus)} : {})};
}
