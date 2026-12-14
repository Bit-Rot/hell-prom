import {encounters as retiredEncounters, foes as retiredFoes} from './legacy-encounters.mjs';
import {normalizeSceneTag} from './dialogue-conditions.mjs';
import {tagConditionTypes} from './gameplay-tags.mjs';
import {gameData} from './game-data.mjs';
import {deletedEncounterIds} from './save-compat.mjs';

export const tiers = ['easy','hard','elite','boss'];
const passiveBuffs = ['capHit','curl','imbalance','plating','ritual','skittish','soar','strengthOnReroll','thorns'];
export const moveBuffs = ['strength','dexterity',...passiveBuffs];
export const startingEffectTypes = {buff:'Buff',debuff:'Debuff'};
export const startingDebuffs = {
  weak:['Weak','This enemy’s attacks deal 25% less damage.'],
  vulnerable:['Vulnerable','This enemy takes 50% more damage from attacks.'],
  poison:['Poison','At the start of its turn, this enemy loses HP equal to its Poison, then loses one stack.'],
};
export const startingEffectIds = {buff:moveBuffs,debuff:Object.keys(startingDebuffs)};
export const moveTypes = {
  damage:'Damage', block:'Block', buff:'Buff', debuff:'Debuff', cardStatus:'Card status',
  diceStatus:'Dice status', heal:'Heal', obstruction:'Obstruction', land:'Land', summon:'Summon',
};
export const moveDebuffs = ['weak',...Object.keys(gameData.playerDebuffs)];
export const moveObstructions = Object.keys(gameData.obstructions);
const legacyEffects = ['allyBlock','allyStrength','clearSoar','frail','heal','taint','vulnerable'];
const legacyMoveFields = ['damage','times','block','weak','strength','status','summon'];
const hasLegacyEffects = move => legacyMoveFields.some(key => Object.hasOwn(move,key)) ||
  Array.isArray(move.effects) && move.effects.some(Array.isArray);

function requireAt(ok,path,message) {
  if (!ok) throw new Error(path + ': ' + message);
}

function object(value,fields,path) {
  requireAt(value && typeof value === 'object' && !Array.isArray(value),path,'expected an object');
  for (const key of Object.keys(value)) requireAt(fields.includes(key),path + '.' + key,'unknown field');
}

function array(value,min,max,path) {
  requireAt(Array.isArray(value) && value.length >= min && value.length <= max,path,
    Number.isFinite(max) ? 'expected ' + min + ' to ' + max + ' entries' : 'expected at least ' + min + ' entries');
}

function integer(value,min,path) {
  requireAt(Number.isSafeInteger(value) && value >= min,path,'expected an integer of ' + min + ' or more');
}

function string(value,path) {
  requireAt(typeof value === 'string' && value.trim().length,path,'expected nonempty text');
}

function id(value,path) {
  requireAt(typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value),path,
    'expected a lowercase ID such as parish-gutterkite');
}

function records(entries,path,read) {
  array(entries,1,Infinity,path);
  const result = new Map();
  entries.forEach((entry,index) => {
    id(entry?.id,path + '[' + index + '].id');
    const entryPath = path + '.' + entry.id;
    requireAt(!result.has(entry.id),entryPath,'duplicate ID');
    result.set(entry.id,read(entry,entryPath));
  });
  return Object.fromEntries(result);
}

