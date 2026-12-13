import {cards, events} from './content.mjs';
import {actAt} from './campaign-map.mjs';
import {encounterPools, encounters, foes, legacyEncounterPools} from './encounters.mjs';
import {restoreDialogue} from './dialogue.mjs';
import {combatDialogue as publishedCombatDialogue, dialogueScenes as publishedScenes} from './dialogue-scenes.mjs';
import {Game, randomFromState, seededRandom} from './game.mjs';
import {GameplayTags, normalizeTags} from './gameplay-tags.mjs';
import {normalizeProgression} from './progression.mjs';
import {buildRunContent, normalizeUnlockIds} from './roster.mjs';

export const RUN_KEY = 'hell-prom.run';
export const PROFILE_KEY = 'hell-prom.progression';
const STORAGE_MIGRATION_KEY = 'hell-prom.storage-migrated';
const PROFILE_VERSION = 1;
const LEGACY_RUN_VERSION = 1;
const PARTY_RUN_VERSION = 2;
const ACTIVE_PHASES = ['map','battle','reward','event','shop','choice','treasure','camp'];
const RNG_KEYS = ['rng','enemyRng','shopRng','lootRng','draftRng'];

export function isActiveRun(game) {
  return ACTIVE_PHASES.includes(game?.phase) || (game?.phase === 'victory' && Boolean(game.dialogue));
}

function profileSettings(settings) {
  return {
    ...normalizeProgression(settings),
    unlockIds:normalizeUnlockIds(settings?.unlockIds),
    permanentTags:normalizeTags(settings?.permanentTags),
  };
}

export function encodeProfile(settings) {
  return JSON.stringify({version:PROFILE_VERSION, settings:profileSettings(settings)});
}

export function decodeProfile(json) {
  try {
    const saved = JSON.parse(json);
    return profileSettings(saved?.version === PROFILE_VERSION ? saved.settings : null);
  } catch {
    return profileSettings();
  }
}

export function migrateLegacyProfile(storage) {
  if (storage.getItem(STORAGE_MIGRATION_KEY)) return;
  if (storage.getItem(PROFILE_KEY) === null) {
    const profile = storage.getItem('ember-lite.progression');
    if (profile !== null) {
      storage.setItem(PROFILE_KEY,encodeProfile({...decodeProfile(profile), permanentTags:[]}));
    }
  }
  storage.setItem(STORAGE_MIGRATION_KEY,'1');
}

function encodeCollections(key, value) {
  if (value instanceof Map) return {collection:'Map', entries:[...value]};
  if (value instanceof Set) return {collection:'Set', entries:[...value]};
  return value;
}

function decodeCollections(key, value) {
  if (!Array.isArray(value?.entries)) return value;
  if (value.collection === 'Map' && value.entries.every(entry => Array.isArray(entry))) return new Map(value.entries);
  if (value.collection === 'Set') return new Set(value.entries);
  return value;
}

function encodeStream(stream, encode = item => item) {
  return {bag:stream.bag.map(encode), last:encode(stream.last), rng:stream.rng.getState()};
}

function decodeRandom(state) {
  if (!Number.isInteger(state) || (state | 0) !== state) throw new Error('Invalid random state');
  return randomFromState(state);
}

function decodeStream(stream, items, decode = item => item) {
  const bag = stream.bag.map(decode);
  const last = decode(stream.last);
  if (!bag.every(item => items.includes(item)) || (last !== undefined && !items.includes(last))) {
    throw new Error('Invalid saved encounter bag');
  }
  return {items, bag, last, rng:decodeRandom(stream.rng)};
}

function decodeEncounterStream(saved, items, legacyItems) {
  const decoded = decodeStream(saved,[...items,...legacyItems]);
  return {...decoded, items, bag:decoded.bag.filter(key => items.includes(key)),
    last:items.includes(decoded.last) ? decoded.last : undefined};
}

const eventIndex = event => event === undefined ? undefined : events.indexOf(event);

