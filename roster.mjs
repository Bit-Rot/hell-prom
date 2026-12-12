import {characters, rarityPool} from './content.mjs';
import {ordinaryRelics} from './relics.mjs';

export const partySize = 5;
const sharedStarters = ['strike','strike','strike','defend','defend','defend'];

export const characterTraitTags = Object.freeze([
  'strong','quick','small','hearty','sharp-eyed','dextrous',
  'analytical','curious','composed','empathetic','resourceful',
]);

export const playableCharacters = {
  brock: {
    name:'Brock', archetype:'Block', traitTag:'hearty', icon:'shield', starter:'square-up', relics:[],
    base:['close-the-gap','shield-hook','guarded-cut','shieldbreaker','return-spring','workbench',
      'forge-tongs','set-stance','guardbreak-forge','riposte','copper-shield'],
    unlocks:['brace','quench-plate','shield-bash','shields'],
  },
  candice: {
    name:'Candice', archetype:'Countdown', traitTag:'composed', icon:'split', starter:'wind-up', relics:[],
    base:['fuse-strike','buckler','weight-shift','forged-mantle','pressure-bell','spillover','last-stand'],
    unlocks:['signal-hammer','siege-engine','boulder','echo-gear'],
  },
  max: {
    name:'Max', archetype:'Strength', traitTag:'resourceful', icon:'fist', starter:'warm-up', relics:[],
    base:['bellows-guard','wide-arc','battle-axe','true-edge','hilt-check','sledge-barrage','crystal-sword','jab','uppercut'],
    unlocks:['raking-cut','rapid','flex','angry'],
  },
  felix: {
    name:'Felix', archetype:'Sixes', traitTag:'analytical', icon:'die', starter:'bump', relics:[],
    base:['furnace-guard','hammer','half-moon-charm','whirlwind','layered-plate'],
    unlocks:['follow-through','tempered-edge','scissors','anvil-drop'],
  },
  riley: {
    name:'Riley', archetype:'Rerolls', traitTag:'empathetic', icon:'reroll', starter:'do-over', relics:[],
    base:['slingshot','quick','dash','backstep','catch-tray'],
    unlocks:['safe-roll','second-spark','juggling-ball','flint-wheel'],
  },
};

export const pairUnlocks = [
  {ids:['brock','candice'], cards:['sidewall','anvil-feint','tension-bar','coil-clamp','iron-charge','watchtower']},
  {ids:['brock','max'], cards:['heat-shield','ground-lance','iron-shelter','counterweight','redline']},
  {ids:['brock','felix'], cards:['furnace-pin','hot-rivet','locksmiths-brace']},
  {ids:['brock','riley'], cards:['rivet-jab','sure-footing','salvage-guard','ratchet-guard']},
  {ids:['candice','max'], cards:['piston-engine']},
  {ids:['candice','felix'], cards:['midnight-charm','temper-cycle']},
  {ids:['candice','riley'], cards:['clockwork-clamp','calibration-press','crimp-and-draw','pressure-release']},
  {ids:['max','felix'], cards:['furnace-relay']},
  {ids:['max','riley'], cards:['calibrated-grip']},
  {ids:['felix','riley'], cards:['chisel-burst','loaded-forge']},
];

export const playableIds = Object.keys(playableCharacters);
export const unlockCardIds = [...Object.values(playableCharacters).flatMap(character => character.unlocks),
  ...pairUnlocks.flatMap(pair => pair.cards)];

export function partyTraitTags(characterIds = [], roster = playableCharacters) {
  return characterIds.map(id => roster[id]?.traitTag).filter(tag => characterTraitTags.includes(tag));
}

export function normalizeUnlockIds(ids) {
  return Array.isArray(ids) ? unlockCardIds.filter(key => ids.includes(key)) : [];
}

export function buildRunContent(selection, enabledUnlocks, {roster = playableCharacters, sharedRelics = ordinaryRelics} = {}) {
  if (typeof selection === 'string' && Object.hasOwn(characters,selection)) {
    return {starters:characters[selection].starters, pool:characters[selection].pool, relicPool:[...sharedRelics]};
  }
  if (!Array.isArray(selection) || selection.length !== partySize || new Set(selection).size !== partySize ||
      !selection.every(key => Object.hasOwn(roster,key))) {
    throw new Error('Choose five distinct characters');
  }
  const characterIds = Object.keys(roster).filter(key => selection.includes(key));
  const chosen = characterIds.map(key => roster[key]);
  const unlockIds = normalizeUnlockIds(enabledUnlocks);
  const eligiblePairs = pairUnlocks.filter(pair => pair.ids.every(key => characterIds.includes(key)));
  const cardIds = new Set([
    ...chosen.flatMap(character => character.base),
    ...chosen.flatMap(character => character.unlocks).filter(key => unlockIds.includes(key)),
    ...eligiblePairs.flatMap(pair => pair.cards).filter(key => unlockIds.includes(key)),
  ]);
  return {
    characterIds,
    unlockIds,
    starters:[...sharedStarters,...chosen.map(character => character.starter)],
    pool:rarityPool([...cardIds]),
    relicPool:[...new Set([...sharedRelics,...chosen.flatMap(character => character.relics)])],
  };
}
