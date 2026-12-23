import { configure, floor, arcane, mundane, rules } from './floor.mjs';
import { names, outcomes, roll } from './dice.mjs';

export const utility = [...mundane, ...arcane];
export const cards = ['Strike', 'Defend', 'Gambit'];
export const labels = {
  entrance: 'Entrance',
  empty: 'Empty room',
  combat: 'Combat',
  boss: 'Boss',
  rest: 'Rest site',
  shop: 'Shop',
  treasure: 'Treasure',
  mystery: 'Mystery',
};
export function lobby(input = {}) {
  const { party = [], loadout = [], ...settings } = input;
  if (
    !Array.isArray(party) ||
    new Set(party).size !== party.length ||
    party.length > 3 ||
    party.some((x) => !names.includes(x))
  )
    throw Error('Choose up to three different characters.');
  if (!Array.isArray(loadout) || loadout.length > 3 || loadout.some((x) => !utility.includes(x)))
    throw Error('Choose up to three utility dice.');
  return {
    version: 1,
    status: 'lobby',
    settings: configure(settings),
    party: [...party],
    utility: [...loadout],
    pending: null,
  };
}
function beginAct(r, act) {
  Object.assign(r, { act, rooms: floor(r.settings, act), current: 0, visited: [0], pending: null });
}
export function threshold(r) {
  const s = rules(r.settings, r.act);
  return Math.max(0, s.threshold - (r.visited.length - 1) * s.reduction);
}
export function doors(r) {
  return Object.entries(r.rooms[r.current].exits).map(([dir, to]) => {
    const boss = r.rooms[to].kind === 'boss',
      seen = r.visited.includes(to);
    return { dir, to, boss, seen, name: boss ? 'Boss door' : seen ? labels[r.rooms[to].kind] : 'Unknown room' };
  });
}
export function encounter(r, kind) {
  const s = rules(r.settings, r.act);
  return {
    kind,
    damage: kind === 'boss' ? s.bossDamage : s.damage,
    foe: kind === 'boss' ? 'bell-ringer' : 'blinkfang',
  };
}
export function resolveCombat(run, fight) {
  return { hp: Math.max(0, run.hp - fight.damage) };
}
export const healing = (r) => Math.ceil(r.settings.hp / 3);
function end(r, status) {
  r.pending = null;
  r.status = status;
}
function result(r, title, message) {
  r.pending = { type: 'result', title, message };
}
function arrive(r, id) {
  r.current = id;
  if (r.visited.includes(id)) return;
  const room = r.rooms[id];
  r.visited.push(id);
  if (room.kind !== 'boss') r.metrics.rooms++;
  if (['boss', 'combat'].includes(room.kind)) r.pending = { type: 'fight', ...encounter(r, room.kind) };
  else if (room.kind !== 'empty') r.pending = { type: room.event ?? room.kind };
}
function check(r, source, details = {}) {
  r.pending = { type: 'check', source, frozen: [], ...details };
}
function accept(r, index) {
  const p = r.pending;
  const { used, name } = outcomes(p)[index];
  const spent = used.map((i) => p.dice[i].index).filter((i) => i != null);
  r.utility = r.utility.filter((_, i) => !spent.includes(i));
  r.metrics.utilitySpent += spent.length;
  r.pending = null;
  if (p.target != null) {
    if (index === 1) {
      r.metrics.sanityLost++;
      if (!--r.sanity) return end(r, 'sanity');
      result(
        r,
        'Lost 1 Sanity die',
        p.source === 'boss' ? 'The door stays closed. Try again or explore more rooms.' : 'The fire goes out.',
      );
    } else if (p.source === 'boss') arrive(r, p.to);
    else result(r, 'Kept your nerve', 'Your Sanity dice are safe.');
  } else if (p.source === 'campfire') {
    if (index === 2) check(r, 'campfire', { target: 3 });
    else if (index === 1) r.pending = { type: 'rest' };
    else restore(r, 'both');
  } else if (p.source === 'forge') {
    result(r, 'Infernal Forge', '[PLACEHOLDER] ' + name + ' · Preview only');
  } else {
    delete r.rooms[r.current].crate;
    result(r, 'Supply crate', index === 2 ? name : '[PLACEHOLDER] ' + name + ' · Tier 1 preview');
  }
}
function restore(r, kind) {
  const before = r.hp,
    count = r.sanity;
  if (kind !== 'sanity') r.hp = Math.min(r.settings.hp, r.hp + healing(r));
  if (kind !== 'hp') r.sanity = Math.min(r.settings.sanity, r.sanity + 1);
  result(r, 'Rested', 'Recovered ' + (r.hp - before) + ' HP and ' + (r.sanity - count) + ' Sanity dice.');
}

