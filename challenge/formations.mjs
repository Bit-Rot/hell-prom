import { foes } from '../encounters.mjs';
import { random } from './floor.mjs?v=41';

// Exact Challenge stats, independent of the campaign's HP and attack scaling.
const pattern = (hp, ...moves) => ({ hp: [hp, hp], moves, unscaledAttack: true });
export const profiles = {
  blinkfang: { ...foes.blinkfang, hp: [35, 35] },
  'rivet-ram': pattern(21, { damage: 13 }, { block: 4 }),
  'rime-lantern': pattern(21, { damage: 9, status: { id: 'frozen', count: 1 } }, { damage: 12 }),
  'amber-darter': pattern(8, { damage: 3, times: 2 }),
  'slate-hewn': pattern(13, { damage: 8 }, { damage: 11 }),
  'hearth-sentinel': pattern(16, { damage: 4, times: 2 }),
  'coal-cantor': pattern(9, { strength: 2, effects: [['allyStrength', 2]] }, { damage: 1 }),
};

export const formations = [
  ['blinkfang'],
  ['rivet-ram'],
  ['rime-lantern'],
  ['amber-darter', 'slate-hewn'],
  // The singer acts last so this turn's displayed attack stays accurate.
  ['hearth-sentinel', 'coal-cantor'],
];

export function formationFor(r, kind) {
  if (kind === 'boss') return ['bell-ringer'];
  // Deal one of each per five rooms without consuming any layout, loot or dice rolls.
  const pick = random(r.settings.seed + '/formations/' + r.act);
  let bag = [];
  for (const room of r.rooms) {
    if (room.kind !== 'combat') continue;
    if (!bag.length) bag = [...formations];
    const [enemies] = bag.splice(pick(bag.length), 1);
    if (room.id === r.current) return enemies;
  }
  return formations[0];
}
