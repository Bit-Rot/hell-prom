import {encounters as retiredEncounters, foes as retiredFoes} from './legacy-encounters.mjs';

export const tiers = ['easy','hard','elite','boss'];
export const startingBuffs = ['capHit','curl','imbalance','minion','plating','ritual','skittish','soar','strengthOnReroll','thorns'];
export const moveEffects = ['allyBlock','allyStrength','clearSoar','frail','heal','taint','vulnerable'];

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

function compileMove(move,path,statuses) {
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
      requireAt(moveEffects.includes(type),where,'unknown effect ' + type);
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

function compileEnemy(enemy,path,statuses) {
  object(enemy,['id','name','portrait','retired','hp','buffs','powers','phase','leader','moves','notes'],path);
  requireAt(!Object.hasOwn(retiredFoes,enemy.id),path,'ID is reserved by a retired enemy');
  string(enemy.name,path + '.name');
  if ('portrait' in enemy) requireAt(typeof enemy.portrait === 'string' &&
    /^assets\/[a-z0-9_./-]+\.(?:webp|png|jpe?g|avif)$/i.test(enemy.portrait) &&
    !enemy.portrait.split('/').some(part => part === '..' || part === '.' || part === ''),path,'invalid portrait path');
  if ('retired' in enemy) requireAt(enemy.retired === true,path,'retired must be true');
  array(enemy.hp,2,2,path + '.hp');
  enemy.hp.forEach((value,index) => integer(value,1,path + '.hp[' + index + ']'));
  requireAt(enemy.hp[0] <= enemy.hp[1],path + '.hp','minimum HP exceeds maximum HP');
  const {id:enemyId,notes,moves,buffs:authoredBuffs,powers:legacyBuffs,...runtime} = enemy;
  requireAt(!Object.hasOwn(enemy,'buffs') || !Object.hasOwn(enemy,'powers'),path,'use buffs for starting buffs');
  const buffs = Object.hasOwn(enemy,'buffs') ? authoredBuffs : legacyBuffs;
  if (buffs !== undefined) {
    object(buffs,startingBuffs,path + '.buffs');
    for (const [buff,value] of Object.entries(buffs)) integer(value,1,path + '.buffs.' + buff);
  }
  for (const field of ['phase','leader']) if (Object.hasOwn(enemy,field)) id(enemy[field],path + '.' + field);
  if (Object.hasOwn(enemy,'notes')) string(enemy.notes,path + '.notes');
  return {...runtime,...(buffs ? {effects:buffs} : {}),moves:Object.values(records(moves,path + '.moves',(move,label) => compileMove(move,label,statuses)))};
}

function compileEncounter(encounter,path) {
  object(encounter,['id','name','retired','act','tier','enemies','notes'],path);
  requireAt(!Object.hasOwn(retiredEncounters,encounter.id),path,'ID is reserved by a retired encounter');
  string(encounter.name,path + '.name');
  if ('retired' in encounter) requireAt(encounter.retired === true,path,'retired must be true');
  requireAt([1,2,3].includes(encounter.act),path + '.act','expected act 1, 2, or 3');
  requireAt([...tiers,'event'].includes(encounter.tier),path + '.tier','unknown encounter tier ' + encounter.tier);
  array(encounter.enemies,1,4,path + '.enemies');
  encounter.enemies.forEach((enemy,index) => id(enemy,path + '.enemies[' + index + ']'));
  if (Object.hasOwn(encounter,'notes')) string(encounter.notes,path + '.notes');
  const {id:encounterId, notes, ...runtime} = encounter;
  return runtime;
}

export function compileEnemies(data, {hasAsset, statuses}) {
  object(data,['schemaVersion','enemies','encounters'],'catalogue');
  requireAt(data.schemaVersion === 1,'schemaVersion','expected version 1');
  const foes = records(data.enemies,'enemies',(enemy,label) => compileEnemy(enemy,label,statuses));
  const encounters = records(data.encounters,'encounters',compileEncounter);
  const known = (value,path,owner) => {
    requireAt(Object.hasOwn(foes,value),path,'unknown enemy ' + value);
    requireAt(owner.retired || !foes[value].retired,path,'active record references retired enemy ' + value);
  };
  for (const enemy of data.enemies) {
    const path = 'enemies.' + enemy.id;
    const portrait = enemy.portrait ?? 'assets/' + enemy.id + '.webp';
    requireAt(hasAsset(portrait),path,'missing portrait ' + portrait);
    if (enemy.leader) {
      known(enemy.leader,path + '.leader',enemy);
      requireAt(enemy.leader !== enemy.id,path + '.leader','an enemy cannot be its own leader');
    }
    if (enemy.phase) known(enemy.phase,path + '.phase',enemy);
    for (const move of enemy.moves) {
      for (const target of move.summon ?? []) known(target,path + '.moves.' + move.id + '.summon',enemy);
    }
  }
  for (const enemy of data.enemies) {
    const phases = new Set([enemy.id]);
    for (let phase = enemy.phase; phase; phase = foes[phase].phase) {
      requireAt(!phases.has(phase),'enemies.' + enemy.id + '.phase','boss forms create a cycle at ' + phase);
      phases.add(phase);
    }
  }
  for (const encounter of data.encounters) {
    for (const enemy of encounter.enemies) known(enemy,'encounters.' + encounter.id + '.enemies',encounter);
  }
  for (const act of [1,2,3]) {
    for (const tier of tiers) requireAt(data.encounters.some(entry => !entry.retired && entry.act === act && entry.tier === tier),
      'encounters','act ' + act + ' needs at least one ' + tier + ' encounter');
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