export function encodeRun(game) {
  const {pool, relicPool, battle, encounterStreams, eventStream, event, tags, dialogueScenes, combatDialogue, dialogueRng, ...state} = game;
  state.runTags = tags.runEntries();
  const rngs = Object.fromEntries(RNG_KEYS.map(key => {
    const random = state[key];
    delete state[key];
    return [key,random.getState()];
  }));
  const savedEncounters = encounterStreams.map(act => Object.fromEntries(
    Object.entries(act).map(([tier,stream]) => [tier,encodeStream(stream)]),
  ));
  const combat = battle ? {...battle} : null;
  if (combat) delete combat.aiRng;
  return JSON.stringify({
    version:game.characterIds ? PARTY_RUN_VERSION : LEGACY_RUN_VERSION,
    state, rngs, dialogueRng:dialogueRng.getState(), encounters:savedEncounters, combat,
    event: eventIndex(event), eventStream:encodeStream(eventStream,eventIndex),
  },encodeCollections);
}

function restoreCardReferences(game) {
  const deck = new Map(game.deck.map(card => [card.id,card]));
  const fromDeck = card => deck.get(card?.id) ?? card;
  if (game.choice && !['new','relic'].includes(game.choice.mode)) {
    game.choice.options = game.choice.options.map(fromDeck);
  }
  if (!game.battle) return;
  for (const pile of ['draw','discard','exerted']) {
    game.battle[pile] = game.battle[pile].map(fromDeck);
  }
  for (const enemy of game.battle.enemies) {
    if (enemy.stolenCard) enemy.stolenCard = fromDeck(enemy.stolenCard);
  }
}

export function decodeRun(json, {
  permanentTags, dialogueScenes = publishedScenes, combatDialogue = publishedCombatDialogue,
} = {}) {
  try {
    const saved = JSON.parse(json,decodeCollections);
    if (saved?.version !== PARTY_RUN_VERSION) return null;
    const {state:{runTags,...state}, rngs, combat} = saved;
    if (!isActiveRun(state) ||
        !Array.isArray(state.characterIds) || !Array.isArray(state.unlockIds) ||
        !Array.isArray(state.deck) || !state.deck.every(card => Object.hasOwn(cards,card.key)) ||
        !Array.isArray(state.map?.tiles) || !(state.bannedCards instanceof Set) ||
        !Array.isArray(state.levelUpRewards) || !state.stats ||
        (['battle','reward','victory'].includes(state.phase) && !combat) ||
        (state.phase === 'choice' && !Array.isArray(state.choice?.options)) ||
        (state.phase === 'shop' && !Array.isArray(state.shop?.options))) return null;
    const storedEvent = events[saved.event];
    const act = actAt(state.map.turn);
    const event = storedEvent?.act && storedEvent.act !== act ? events.find(entry => entry.act === act) : storedEvent;
    if (state.phase === 'event' && !event) return null;
    const random = Object.fromEntries(RNG_KEYS.map(key => [key,decodeRandom(rngs[key])]));
    const battle = combat ? {...combat, aiRng:random.enemyRng} : null;
    if (battle && (!Object.hasOwn(encounters,battle.encounter) ||
        !battle.enemies.every(enemy => Object.hasOwn(foes,enemy.key)) || !(battle.waiting instanceof Set))) return null;
    for (const enemy of battle?.enemies ?? []) {
      const strengthOnReroll = foes[enemy.key].powers?.strengthOnReroll;
      if (strengthOnReroll) enemy.powers.strengthOnReroll = strengthOnReroll;
    }
    const {starters, ...content} = buildRunContent(state.characterIds,state.unlockIds);
    const game = Object.assign(Object.create(Game.prototype),state,random,content,{
      dialogueScenes,
      combatDialogue,
      dialogueRng:saved.dialogueRng === undefined ? seededRandom(state.map.dropRng + ':dialogue') : decodeRandom(saved.dialogueRng),
      dialogue:state.dialogue ?? null,
      campConversationsSeen:Array.isArray(state.campConversationsSeen) ?
        state.campConversationsSeen.filter(id => typeof id === 'string') : undefined,
      tags:new GameplayTags({runTags,permanentTags}),
      stats:{...state.stats, infiniteSkips:state.stats.infiniteSkips === true},
      battle,
      event,
      eventStream:decodeStream(saved.eventStream,events,index => events[index]),
      encounterStreams:encounterPools.map((tiers,act) => Object.fromEntries(
        Object.entries(tiers).map(([tier,items]) => [tier,decodeEncounterStream(saved.encounters[act][tier],items,legacyEncounterPools[act][tier])]),
      )),
    });
    if (game.phase === 'reward' && battle.kind === 'boss') game.rewardRelic = undefined;
    restoreCardReferences(game);
    restoreDialogue(game);
    return isActiveRun(game) ? game : null;
  } catch {
    return null;
  }
}
