import {gameData} from './game-data.mjs';

export const {cards, events:eventsById} = gameData;
export const eventIds = Object.keys(eventsById);
export const events = Object.values(eventsById).filter(event => !event.retired);

export function rarityPool(keys) {
  return Object.fromEntries(['common','uncommon','rare'].map(rarity => [
    rarity, keys.filter(key => cards[key].rarity === rarity),
  ]));
}

export const characters = Object.fromEntries(Object.entries(gameData.legacyCharacters)
  .map(([id,{offers,...character}]) => [id,{...character,pool:rarityPool(offers)}]));
export const pool = characters.knight.pool;
