import { Expedition } from './expedition.mjs';
import { restoreExploration } from './tape-layout.mjs';
import { banks, musicSequence } from './tape-fixtures.mjs';

// Progress is local to a continuous visit to the rehearsal room. Derive the
// states from the same switch positions the students demonstrate on tape.
const masks = [7];
for (const bank of musicSequence) masks.push(masks.at(-1) ^ (1 << banks.indexOf(bank)));
export function musicPuzzle() {
  let index = 0;
  return {
    reset() { index = 0; },
    flip(id, lights) {
      const bit = banks.findIndex(b => b.id === id);
      if (bit < 0) return false;
      const mask = banks.reduce((n, b, i) => lights[b.id] ? n | (1 << i) : n, 0);
      if (mask !== masks[index + 1] || (mask ^ (1 << bit)) !== masks[index]) index = 0;
      else index++;
      if (index !== musicSequence.length) return false;
      index = 0;
      return true;
    },
  };
}

export const entrances = {
  rehearsal: { room: 'mosaic', portal: [-10.8, 2], spawn: [-10.5, 4.1] },
};
const size = 24.5 / 8;
export const rooms = {
  mosaic: {
    name: '', template: 'hall', decor: 'mosaic', rect: [-size / 2, -size / 2, size, size],
    fixed: true, kind: 'safe', features: [], switchAt: [-12, 1.55, -5],
    exits: { n: { offset: .62, locked: true } },
  },
};

export function startVisit(entrance, origin) {
  const { room } = entrances[entrance];
  return { entrance, origin, room, lights: { [room]: true } };
}

// A local map for Stage. The expedition in the save remains the school,
// including its actual wing, seed, pending events and every run resource.
export function visitMap(game, visit, explored) {
  const wing = {
    layout: 'fixed', room: visit.room, movement: 0, cell: [2, 2], visited: [visit.room],
    cleared: [visit.room], scouted: [], unlocked: [], resolved: {},
  };
  const run = {
    settings: { ...game.s, movement: 'free', knowledge: 'adjacent', seed: 'fixed' },
    metrics: { movement: 0, revisits: 0 },
    act: 0, status: 'playing', wing, curses: [], relics: [], pending: null,
  };
  const map = new Expedition(run, {}, { fixed: { localDoors: true, plan: rooms } });
  map.visit = visit;
  restoreExploration(map, explored);
  const entry = entrances[visit.entrance];
  if (entry.room === visit.room) map.portal = entry.portal;
  return map;
}