export function actions(r) {
  const list = [];
  const add = (type, value) => list.push(value == null ? { type } : { type, value });
  if (r.status === 'lobby') {
    if (r.utility.length < 3) utility.forEach((v) => add('buy', v));
    r.utility.forEach((_, i) => add('remove', i));
    for (const n of names) if (r.party.length < 3 || r.party.includes(n)) add('select', n);
    if (r.party.length === 3) add('start');
    return list;
  }
  if (r.status !== 'playing') return [{ type: 'lobby' }];
  add('abandon');
  const p = r.pending;
  if (!p) {
    for (const d of doors(r)) add('enter', d.dir);
    for (const id of r.visited) if (id !== r.current) add('travel', id);
    if (r.rooms[r.current].crate) add('crate');
  } else
    switch (p.type) {
      case 'check':
        if (!p.dice) {
          add('roll');
          if (['boss', 'crate', 'forge'].includes(p.source)) add('leave');
        } else {
          if (r.luck > 0) {
            if (p.frozen.length < p.dice.length) add('reroll');
            p.dice.forEach((_, i) => {
              if (p.frozen.length < r.settings.freeze || p.frozen.includes(i)) add('freeze', i);
            });
          }
          outcomes(p).forEach(({ used }, i) => {
            if (used) add('accept', i);
          });
        }
        break;
      case 'campfire':
        add('attempt');
        break;
      case 'treasure':
      case 'forge':
        cards.forEach((card) => add('card', card));
        add('leave');
        break;
      case 'rest':
        add('restore', 'hp');
        add('restore', 'sanity');
        break;
      case 'fight':
        add('fight');
        break;
      case 'shop':
      case 'result':
        add('continue');
        break;
    }
  return list;
}
function toggle(items, value) {
  const index = items.indexOf(value);
  if (index >= 0) items.splice(index, 1);
  else items.push(value);
}
export function step(state, action) {
  const { type, value } = action;
  if (!actions(state).some((a) => a.type === type && a.value === value)) throw Error('Action unavailable.');
  const r = structuredClone(state),
    p = r.pending;
  switch (type) {
    case 'buy':
      r.utility.push(value);
      break;
    case 'remove':
      r.utility.splice(value, 1);
      break;
    case 'select':
      toggle(r.party, value);
      break;
    case 'start':
      Object.assign(r, {
        status: 'playing',
        hp: r.settings.hp,
        luck: r.settings.luck,
        sanity: r.settings.sanity,
        rolls: 0,
        metrics: { rooms: 0, utilitySpent: 0, luckSpent: 0, sanityLost: 0, bossAttempts: 0 },
      });
      beginAct(r, 0);
      break;
    case 'enter': {
      const d = doors(r).find((d) => d.dir === value);
      if (d.boss && threshold(r) > 0) check(r, 'boss', { target: threshold(r), to: d.to });
      else {
        if (d.boss) r.metrics.bossAttempts++;
        arrive(r, d.to);
      }
      break;
    }
    case 'travel':
      arrive(r, value);
      break;
    case 'crate':
      check(r, 'crate', r.rooms[r.current].crate);
      break;
    case 'attempt':
      check(r, 'campfire');
      break;
    case 'card':
      if (p.type === 'forge') check(r, 'forge', { card: value });
      else result(r, 'Treasure', '[PLACEHOLDER] ' + value + ' · Preview only');
      break;
    case 'restore':
      restore(r, value);
      break;
    case 'roll':
      if (p.source === 'boss') r.metrics.bossAttempts++;
      roll(r);
      break;
    case 'reroll':
      r.luck--;
      r.metrics.luckSpent++;
      roll(r);
      break;
    case 'freeze':
      toggle(p.frozen, value);
      break;
    case 'accept':
      accept(r, value);
      break;
    case 'fight':
      Object.assign(r, resolveCombat(r, p));
      r.pending = null;
      if (!r.hp) end(r, 'hp');
      else if (p.kind === 'boss') {
        if (r.act === 2) end(r, 'won');
        else beginAct(r, r.act + 1);
      }
      break;
    case 'leave':
    case 'continue':
      r.pending = null;
      break;
    case 'abandon':
      end(r, 'abandoned');
      break;
    case 'lobby':
      return lobby(r.settings);
  }
  return r;
}
export function report(r) {
  const { rooms, rolls, ...visible } = r;
  const list = actions(r);
  if (!rooms) return { ...visible, rooms: [], doors: [], actions: list };
  const known = r.visited.map((id) => {
    const { kind, x, y, exits, crate } = rooms[id];
    return { id, kind, x, y, exits: Object.keys(exits), crate: !!crate };
  });
  const p = r.pending;
  const exits = doors(r).map(({ dir, to, seen, boss, name }) => ({
    id: dir,
    seen,
    boss,
    name,
    ...(seen ? { to } : {}),
  }));
  return {
    ...visible,
    rooms: known,
    doors: exits,
    threshold: threshold(r),
    actions: list,
    ...(p?.type === 'check' ? { outcomes: outcomes(p) } : {}),
  };
}
