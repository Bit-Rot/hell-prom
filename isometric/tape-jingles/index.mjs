// F2 only. Keep audition IDs stable so a tab can remember its choice across reloads.
import { cues as saws } from './saws.mjs';
import { cues as game } from './tape-cues.mjs';
import { cues as remixes } from './remixes.mjs';

const favorites = ['B4', 'C1', 'B9', 'C2', 'A8', 'A4'];
const all = [...saws, ...game, ...remixes];
const other = cues => cues.filter(cue => !favorites.includes(cue.id));

export const groups = [
  ['Default', [{ id: '100', title: 'Supersaw ±100¢' }]],
  ['Favorites & remixes', favorites.map(id => all.find(cue => cue.id === id))],
  ['Supersaw', other(saws)],
  ['Game sounds', other(game)],
  ['Earlier sweeps', [
    { id: '50', title: 'Supersaw ±50¢', spread: [6, -14, 24, -36, 50] },
    { id: '23', title: 'Supersaw ±23¢', spread: [3, -6.5, 11, -16, 23] },
    { id: '0', title: 'Supersaw unison', spread: [0, 0, 0, 0, 0] },
  ]],
];