function compileLegacyMove(move,path,statuses) {
  object(move,['id','label','damage','times','block','weak','strength','status','effects','summon','notes'],path);
  string(move.label,path + '.label');
  for (const field of ['damage','times','block','weak','strength']) {
    if (Object.hasOwn(move,field)) integer(move[field],field === 'damage' ? 0 : 1,path + '.' + field);
  }
  if (Object.hasOwn(move,'times')) requireAt(Object.hasOwn(move,'damage'),path + '.times','requires damage');
  if (Object.hasOwn(move,'status')) {
    object(move.status,['id','count'],path + '.status');
    requireAt(typeof move.status.id === 'string' && Object.hasOwn(statuses,move.status.id),
      path + '.status.id','unknown status ' + move.status.id);
    integer(move.status.count,1,path + '.status.count');
  }
  if (Object.hasOwn(move,'effects')) {
    array(move.effects,1,Infinity,path + '.effects');
    move.effects.forEach((effect,index) => {
      const where = path + '.effects[' + index + ']';
      array(effect,2,3,where);
      const [type,amount,detail] = effect;
      requireAt(legacyEffects.includes(type),where,'unknown effect ' + type);
      integer(amount,1,where + '[1]');
      requireAt(type === 'taint' ? detail === 'draw' : effect.length === 2,where,
        type === 'taint' ? 'taint requires "draw" as its third entry' : 'this effect takes two entries');
    });
  }
  if (Object.hasOwn(move,'summon')) {
    array(move.summon,1,Infinity,path + '.summon');
    move.summon.forEach((enemy,index) => id(enemy,path + '.summon[' + index + ']'));
  }
  if (Object.hasOwn(move,'notes')) string(move.notes,path + '.notes');
  const {id:moveId, notes, ...runtime} = move;
  return runtime;
}

export function normalizeEnemyMove(move,statuses = gameData.statuses) {
  if (!move || typeof move !== 'object' || Array.isArray(move)) return move;
  if (!hasLegacyEffects(move)) return {effects:[],...move};
  const {damage,times,block,weak,strength,status,effects = [],summon,...rest} = move;
  if (!Array.isArray(effects) || summon !== undefined && !Array.isArray(summon)) return move;
  const actions = [];
  if (damage !== undefined || times !== undefined) {
    actions.push({type:'damage',amount:damage,...(times === undefined ? {} : {hits:times})});
  }
  if (block !== undefined) actions.push({type:'block',amount:block});
  if (weak !== undefined) actions.push({type:'debuff',id:'weak',amount:weak});
  if (strength !== undefined) actions.push({type:'buff',id:'strength',amount:strength});
  if (status !== undefined) {
    actions.push({type:statuses[status?.id]?.target === 'die' ? 'diceStatus' : 'cardStatus',
      id:status?.id,count:status?.count});
  }
  for (const effect of effects) {
    if (!Array.isArray(effect)) {
      actions.push(effect);
      continue;
    }
    const [type,amount] = effect;
    switch (type) {
      case 'allyBlock': actions.push({type:'block',amount,target:'allies'}); break;
      case 'allyStrength': actions.push({type:'buff',id:'strength',amount,target:'allies'}); break;
      case 'clearSoar': actions.push({type:'land'}); break;
      case 'frail':
      case 'vulnerable': actions.push({type:'debuff',id:type,amount}); break;
      case 'heal': actions.push({type:'heal',amount}); break;
      case 'taint': actions.push({type:'obstruction',id:'debris',count:amount}); break;
      default: actions.push({type,amount});
    }
  }
  if (summon?.length) {
    const [enemy,...alternatives] = summon;
    actions.push({type:'summon',enemy,count:1,...(alternatives.length ? {alternatives} : {})});
  }
  return {...rest,effects:actions};
}

