import {characters, rarityPool} from './content.mjs';
import {ordinaryRelics} from './relics.mjs';
import {gameData} from './game-data.mjs';

export const minPartySize = 2;
export const maxPartySize = 5;
export const validPartySize = size => size >= minPartySize && size <= maxPartySize;
const sharedStarters = gameData.party.sharedDeck;

export const characterTraitTags = Object.freeze([
  'strong','quick','small','hearty','sharp-eyed','dextrous',
  'analytical','curious','composed','empathetic','resourceful',
]);

export const playableCharacters = gameData.characters;
export const pairUnlocks = Object.values(gameData.pairs);

export const playableIds = Object.keys(playableCharacters);
export const unlockCardIds = [...Object.values(playableCharacters).flatMap(character => character.unlocks),
  ...pairUnlocks.flatMap(pair => pair.cards)];

export function partyTraitTags(characterIds = [], roster = playableCharacters) {
  return characterIds.map(id => roster[id]?.traitTag).filter(tag => characterTraitTags.includes(tag));
}

export function normalizeUnlockIds(ids) {
  return Array.isArray(ids) ? unlockCardIds.filter(key => ids.includes(key)) : [];
}

export function normalizeParty(selection, roster = playableCharacters) {
  if (Array.isArray(selection) && validPartySize(selection.length)) {
    const ids = Object.keys(roster).filter(id => selection.includes(id));
    if (ids.length === selection.length) return ids;
  }
  throw new Error(`Choose ${minPartySize}–${maxPartySize} distinct characters`);
}

export function buildRunContent(selection, enabledUnlocks, {roster = playableCharacters, sharedRelics = ordinaryRelics} = {}) {
  if (typeof selection === 'string' && Object.hasOwn(characters,selection)) {
    return {starters:characters[selection].starters, pool:characters[selection].pool, relicPool:[...sharedRelics]};
  }
  const characterIds = normalizeParty(selection,roster);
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
