import { enemyIntentKinds, intentDetails } from './enemy-rules.mjs';
import { countdownCost, enemyIntent, slotRules } from './game.mjs';

export const visibleEnemies = (battle) =>
  battle.enemies.filter((enemy) => enemy.hp > 0 || enemy.revive || enemy.fuse || enemy.form);
export const handIndex = (game, cardId) => game.battle.hand.findIndex((card) => card?.id === cardId);

export function combatMoves(game) {
  const moves = [];
  const { dice, enemies, hand, pending, rerolls } = game.battle;
  for (const enemy of enemies) {
    if (enemy.hp > 0) moves.push(['target', enemy.id]);
  }
  if (pending) {
    for (const index of pending.candidates) {
      if (
        hand[index] &&
        (pending.selected.has(index) || pending.max === 1 || pending.selected.size < pending.max)
      )
        moves.push(['discard', hand[index].id]);
    }
    if (pending.kind === 'workbench') {
      if (pending.selected.size) moves.push(['confirm-discard']);
      moves.push(['skip-discard']);
    } else if (pending.selected.size >= pending.min) moves.push(['confirm-discard']);
    return moves;
  }
  for (const [index, card] of hand.entries()) {
    if (!card || card.obstruction) continue;
    if (game.ready(card)) moves.push(['play', card.id]);
    for (const die of dice) {
      for (let socket = -1; socket < card.sockets.length; socket++) {
        if (game.canPlace(die.id, index, socket)) moves.push(['place', die.id, card.id, socket]);
      }
    }
  }
  if (rerolls) moves.push(...dice.map((die) => ['reroll', die.id]));
  moves.push(['end-turn']);
  return moves;
}
export function applyCombatMove(game, [name, value, cardId, socket]) {
  switch (name) {
    case 'place':
      return game.placeDie(value, handIndex(game, cardId), socket);
    case 'reroll':
      return game.reroll(value);
    case 'target':
      return game.targetEnemy(value);
    case 'play':
      return game.play(handIndex(game, value));
    case 'discard':
      return game.toggleDiscard(handIndex(game, value));
    case 'confirm-discard':
      return game.confirmDiscard();
    case 'skip-discard':
      return game.confirmDiscard(true);
    case 'end-turn':
      return game.endTurn();
  }
}
export const deckCard = ({ id, key, up }) => ({ id, key, up });
export const visibleDie = ({ id, value, statuses }) => ({
  id,
  face: statuses.includes('blind') ? null : value,
  statuses,
});

export function battleObservation(game, legacyTrace) {
  const { battle } = game;
  const { encounter, kind, turn, target, block, rerolls, pending } = battle;
  return {
    encounter,
    kind,
    turn,
    target,
    block,
    rerolls,
    rerollFloor: battle.rerollFloor || undefined,
    rerollStrength: battle.rerollStrength || undefined,
    usedSix: battle.hand.some((card) => card?.key === 'follow-through') ? !!battle.usedSix : undefined,
    setStanceReady: battle.hand.some((card) => card?.key === 'set-stance')
      ? !!battle.cardBlockGained
      : undefined,
    player: {
      strength: battle.strength + battle.tempStrength,
      tempStrength: battle.tempStrength || undefined,
      dexterity: battle.dexterity + battle.tempDexterity,
      weak: battle.weak,
      thorns: battle.thorns,
      plating: battle.plating,
      fury: battle.fury,
      reduce: battle.reduce,
      survive: battle.survive,
      [legacyTrace ? 'powers' : 'cardEffects']: battle.cardEffects,
      afflictions: battle.afflictions,
    },
    loose: battle.dice.map(visibleDie),
    drawCount: battle.draw.length,
    discardCount: battle.discard.length,
    exhaustCount: battle.exhaust.length,
    notice: battle.notice,
    enemies: visibleEnemies(battle).map((enemy) => {
      const move = enemyIntent(enemy, battle);
      return {
        id: enemy.id,
        key: enemy.key,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        block: enemy.block,
        strength: enemy.strength,
        weak: enemy.weak,
        vulnerable: enemy.vulnerable,
        poison: enemy.poison,
        [legacyTrace ? 'powers' : 'effects']: enemy.effects,
        intent: {
          damage: move.damage,
          hits: move.times,
          kinds: [...enemyIntentKinds(move)],
          wait: move.wait,
          ...(move.label
            ? {
                label: move.label,
                block: move.block,
                status: move.status,
                ...(move.statuses ? { statuses: move.statuses } : {}),
                details: intentDetails(move),
              }
            : {}),
        },
      };
    }),
    hand: battle.hand.map((card) => {
      if (!card || card.obstruction) return card && { id: card.id, obstruction: card.obstruction };
      return {
        ...deckCard(card),
        dampened: card.dampened,
        statuses: card.statuses,
        ready: game.ready(card),
        charge: card.key === 'lightning-rod' ? (battle.rodCharge.get(card.id) ?? 0) : undefined,
        ratchetBlock: card.key === 'ratchet-guard' ? game.ratchetBlock(card) : undefined,
        castBlockCost: game.castBlockCost(card),
        freeCast: game.freeCast(card),
        slots: slotRules(card).map((rule, index) => ({
          rule,
          remaining: countdownCost(rule) ? game.remaining(card, index) : undefined,
          dice: card.sockets[index].map(visibleDie),
        })),
      };
    }),
    discard: pending && {
      kind: pending.kind,
      min: pending.min,
      max: pending.max,
      selected: [...pending.selected].map((index) => battle.hand[index]?.id),
    },
  };
}