function compileMove(move,path,statuses) {
  if (hasLegacyEffects(move)) return compileLegacyMove(move,path,statuses);
  object(move,['id','label','effects','notes'],path);
  string(move.label,path + '.label');
  if (Object.hasOwn(move,'notes')) string(move.notes,path + '.notes');
  const runtime = {label:move.label};
  const effects = [], queued = [], summons = [];
  const fields = {
    damage:['amount','hits'], block:['amount','target'], buff:['id','amount','target'],
    debuff:['id','amount'], cardStatus:['id','count'], diceStatus:['id','count'],
    heal:['amount'], obstruction:['id','count'], land:[], summon:['enemy','count','alternatives'],
  };
  const add = (key,amount,where) => {
    const total = (runtime[key] ?? 0) + amount;
    integer(total,0,where + '.amount');
    runtime[key] = total;
  };
  const authored = Object.hasOwn(move,'effects') ? move.effects : [];
  array(authored,0,Infinity,path + '.effects');
  authored.forEach((effect,index) => {
    const where = path + '.effects[' + index + ']';
    const type = effect?.type;
    requireAt(Object.hasOwn(moveTypes,type),where,'unknown effect ' + type);
    object(effect,['type',...fields[type]],where);
    if (fields[type].includes('amount')) integer(effect.amount,type === 'damage' ? 0 : 1,where + '.amount');
    if (fields[type].includes('count')) integer(effect.count,1,where + '.count');
    const {id:kind,amount,count,target} = effect;
    switch (type) {
      case 'damage':
        requireAt(runtime.damage === undefined,where,'use one Damage effect and set its Hits');
        runtime.damage = amount;
        if ('hits' in effect) {
          integer(effect.hits,1,where + '.hits');
          runtime.times = effect.hits;
        }
        break;
      case 'block':
        requireAt(target === undefined || ['self','allies'].includes(target),where + '.target','choose Self or Allies');
        if (target === 'allies') effects.push(['allyBlock',amount]);
        else add('block',amount,where);
        break;
      case 'buff':
        requireAt(moveBuffs.includes(kind),where + '.id','unknown buff ' + kind);
        requireAt(target === undefined || target === 'self' || kind === 'strength' && target === 'allies',
          where + '.target','only Strength can target allies');
        if (target === 'allies') effects.push(['allyStrength',amount]);
        else if (kind === 'strength') add('strength',amount,where);
        else effects.push([kind,amount]);
        break;
      case 'debuff':
        requireAt(moveDebuffs.includes(kind),where + '.id','unknown debuff ' + kind);
        if (kind === 'weak') add('weak',amount,where);
        else effects.push([kind,amount]);
        break;
      case 'cardStatus':
      case 'diceStatus': {
        const target = type === 'cardStatus' ? 'card' : 'die';
        requireAt(typeof kind === 'string' && Object.hasOwn(statuses,kind) && statuses[kind].target === target,
          where + '.id','unknown ' + target + ' status ' + kind);
        queued.push({id:kind,count});
        break;
      }
      case 'heal': effects.push(['heal',amount]); break;
      case 'obstruction':
        requireAt(moveObstructions.includes(kind),where + '.id','unknown obstruction ' + kind);
        effects.push(kind === 'debris' ? ['taint',count,'draw'] : ['obstruction',count,kind]);
        break;
      case 'land': effects.push(['clearSoar',1]); break;
      case 'summon': {
        id(effect.enemy,where + '.enemy');
        const alternatives = Object.hasOwn(effect,'alternatives') ? effect.alternatives : [];
        array(alternatives,0,Infinity,where + '.alternatives');
        alternatives.forEach((key,index) => id(key,where + '.alternatives[' + index + ']'));
        summons.push({keys:[effect.enemy,...alternatives],count});
        break;
      }
    }
  });
  if (queued.length === 1) runtime.status = queued[0];
  if (queued.length > 1) runtime.statuses = queued;
  if (effects.length) runtime.effects = effects;
  if (summons.length === 1 && summons[0].count === 1) runtime.summon = summons[0].keys;
  else if (summons.length) runtime.summons = summons;
  return runtime;
}

export function normalizeEnemyRecord(record,statuses = gameData.statuses) {
  if (!record || typeof record !== 'object' || !Array.isArray(record.moves)) return record;
  const enemy = {...record,moves:record.moves.map(move => normalizeEnemyMove(move,statuses))};
  const legacy = ['buffs','powers'].filter(key => Object.hasOwn(enemy,key));
  if (legacy.length === 1 && !Object.hasOwn(enemy,'startingEffects')) {
    const field = legacy[0];
    const buffs = enemy[field];
    if (buffs && typeof buffs === 'object' && !Array.isArray(buffs)) {
      const effects = Object.entries(buffs).map(([id,stacks]) => ({type:'buff',id,stacks}));
      if (effects.length) enemy.startingEffects = effects;
      delete enemy[field];
    }
  }
  delete enemy.leader;
  delete enemy.phase;
  if (Array.isArray(enemy.startingEffects) &&
      enemy.startingEffects.some(effect => effect?.type === 'buff' && effect.id === 'minion')) {
    enemy.minion = true;
    enemy.startingEffects = enemy.startingEffects.filter(effect => effect?.type !== 'buff' || effect.id !== 'minion');
    if (!enemy.startingEffects.length) delete enemy.startingEffects;
  }
  return enemy;
}

