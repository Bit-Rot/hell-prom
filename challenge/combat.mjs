import { trinkets } from './inventory.mjs';
import { bonds } from './bonds.mjs';
import { formationFor, profiles } from './formations.mjs?v=51';
import { cards } from '../content.mjs';
import { gameData } from '../game-data.mjs';
import { content, sourceId, classmates, earned, maxHearts } from './unlocks.mjs?v=70';
import { cardRarityWeights } from '../progression.mjs';
import { enemyIntent, standaloneCombat, combatSnapshot, seededRandom, canUpgrade } from '../game.mjs';
import { applyCombatMove, combatMoves, battleObservation, handIndex } from '../combat-actions.mjs';

// The shared engine looks cards up by key. This run-only curse must never
// enter campaign catalogues, offers, or the classmate gallery.
if (!Object.hasOwn(cards, 'lethargy')) {
  const text = 'Remove this card from your deck.';
  Object.defineProperty(cards, 'lethargy', {
    value: {
      name: 'Lethargy',
      type: 'skill',
      rarity: 'basic',
      slots: ['*'],
      upgradedSlots: ['*'],
      text,
      upgraded: text,
      oncePerBattle: true,
      icon: 'clock',
    },
  });
}
export const eligible = (name) => classmates.includes(name);
const ids = (r) => r.party.map(sourceId);
export const curses = (r) => r.deck?.filter((c) => c.obstruction === 'curse') ?? [];
export function smithable(r, method = 'melt') {
  if (method === 'reforge') return r.deck.filter((c) => !c.obstruction && canUpgrade(c));
  // Shield Bash alone cannot hurt anything without a source of Block.
  const reliable = (c) =>
    !c.obstruction &&
    cards[c.key].type === 'attack' &&
    c.key !== 'shield-bash' &&
    !cards[c.key].oncePerBattle;
  const attacks = r.deck.filter(reliable);
  return r.deck.filter((c) => !reliable(c) || attacks.length > 1);
}
export function addCard(r, key) {
  r.deck.push({ id: ++r.lastCard, key, up: false });
}
export function buildDeck(r) {
  r.deck = [];
  r.lastCard = 0;
  for (const key of content(r).starters) addCard(r, key);
  // Only carry over sample edits that correspond to actual starter copies.
  for (const [name, state] of Object.entries(r.forged ?? {})) {
    const copy = smithable(r, 'reforge').find((c) => cards[c.key].name === name);
    if (copy && state === 'Cursed') copy.obstruction = 'curse';
    if (copy && state === 'Upgraded') copy.up = true;
  }
  delete r.forged;
}

const stream = (r, kind) => [r.settings.seed, kind, r.act, r.current].join('/');
export function offers(r, source, count = 3) {
  const rng = seededRandom(stream(r, source));
  const { pool } = content(r);
  const weights = cardRarityWeights(...gameData.balance.rewards.cardOdds.normal, 0, 0);
  return Array.from({ length: count }, () => {
    const tiers = Object.keys(weights).filter((t) => pool[t].length);
    let roll = rng() * tiers.reduce((n, t) => n + weights[t], 0);
    const tier = tiers.find((t) => (roll -= weights[t]) < 0);
    return pool[tier].splice(Math.floor(rng() * pool[tier].length), 1)[0];
  });
}
export function combatGame(r) {
  const { foe, kind, combat } = r.pending;
  const game = standaloneCombat({
    party: ids(r),
    deck: r.deck,
    hp: r.hp,
    maxHp: r.settings.hp,
    enemies: r.pending.foes ?? [foe],
    profiles,
    kind: kind === 'boss' ? 'boss' : 'normal',
    seed: stream(r, 'combat'),
    saved: combat,
  });
  if (r.deck.some((c) => c.key === 'lethargy')) {
    const resolve = game.resolveCard;
    game.resolveCard = function (hand, ...args) {
      if (hand.key !== 'lethargy') return resolve.call(this, hand, ...args);
      this.deck = this.deck.filter((c) => c.id !== hand.id);
    };
  }
  // The opening snapshot already includes these effects on every subsequent load.
  if (!combat) {
    if(r.equipped) trinkets[r.equipped].open(game);
    for (const name of r.party) if (earned(r, name, maxHearts)) bonds[name].open(game);
  }
  return game;
}
export const foeFor = (kind) => (kind === 'boss' ? 'bell-ringer' : 'blinkfang');
export function beginFight(r, kind, enemies = formationFor(r, kind)) {
  r.pending = { type: 'fight', kind, foe: enemies[0], foes: enemies };
  r.pending.combat = combatSnapshot(combatGame(r));
}
export const moves = (r) => combatMoves(combatGame(r)).map((move) => move.join(':'));
// Human shortcut. The cost comes directly from current HP, even with Block.
export const endFightCost = 6;
export function endFight(game) {
  game.hp -= endFightCost;
  if (!game.clearBattleIfDone()) game.winFight();
}

export function takeMove(game, value) {
  const [action, ...args] = value.split(':');
  if (!applyCombatMove(game, [action, ...args.map(Number)])) throw Error('Invalid combat move.');
}
// One HUD gesture uses the same placement and cast rules as the individual CLI actions.
export function placeAndCast(game, value) {
  const index = handIndex(game, Number(value.split(':')[2]));
  const card = game.battle.hand[index];
  takeMove(game, value);
  // A failed Blind placement can replace the card, and placement damage can end combat.
  // play checks readiness, including partial sockets, Countdown, and alternate costs.
  if (game.phase === 'battle' && game.battle.hand[index] === card && game.play(index)) return card.id;
}

export function preview(card) {
  const spec = cards[card.key];
  if (!spec) return card;
  if (card.obstruction === 'curse')
    return {
      ...card,
      name: 'Cursed · ' + spec.name,
      text: 'Unplayable. Discard at the end of this turn.',
      requirements: [],
    };
  const up = card.up && !card.dampened;
  return {
    ...card,
    name: spec.name,
    text: up ? spec.upgraded : spec.text,
    requirements: up ? spec.upgradedSlots : spec.slots,
  };
}
export function battleView(r) {
  const game = combatGame(r);
  const b = game.battle;
  const view = battleObservation(game);
  for (const e of view.enemies) {
    const enemy = b.enemies.find((other) => other.id === e.id);
    // Illusion can only revive a linked summon. A lone Blinkfang has no summoner.
    if (e.effects.illusion && enemy.parent == null) {
      e.effects = { ...e.effects };
      delete e.effects.illusion;
    }
    const { block, strength, status, statuses } = enemyIntent(enemy, b);
    Object.assign(e.intent, { block, strength, status, statuses });
  }
  return {
    ...view,
    line: b.line,
    hand: view.hand.map((c, i) => c && preview({ ...c, key: b.hand[i].key, up: b.hand[i].up })),
    draw: [...b.draw].sort((a, b) => a.id - b.id),
    discardPile: b.discard,
  };
}
