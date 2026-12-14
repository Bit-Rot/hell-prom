import {cards, events, eventsById} from './content.mjs';
import {bossSchedule, BOSS_TURNS} from './campaign-map.mjs';
import {enemyMoveIds} from './eldritch-catalogue.mjs';
import {deletedEncounterIds, legacyEventIds, legacyMoveIds, legacySlotRules, mergedEnemyForms} from './save-compat.mjs';
import {encounterPools, encounters, enemyHealth, foes} from './encounters.mjs';
import {restoreDialogue} from './dialogue.mjs';
import {sceneCompletedTag} from './dialogue-conditions.mjs';
import {combatDialogue as publishedCombatDialogue, dialogueScenes as publishedScenes} from './dialogue-scenes.mjs';
import {eventId, Game, randomFromState, seededRandom} from './game.mjs';
import {GameplayTags, normalizeTags} from './gameplay-tags.mjs';
import {normalizeProgression} from './progression.mjs';
import {buildRunContent, normalizeUnlockIds} from './roster.mjs';

export const RUN_KEY = 'hell-prom.run';
export const PROFILE_KEY = 'hell-prom.progression';
const STORAGE_MIGRATION_KEY = 'hell-prom.storage-migrated';
const PROFILE_VERSION = 1;
const LEGACY_RUN_VERSION = 1;
const ORIGINAL_PARTY_RUN_VERSION = 2;
const STUDIO_RUN_VERSION = 3;
const PARTY_RUN_VERSION = 4;
const ACTIVE_PHASES = ['map','battle','reward','event','shop','choice','treasure','camp'];
const originalBossTurns = [16,32,48];
const RNG_KEYS = ['rng','enemyRng','shopRng','lootRng','draftRng'];
const savedEncounterIds = [...Object.keys(encounters),...deletedEncounterIds];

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

function restoreStream(saved, items, catalogue, decode = key => key) {
  const decoded = decodeStream(saved,catalogue,decode);
  return {...decoded, items, bag:decoded.bag.filter(key => items.includes(key)),
    last:items.includes(decoded.last) ? decoded.last : undefined};
}