function compileStartingEffects(enemy,path) {
  const legacy = ['buffs','powers'].filter(key => Object.hasOwn(enemy,key));
  if (legacy.length) {
    requireAt(legacy.length === 1 && !Object.hasOwn(enemy,'startingEffects'),path,'use startingEffects for starting effects');
    const field = legacy[0];
    const buffs = enemy[field];
    object(buffs,[...passiveBuffs,'minion'],path + '.' + field);
    for (const [buff,stacks] of Object.entries(buffs)) integer(stacks,1,path + '.' + field + '.' + buff);
    return {effects:{...buffs,...(enemy.minion ? {minion:1} : {})}};
  }
  if (!Object.hasOwn(enemy,'startingEffects')) return enemy.minion ? {effects:{minion:1}} : {};
  const effects = enemy.minion ? {minion:1} : {};
  const startingStats = {};
  const rows = enemy.startingEffects;
  array(rows,0,Infinity,path + '.startingEffects');
  for (const [index,row] of rows.entries()) {
    const where = path + '.startingEffects[' + index + ']';
    object(row,['type','id','stacks'],where);
    const {type,id,stacks} = row;
    requireAt(Object.hasOwn(startingEffectIds,type),where + '.type','choose Buff or Debuff');
    requireAt(startingEffectIds[type].includes(id),where + '.id','unknown starting ' + type + ' ' + id);
    integer(stacks,1,where + '.stacks');
    const target = passiveBuffs.includes(id) ? effects : startingStats;
    requireAt(!Object.hasOwn(target,id),where + '.id','duplicate starting effect ' + id);
    target[id] = stacks;
  }
  return {...(Object.keys(effects).length ? {effects} : {}),...(Object.keys(startingStats).length ? {startingStats} : {})};
}

function compileEnemy(enemy,path,statuses) {
  object(enemy,['id','name','portrait','retired','hp','startingEffects','buffs','powers','minion','moves','notes'],path);
  requireAt(!Object.hasOwn(retiredFoes,enemy.id),path,'ID is reserved by a retired enemy');
  string(enemy.name,path + '.name');
  if ('portrait' in enemy) requireAt(typeof enemy.portrait === 'string' &&
    /^assets\/[a-z0-9_./-]+\.(?:webp|png|jpe?g|avif)$/i.test(enemy.portrait) &&
    !enemy.portrait.split('/').some(part => part === '..' || part === '.' || part === ''),path,'invalid portrait path');
  if ('retired' in enemy) requireAt(enemy.retired === true,path,'retired must be true');
  array(enemy.hp,2,2,path + '.hp');
  enemy.hp.forEach((value,index) => integer(value,1,path + '.hp[' + index + ']'));
  requireAt(enemy.hp[0] <= enemy.hp[1],path + '.hp','minimum HP exceeds maximum HP');
  const {id:enemyId,notes,moves,buffs,powers,minion,startingEffects,...runtime} = enemy;
  if ('minion' in enemy) requireAt(typeof minion === 'boolean',path + '.minion','expected a checkbox value');
  if (Object.hasOwn(enemy,'notes')) string(enemy.notes,path + '.notes');
  return {...runtime,...compileStartingEffects(enemy,path),moves:Object.values(records(moves,path + '.moves',(move,label) => compileMove(move,label,statuses)))};
}

