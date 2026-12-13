import {statuses} from './statuses.mjs';

import {gameData} from './game-data.mjs';

export const {enemyEffects, obstructions, playerDebuffs} = gameData;

const effectIntentKinds = {
  allyBlock:'block',
  bound:'card-status', curse:'card-status', dampen:'card-status', damageOverTime:'card-status',
  hex:'card-status', infection:'card-status', stealCard:'card-status', taint:'card-status',
  constrict:'debuff', sandpit:'debuff', shrink:'debuff', shrinkAura:'debuff', shrinkHit:'debuff',
  stealDexterity:'debuff', stealGold:'debuff', stealStrength:'debuff',
  clearSoar:null, obstruction:'card-status',
  detonate:'detonate', escape:'escape',
};

export const moveStatuses = move => move.statuses ?? (move.status ? [move.status] : []);

export function intentDetails(move) {
  const groups = {};
  if (move.block) groups.block = 'Gain ' + move.block + ' Block';
  const add = (group,text) => { groups[group] = [groups[group],text].filter(Boolean).join('. '); };
  for (const {id,count} of moveStatuses(move)) {
    const status = statuses[id];
    const kind = status.target === 'card' ? 'card-status' : 'dice-status';
    const target = status.target === 'card' ? (count === 1 ? 'card' : 'cards') : (count === 1 ? 'die' : 'dice');
    add(kind,status.name + ' on ' + count + ' ' + target + ' next turn');
  }
  for (const [effect,amount,detail] of move.effects ?? []) {
    if (effect === 'allyBlock') add('block','Give allies ' + amount + ' Block');
    else if (effect === 'allyStrength') add('buff','Give allies ' + amount + ' Strength');
    else if (effect === 'heal') add('heal','Heal ' + amount + ' HP');
    else if (effect === 'clearSoar') add('land','Land and lose Soaring');
    else if (effect === 'taint') add('card-status','Put ' + amount + ' Debris in your deck');
    else if (effect === 'obstruction') add('card-status','Put ' + amount + ' ' + obstructions[detail][0] + ' in your deck');
    else if (Object.hasOwn(playerDebuffs,effect)) add('debuff','Apply ' + amount + ' ' + playerDebuffs[effect][0]);
    else if (effect === 'dexterity') add('buff','Gain ' + amount + ' Dexterity');
    else if (Object.hasOwn(enemyEffects,effect)) add('buff','Gain ' + amount + ' ' + enemyEffects[effect][0]);
  }
  if (move.summons) {
    const count = move.summons.reduce((total,summon) => total + summon.count,0);
    groups.summon = 'Summon up to ' + count + (count === 1 ? ' enemy' : ' enemies');
  }
  if (move.strength) add('buff','Gain ' + move.strength + ' Strength');
  if (move.weak) add('debuff','Apply ' + move.weak + ' Weak');
  return groups;
}

export function enemyIntentKinds(move) {
  const kinds = new Set();
  if (move.block) kinds.add('block');
  if (move.strength) kinds.add('buff');
  if (move.weak || move.sap) kinds.add('debuff');
  for (const {id} of moveStatuses(move)) kinds.add(statuses[id].target === 'card' ? 'card-status' : 'dice-status');
  for (const [id,amount,detail] of move.effects ?? []) {
    const kind = Object.hasOwn(effectIntentKinds,id) ? effectIntentKinds[id] :
      Object.hasOwn(playerDebuffs,id) ? 'debuff' : 'buff';
    if (id === 'clearSoar' && move.label) kinds.add('land');
    else if (id === 'heal' && move.label) kinds.add('heal');
    else if (kind) kinds.add(kind);
    if ((id === 'intensify' && amount) || (id === 'sandpit' && detail !== 'substituted')) {
      kinds.add('card-status');
    }
  }
  if (move.summon || move.summons) kinds.add('summon');
  if (move.transform) kinds.add('transform');
  return kinds;
}

function checkCondition(game,enemy,condition) {
  const [kind,key] = condition.split(':');
  switch (kind) {
    case 'capacity': return game.battle.enemies.filter(foe => foe.hp > 0).length < 4;
    case 'room': return game.battle.enemies.filter(foe => foe.hp > 0).length < Number(key);
    case 'ally': return game.battle.enemies.some(foe => foe !== enemy && foe.hp > 0 && (!key || foe.key === key));
    case 'underHalf': return 2 * enemy.hp < enemy.maxHp && !enemy.history.includes(key);
    case 'usedLess': return enemy.history.filter(move => move === key).length < 3;
    case 'awake': return !enemy.effects.asleep && !enemy.effects.slumber;
    case 'canSummon': return !enemy.summoned && !enemy.parent && game.battle.enemies.filter(foe => foe.hp > 0).length < 4;
    default: throw new Error('Unrecognized enemy condition ' + condition);
  }
}

export function chooseMove(game,enemy,profile,step) {
  let choice = step;
  while (profile.branches?.[choice]) {
    const branch = profile.branches[choice];
    if (!Array.isArray(branch)) {
      choice = checkCondition(game,enemy,branch.if) ? branch.then : branch.else;
      continue;
    }
    const candidates = branch.filter(([id,weight,limit]) => {
      if (!weight || (limit === 0 && enemy.history.includes(id))) return false;
      return !limit || !enemy.history.slice(-limit).every(move => move === id) || enemy.history.length < limit;
    });
    const options = candidates.length ? candidates : branch;
    let pick = game.battle.aiRng() * options.reduce((sum,[,weight]) => sum + weight,0);
    choice = (options.find(([,weight]) => (pick -= weight) < 0) ?? options.at(-1))[0];
  }
  const index = profile.moves.findIndex(move => move.id === choice);
  if (index < 0) throw new Error('Unknown enemy move ' + enemy.key + '/' + choice);
  return index;
}

export function initializeMove(game,enemy,profile) {
  if (!profile.open) return;
  const aloneNibbit = enemy.key === 'shingle-rat' && game.battle.enemies.length === 1;
  const opener = aloneNibbit ? 'BUTT' :
    Array.isArray(profile.open) ? profile.open[enemy.slot % profile.open.length] : profile.open;
  enemy.next = chooseMove(game,enemy,profile,opener);
}

export function advanceMove(game,enemy,profile,move) {
  if (!profile.open) {
    enemy.next = (enemy.next + 1) % profile.moves.length;
    return;
  }
  enemy.history.push(move.id);
  enemy.next = chooseMove(game,enemy,profile,move.next ?? move.id);
}