const authoredSlots = hand => {
  if (!hand || hand.obstruction) return null;
  const spec = cards[hand.key];
  return hand.savedSlots ?? (hand.up && !hand.dampened ? spec.upgradedSlots : spec.slots);
};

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
  if (combat) {
    delete combat.aiRng;
    combat.moveIds = battle.enemies.map(enemy => enemyMoveIds[enemy.key]?.[enemy.next] ?? null);
    combat.handRules = battle.hand.map(authoredSlots);
  }
  return JSON.stringify({
    version:game.characterIds ? PARTY_RUN_VERSION : LEGACY_RUN_VERSION,
    state, rngs, dialogueRng:dialogueRng.getState(), encounters:savedEncounters, combat,
    event:eventId(event), eventStream:encodeStream(eventStream,eventId), bossTurns:bossSchedule(game.map),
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

function restoreMergedEnemy(enemy) {
  const forms = mergedEnemyForms.find(forms => forms.some(([key]) => key === enemy.key));
  if (!forms) return false;
  const index = forms.findIndex(([key]) => key === enemy.key);
  const [, , copies = 1] = forms[index];
  const stock = copies > 1 ? enemy.effects.stock ?? 0 : 0;
  // Preserve known health rolls. Use the range minimum for forms this save does not contain.
  const health = (sum,[key,hp,copies = 1]) => sum + copies * enemyHealth(key,hp);
  const usedHealth = forms.slice(0,index).reduce(health,0) + (copies - 1 - stock) * enemy.maxHp;
  const futureHealth = forms.slice(index + 1).reduce(health,0) + stock * enemy.maxHp;
  enemy.maxHp += usedHealth + futureHealth;
  if (enemy.hp > 0 || enemy.form) enemy.hp += futureHealth;
  if (copies > 1) delete enemy.effects.stock;
  enemy.key = forms[0][0];
  return true;
}

export function decodeRun(json, {
  permanentTags, dialogueScenes = publishedScenes, combatDialogue = publishedCombatDialogue,
} = {}) {
  try {
    const saved = JSON.parse(json,decodeCollections);
    if (![ORIGINAL_PARTY_RUN_VERSION,STUDIO_RUN_VERSION,PARTY_RUN_VERSION].includes(saved?.version)) return null;
    const original = saved.version === ORIGINAL_PARTY_RUN_VERSION;
    const decodeEvent = key => eventsById[original ? legacyEventIds[key] : key];
    const {state:{runTags,campConversationsSeen,...state}, rngs, combat} = saved;
    if (!isActiveRun(state) ||
        !Array.isArray(state.characterIds) || !Array.isArray(state.unlockIds) ||
        !Array.isArray(state.deck) || !state.deck.every(card => Object.hasOwn(cards,card.key)) ||
        !Array.isArray(state.map?.tiles) || !(state.bannedCards instanceof Set) ||
        !Array.isArray(state.levelUpRewards) || !state.stats ||
        (['battle','reward','victory'].includes(state.phase) && !combat) ||
        (state.phase === 'choice' && !Array.isArray(state.choice?.options)) ||
        (state.phase === 'shop' && !Array.isArray(state.shop?.options))) return null;
    const schedule = original ? originalBossTurns : saved.bossTurns ?? BOSS_TURNS;
    if (Array.isArray(schedule) && schedule.length === BOSS_TURNS.length &&
        schedule.every((turn,index) => Number.isInteger(turn) && turn > (schedule[index-1] ?? 0)) &&
        schedule.some((turn,index) => turn !== BOSS_TURNS[index])) state.map.bossTurns = schedule;
    const event = decodeEvent(saved.event);
    if (state.phase === 'event' && !event) return null;
    const random = Object.fromEntries(RNG_KEYS.map(key => [key,decodeRandom(rngs[key])]));
    const {moveIds, handRules, powers:legacyCardEffects, ...battleState} = combat ?? {};
    const battle = combat ? {...battleState, cardEffects:battleState.cardEffects ?? legacyCardEffects, aiRng:random.enemyRng} : null;
    if (battle && (!Object.hasOwn(encounters,battle.encounter) ||
        !battle.enemies.every(enemy => Object.hasOwn(foes,enemy.key)) || !(battle.waiting instanceof Set))) return null;
    for (const [index,enemy] of (battle?.enemies ?? []).entries()) {
      enemy.effects ??= enemy.powers;
      delete enemy.powers;
      const previousKey = enemy.key;
      const migrated = saved.version < PARTY_RUN_VERSION && state.phase === 'battle' && restoreMergedEnemy(enemy);
      if (saved.version < PARTY_RUN_VERSION) {
        if (enemy.effects.minion && !enemy.spawned) delete enemy.parent;
        delete enemy.form;
      }
      const ids = enemyMoveIds[enemy.key];
      if (ids) {
        const savedMove = original ? legacyMoveIds[previousKey]?.[enemy.next] : moveIds?.[index];
        const next = ids.indexOf(savedMove);
        enemy.next = next >= 0 ? next : migrated ? 0 : Math.max(0,enemy.next ?? 0) % ids.length;
      } else if (migrated) {
        const spec = foes[enemy.key];
        const savedMove = previousKey === enemy.key ? spec.open : foes[previousKey].moves[enemy.next]?.id;
        const next = spec.moves.findIndex(move => move.id === savedMove);
        enemy.next = next >= 0 ? next : 0;
      }
      const strengthOnReroll = foes[enemy.key].effects?.strengthOnReroll;
      if (strengthOnReroll) enemy.effects.strengthOnReroll = strengthOnReroll;
    }
    for (const [index,hand] of (battle?.hand ?? []).entries()) {
      if (!hand || hand.obstruction) continue;
      const savedSlots = original ?
        legacySlotRules[hand.key]?.[Number(Boolean(hand.up && !hand.dampened))] : handRules?.[index];
      if (savedSlots && JSON.stringify(savedSlots) !== JSON.stringify(authoredSlots(hand))) hand.savedSlots = savedSlots;
    }
    const {starters, ...content} = buildRunContent(state.characterIds,state.unlockIds);
    const game = Object.assign(Object.create(Game.prototype),state,random,content,{
      dialogueScenes,
      combatDialogue,
      dialogueRng:saved.dialogueRng === undefined ? seededRandom(state.map.dropRng + ':dialogue') : decodeRandom(saved.dialogueRng),
      dialogue:state.dialogue ?? null,
      tags:new GameplayTags({runTags:[...normalizeTags(runTags),...normalizeTags(campConversationsSeen).map(sceneCompletedTag)],permanentTags}),
      stats:{...state.stats, infiniteSkips:state.stats.infiniteSkips === true},
      battle,
      event,
      eventStream:restoreStream(saved.eventStream,events,Object.values(eventsById),decodeEvent),
      encounterStreams:encounterPools.map((tiers,act) => Object.fromEntries(
        Object.entries(tiers).map(([tier,items]) => [tier,restoreStream(saved.encounters[act][tier],items,savedEncounterIds)]),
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