function compileEncounter(encounter,path) {
  object(encounter,['id','name','retired','act','tier','enemies','when','grantRunTags','notes'],path);
  requireAt(!Object.hasOwn(retiredEncounters,encounter.id),path,'ID is reserved by a retired encounter');
  requireAt(!deletedEncounterIds.has(encounter.id),path,'ID is reserved by a deleted encounter');
  string(encounter.name,path + '.name');
  if ('retired' in encounter) requireAt(encounter.retired === true,path,'retired must be true');
  requireAt([1,2,3].includes(encounter.act),path + '.act','expected act 1, 2, or 3');
  requireAt([...tiers,'event'].includes(encounter.tier),path + '.tier','unknown encounter tier ' + encounter.tier);
  array(encounter.enemies,1,4,path + '.enemies');
  encounter.enemies.forEach((enemy,index) => id(enemy,path + '.enemies[' + index + ']'));
  if (Object.hasOwn(encounter,'notes')) string(encounter.notes,path + '.notes');
  const {id:encounterId,notes,when,grantRunTags,...runtime} = encounter;
  if ('when' in encounter) {
    array(when,0,Infinity,path + '.when');
    runtime.when = when.map((condition,index) => {
      const where = path + '.when[' + index + ']';
      object(condition,Object.keys(tagConditionTypes),where);
      const entries = Object.entries(condition);
      requireAt(entries.length === 1,where,'choose exactly one tag condition');
      const [[kind,tag]] = entries;
      string(tag,where + '.' + kind);
      return {[kind]:normalizeSceneTag(tag.trim())};
    });
  }
  if ('grantRunTags' in encounter) {
    array(grantRunTags,0,Infinity,path + '.grantRunTags');
    runtime.grantRunTags = grantRunTags.map((tag,index) => {
      string(tag,path + '.grantRunTags[' + index + ']');
      return normalizeSceneTag(tag.trim());
    });
    requireAt(new Set(runtime.grantRunTags).size === runtime.grantRunTags.length,path + '.grantRunTags','duplicate tag');
  }
  return runtime;
}

export function compileEnemies(data, {hasAsset, statuses}) {
  object(data,['schemaVersion','enemies','encounters'],'catalogue');
  requireAt(data.schemaVersion === 1,'schemaVersion','expected version 1');
  const foes = records(data.enemies,'enemies',(enemy,label) => compileEnemy(enemy,label,statuses));
  const encounters = records(data.encounters,'encounters',compileEncounter);
  const known = (value,path,owner) => {
    requireAt(Object.hasOwn(foes,value),path,'unknown enemy ' + value);
    requireAt(owner.retired || !foes[value].retired,path,'active record references disabled enemy ' + value);
  };
  for (const enemy of data.enemies) {
    const path = 'enemies.' + enemy.id;
    const portrait = enemy.portrait ?? 'assets/' + enemy.id + '.webp';
    requireAt(hasAsset(portrait),path,'missing portrait ' + portrait);
    for (const [index,move] of enemy.moves.entries()) {
      const runtime = foes[enemy.id].moves[index];
      const targets = runtime.summon ?? runtime.summons?.flatMap(group => group.keys) ?? [];
      for (const target of targets) known(target,path + '.moves.' + move.id + '.summon',enemy);
    }
  }
  for (const encounter of data.encounters) {
    for (const enemy of encounter.enemies) known(enemy,'encounters.' + encounter.id + '.enemies',encounter);
  }
  for (const act of [1,2,3]) {
    for (const tier of tiers) requireAt(Object.values(encounters).some(entry =>
      !entry.retired && entry.act === act && entry.tier === tier && !entry.when?.length),
      'encounters','act ' + act + ' needs at least one enabled ' + (tier === 'easy' ? 'normal' : tier) +
        ' encounter without tag conditions');
  }
  const moveIds = Object.fromEntries(data.enemies.map(enemy => [enemy.id,enemy.moves.map(move => move.id)]));
  return {foes,encounters,moveIds};
}

function inline(value) {
  if (Array.isArray(value)) return '[' + value.map(inline).join(', ') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.entries(value).map(([key,item]) => JSON.stringify(key) + ': ' + inline(item)).join(', ') + '}';
  }
  return JSON.stringify(value);
}

function renderTable(name,entries) {
  const lines = ['export const ' + name + ' = {'];
  for (const [id,entry] of Object.entries(entries)) {
    lines.push('  ' + JSON.stringify(id) + ': {');
    for (const [key,value] of Object.entries(entry)) {
      if (key === 'moves') lines.push('    moves: [',...value.map(move => '      ' + inline(move) + ','),'    ],');
      else lines.push('    ' + key + ': ' + inline(value) + ',');
    }
    lines.push('  },');
  }
  return [...lines,'};',''].join('\n');
}

export function renderCatalogue({foes,encounters,moveIds}) {
  return '// Generated from content/enemies.json by tools/build-enemies.mjs.\n' +
    '// Original three-act catalogue. Damage and HP use the final, displayed units.\n' +
    renderTable('eldritchFoes',foes) + '\n' + renderTable('eldritchEncounters',encounters) + '\n' +
    'export const enemyMoveIds = ' + inline(moveIds) + ';\n';
}
