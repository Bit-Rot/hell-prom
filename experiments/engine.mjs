import {acts, curses, encounters, items, normalizeSettings, partyTraits, relics, rules} from './config.mjs';
import {actLayout, center, thresholds, hash, interiorPath, layouts, makeSchool, sameCell} from './school.mjs';

export const newProfile = () => ({stash: rules.initialStash, wings: 0});
const increment = (values, id, amount) => { values[id] = (values[id] ?? 0) + amount; };
const stat = (run, key) => run.relics.reduce((sum, id) => sum + (relics[id][key] ?? 0), 0) +
  run.curses.reduce((sum, id) => sum + (curses[id][key] ?? 0), 0);
const maxHp = run => rules.hp + stat(run, 'maxHp');
const allowance = run => run.settings.pressure === 'untimed' ? null : run.settings.turns + stat(run, 'turns');
const bellRung = run => run.settings.pressure !== 'untimed' && run.wing.turn >= allowance(run);
const movementLimit = run => run.settings.movement === 'free' ? 0 :
  (run.settings.movement === 'room' ? rules.roomMoves : rules.interiorMoves) + stat(run, 'movement');
const lab = run => makeSchool(run.wing.layout, run.settings.seed, run.act, run.curses.includes('lockdown'), run.settings.equipment === 'purchase', run.settings.map === 'floor');
const visited = (run, id) => run.wing.visited.includes(id);
function revealFrontier(run) {
  if (run.settings.knowledge !== 'adjacent') return;
  for (const {to} of frontier(run, lab(run))) {
    if (!run.wing.scouted.includes(to)) run.wing.scouted.push(to);
  }
}
const visible = (run, id) => visited(run, id) || run.settings.knowledge === 'full' || run.wing.scouted.includes(id);

function freshWing(run, profile) {
  const {settings} = run;
  return {layout: actLayout(settings.layout, run.act), turn: 0,
    charges: settings.knowledge === 'scouting' ? settings.charges + stat(run, 'scouting') +
      Number(profile.wings >= rules.unlockWings) : 0,
    visited: ['lobby'], scouted: [], bosses: [], cleared: ['lobby'], resolved: {}, unlocked: [],
    room: 'lobby', cell: [...center], movement: movementLimit(run)};
}

export function createExpedition(preset, settings, profile = newProfile(), {replay = false, startingScoutingBonus = Number(profile.wings >= rules.unlockWings)} = {}) {
  settings = normalizeSettings(preset, settings);
  const cost = settings.equipment === 'purchase' ? settings.loadout.reduce((sum, id) => sum + items[id].price, 0) : 0;
  if (!replay && cost > profile.stash) throw new Error('The stash cannot cover this loadout.');
  const nextProfile = {...profile, stash: profile.stash - (replay ? 0 : cost)};
  const run = {preset, settings, status: 'playing', pending: null, act: 0, hp: rules.hp, supplies: 0,
    inventory: {}, relics: [], curses: [], draft: [], log: [], startingScoutingBonus, practice: replay,
    metrics: {rooms: 0, movement: 0, revisits: 0, scouts: 0, charges: 0, damage: 0, supplies: 0, banked: 0, missed: 0}};
  for (const item of settings.loadout) increment(run.inventory, item, 1);
  run.wing = freshWing(run, {wings: run.startingScoutingBonus * rules.unlockWings});
  revealFrontier(run);
  return {run, profile: nextProfile};
}

function activeExits(run, school, id) {
  return Object.entries(school[id].exits).filter(([, exit]) => !exit.shortcut || run.wing.unlocked.includes(exit.shortcut));
}

export function shortestRoute(run, school, target, cell) {
  const start = {id: run.wing.room, cell: run.wing.cell, cost: 0, steps: [run.wing.room], cells: [run.wing.cell], trail: [[run.wing.room, run.wing.cell]]};
  if (!run.wing.cleared.includes(target)) return null;
  const mode = run.settings.movement;
  if (mode === 'free') return {...start, id: target, steps: target === start.id ? [target] : [start.id, target]};
  const queue = [start];
  const seen = new Set();
  let best = null;
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();
    if (best && current.cost >= best.cost) break;
    const key = current.id + '/' + current.cell.join();
    if (seen.has(key)) continue;
    seen.add(key);
    if (current.id === target) {
      const path = mode === 'interior' && cell ? interiorPath(school[target], current.cell, cell) : [current.cell];
      if (path && (!best || current.cost + path.length - 1 < best.cost)) {
        best = {...current, cell: path.at(-1), cost: current.cost + path.length - 1,
          cells: [...current.cells, ...path.slice(1)],
          trail: [...current.trail, ...path.slice(1).map(point => [target, point])]};
      }
    }
    for (const [dir, {to}] of activeExits(run, school, current.id)) {
      if (!run.wing.cleared.includes(to)) continue;
      const {cell: threshold, opposite} = thresholds[dir];
      const path = mode === 'interior' ? interiorPath(school[current.id], current.cell, threshold) : [current.cell];
      if (!path) continue;
      const arrival = mode === 'interior' ? thresholds[opposite].cell : center;
      queue.push({id: to, cell: arrival, cost: current.cost + path.length,
        steps: [...current.steps, to], cells: [arrival],
        trail: [...current.trail, ...path.slice(1).map(point => [current.id, point]), [to, arrival]]});
    }
  }
  return best;
}

function isBoss(run, to) { return to === 'bell' || run.wing.bosses.includes(to); }

function frontier(run, school) {
  return run.wing.cleared.flatMap(from => activeExits(run, school, from)
    .filter(([, {to}]) => !visited(run, to))
    .map(([dir, {to}]) => ({id: from + '/' + dir, from, dir, to, boss: isBoss(run, to)})));
}

const closed = run => run.settings.pressure === 'finish' && run.wing.turn >= allowance(run);
const immediate = run => run.settings.pressure === 'immediate' && run.wing.turn >= allowance(run);
function bossAtWill(run, school) {
  return bellRung(run) || !frontier(run, school).some(door => !door.boss);
}

function spread(run, school) {
  if (run.settings.pressure !== 'spreading' || !bellRung(run)) return;
  const overtime = run.wing.turn - allowance(run);
  const remaining = Object.keys(school).filter(id => !visited(run, id) && !isBoss(run, id));
  const reachable = new Set(frontier(run, school).map(door => door.to));
  const order = (a, b) => Number(reachable.has(b)) - Number(reachable.has(a)) || school[a].roll - school[b].roll;
  remaining.sort(order);
  if (overtime === 0 && !reachable.has(remaining[0])) return;
  const quantity = overtime === 0 ? 1 : overtime >= 3 ? remaining.length : Math.ceil(remaining.length / 3);
  const converted = remaining.slice(0, quantity);
  run.wing.bosses.push(...converted);
  if (converted.length) tell(run, converted.length === 1 ? 'The bell marks another room.' : 'The bell spreads through the school.');
}

const tell = (run, message) => { run.log = [message, ...run.log].slice(0, 5); };
function damageCost(run, encounter) {
  const bossBonus = encounter === 'boss' ? stat(run, 'bossDamage') : 0;
  return Math.max(0, encounters[encounter].damage + rules.actDamage * run.act + stat(run, 'damage') + bossBonus - stat(run, 'armor'));
}
const healing = (run, hp) => Math.max(0, hp + stat(run, 'healing'));
function heal(run, hp) {
  const amount = Math.min(healing(run, hp), maxHp(run) - run.hp);
  run.hp += amount;
  tell(run, 'Recovered ' + amount + ' HP.');
}
function giveSupplies(run, supplies) {
  const amount = supplies + stat(run, 'supplies');
  run.supplies += amount;
  run.metrics.supplies += amount;
  tell(run, 'Found ' + amount + ' supplies.');
}

function addRelic(run, room) {
  const available = Object.keys(relics).filter(id => !run.relics.includes(id) &&
    (!relics[id].scouting || run.settings.knowledge === 'scouting') &&
    (!relics[id].movement || run.settings.movement !== 'free'));
  if (available.length === 0) return giveSupplies(run, 4);
  const id = available[room.roll % available.length];
  run.relics.push(id);
  run.wing.movement += relics[id].movement ?? 0;
  if (run.settings.knowledge === 'scouting') run.wing.charges += relics[id].scouting ?? 0;
  tell(run, 'Found ' + relics[id].name + '. ' + relics[id].description);
}

function roomFeatures(run, room) {
  return room.features.filter(feature => feature.options.some(option =>
    optionVisible(run, option) && (run.settings.contents === 'multiple' ||
      option.requirement?.items?.some(id => items[id].exclusive))));
}
function countMissed(run, school) {
  return run.wing.visited.reduce((total, id) => total + roomFeatures(run, school[id])
    .filter(feature => !run.wing.resolved[id]?.includes(feature.id)).length, 0);
}
function death(run, profile, school) {
  const amount = run.settings.death === 'keep' ? run.supplies :
    run.settings.death === 'half' ? Math.floor(run.supplies / 2) : 0;
  profile.stash += amount;
  run.metrics.banked += amount;
  run.metrics.missed += countMissed(run, school);
  run.supplies = 0;
  run.status = 'dead';
  run.pending = null;
  tell(run, 'The expedition ended.');
}
function hurt(run, profile, school, type) {
  const amount = Math.min(damageCost(run, type), run.hp);
  run.hp -= amount;
  run.metrics.damage += amount;
  tell(run, 'The party took ' + amount + ' damage.');
  if (run.hp === 0) death(run, profile, school);
}

function discover(run, room, dir) {
  run.wing.visited.push(room.id);
  run.metrics.rooms += 1;
  run.wing.room = room.id;
  run.wing.cell = run.settings.movement === 'interior' ? thresholds[dir].cell : [...center];
  run.pending = {type: 'entrance', room: room.id};
  tell(run, room.name + ' discovered.');
}

function advanceClock(run) {
  if (allowance(run) !== null) run.wing.turn += 1;
  run.wing.movement = movementLimit(run);
}
function afterTurn(run, school) {
  revealFrontier(run);
  if (immediate(run)) run.pending = {type: 'boss'};
  else spread(run, school);
}

function reveal(run, ids) {
  if (run.settings.knowledge !== 'scouting') return;
  for (const id of ids) {
    if (!visited(run, id) && !run.wing.scouted.includes(id)) run.wing.scouted.push(id);
  }
}

function optionVisible(run, option) {
  return (!option.effects.scoutingReward || run.settings.scoutingRewards !== 'off') &&
    (!option.requirement?.character || run.settings.characters !== 'off') &&
    (!(option.effects.scout || option.effects.adjacent) || run.settings.knowledge === 'scouting');
}

function optionState(run, option) {
  const req = option.requirement;
  if (req?.items) {
    return {choices: req.items.map(id => ({id, name: items[id].name, held: run.inventory[id] ?? 0})),
      allowed: req.items.some(id => run.inventory[id] > 0)};
  }
  if (req?.character) {
    const specific = run.settings.characters === 'specific';
    return {needs: specific ? req.character : req.trait, allowed: specific ?
      run.settings.party.includes(req.character) : partyTraits(run.settings.party).includes(req.trait)};
  }
  return {allowed: true};
}
function describeEffects(run, effects) {
  return [
    effects.supplies && '+' + (effects.supplies + stat(run, 'supplies')) + ' supplies',
    effects.heal && '+' + healing(run, effects.heal) + ' HP',
    effects.item && '+' + effects.amount + ' ' + items[effects.item].name,
    effects.scout && '+' + effects.scout + ' scouting',
    effects.adjacent && 'Reveal nearby rooms',
    effects.shortcut && 'Open an alternate route',
    effects.relic && 'One traversal relic',
  ].filter(Boolean).join(' · ');
}
function useOption(run, school, room, option, item, feature) {
  if (!option || !optionVisible(run, option)) throw new Error('That choice is unavailable.');
  const {allowed, choices} = optionState(run, option);
  if (!allowed || (choices && !choices.some(choice => choice.id === item && choice.held > 0))) {
    throw new Error('That choice needs a party member or tool you have not selected.');
  }
  if (option.turns && (closed(run) || immediate(run))) throw new Error('There is no time left for this interaction.');
  if (choices) increment(run.inventory, item, -1);
  const {effects} = option;
  if (effects.supplies) giveSupplies(run, effects.supplies);
  if (effects.heal) heal(run, effects.heal);
  if (effects.item) increment(run.inventory, effects.item, effects.amount);
  if (effects.scout) run.wing.charges += effects.scout;
  if (effects.adjacent) reveal(run, activeExits(run, school, room.id).map(([, {to}]) => to));
  if (effects.relic) addRelic(run, room);
  if (effects.shortcut) {
    run.wing.unlocked.push(feature.id);
    revealFrontier(run);
  }
  if (option.turns && allowance(run) !== null) advanceClock(run);
  tell(run, option.label + '.');
}

function entranceChoices(room, run) {
  switch (room.entrance) {
    case 'mystery': return room.mystery;
    case 'healing': return [
      {label: 'Treat the party', effects: {heal: encounters.healing.heal}},
      {label: 'Salvage medical supplies', effects: {supplies: 2}},
    ];
    case 'safe': return run.settings.contents === 'single' ?
      [{label: 'Collect supplies', effects: {supplies: 1}}] : [{label: 'Clear the room', effects: {}}];
    default: return [{label: 'Resolve fight', effects: {}}];
  }
}

function roomScoutReward(run, room) {
  const frequency = {off: 0, normal: 2, frequent: 5}[run.settings.scoutingRewards];
  if (run.settings.knowledge !== 'scouting' || room.roll % 10 >= frequency) return null;
  const film = room.roll % 2 === 1;
  return {name: film ? items.film.name : items.battery.name, amount: film ? items.film.charges : 1};
}

function resolveEntrance(run, profile, school, {choice, item}) {
  if (run.pending?.type !== 'entrance') throw new Error('No entrance encounter is waiting.');
  const room = school[run.pending.room];
  const option = entranceChoices(room, run)[choice];
  if (!option) throw new Error('Choose an entrance outcome.');
  const encounter = encounters[room.entrance];
  if (encounter.damage) {
    hurt(run, profile, school, room.entrance);
    if (run.status === 'dead') return;
    giveSupplies(run, encounter.supplies);
    if (encounter.relic) addRelic(run, room);
  } else useOption(run, school, room, option, item);
  const scouting = roomScoutReward(run, room);
  if (scouting) {
    run.wing.charges += scouting.amount;
    tell(run, 'Found ' + scouting.name.toLowerCase() + ' (+' + scouting.amount + ' scouting).');
  }
  run.wing.cleared.push(room.id);
  run.pending = null;
  afterTurn(run, school);
}

function finishBoss(run, profile, school) {
  if (run.pending?.type !== 'boss') throw new Error('No bell encounter is waiting.');
  hurt(run, profile, school, 'boss');
  if (run.status === 'dead') return;
  profile.stash += run.supplies;
  profile.wings += 1;
  run.metrics.banked += run.supplies;
  run.metrics.missed += countMissed(run, school);
  tell(run, 'Banked ' + run.supplies + ' supplies.');
  run.supplies = 0;
  run.pending = null;
  if (run.settings.length === 'wing' || run.act === acts.length - 1) {
    run.status = 'cleared';
    return;
  }
  if (run.settings.modifiers === 'draft') {
    run.draft = Object.keys(curses).filter(id => !run.curses.includes(id) && (curses[id].eligible?.(run.settings) ?? true))
      .sort((a, b) => Number(!!curses[a].reserve) - Number(!!curses[b].reserve) ||
        hash(run.settings.seed + run.act + a) - hash(run.settings.seed + run.act + b)).slice(0, 3);
  }
  run.pending = {type: run.draft.length ? 'draft' : 'transition'};
}
function nextAct(run, curse) {
  if (run.pending?.type === 'draft' && run.draft.includes(curse)) run.curses.push(curse);
  else if (run.pending?.type !== 'transition' || curse) throw new Error('Choose an offered curse.');
  run.act += 1;
  run.hp = Math.min(run.hp, maxHp(run));
  heal(run, rules.recovery);
  run.wing = freshWing(run, {wings: run.startingScoutingBonus * rules.unlockWings});
  revealFrontier(run);
  run.draft = [];
  run.pending = null;
  tell(run, acts[run.act] + ' lies ahead.');
}

function walk(run, route) {
  if (!route || route.cost > run.wing.movement) throw new Error('Move closer or refresh movement.');
  run.metrics.revisits += route.steps.length - 1;
  run.metrics.movement += route.cost;
  run.wing.movement -= route.cost;
  run.wing.room = route.id;
  run.wing.cell = [...route.cell];
}

function doorRoute(run, school, door) {
  return shortestRoute(run, school, door.from, thresholds[door.dir].cell);
}

function scoutingTargets(run, school, door) {
  const ids = run.settings.range === 'adjacent' ?
    activeExits(run, school, door.from).map(([, {to}]) => to) : [door.to];
  return ids.filter(id => !isBoss(run, id) && !visible(run, id));
}
const scoutingCost = run => 1 + stat(run, 'scoutingCost');

export function applyAction(run, profile, action) {
  if (run.status !== 'playing') throw new Error('This expedition has ended.');
  const next = structuredClone(run);
  const account = {...profile};
  const result = () => ({run: next, profile: next.practice ? profile : account});
  const school = lab(next);
  if (next.pending) {
    switch (action.type) {
      case 'resolve': resolveEntrance(next, account, school, action); break;
      case 'resolve-boss': finishBoss(next, account, school); break;
      case 'next-act': nextAct(next, action.curse); break;
      default: throw new Error('Resolve the current encounter first.');
    }
    return result();
  }

  const door = ['enter', 'scout'].includes(action.type) ?
    frontier(next, school).find(destination => destination.id === action.door) : null;
  switch (action.type) {
    case 'enter': {
      if (!door || (closed(next) && !door.boss)) throw new Error('This doorway is closed.');
      if (immediate(next)) throw new Error('The bell has rung.');
      walk(next, doorRoute(next, school, door));
      if (door.boss) next.pending = {type: 'boss', entrance: door.id};
      else {
        advanceClock(next);
        discover(next, school[door.to], thresholds[door.dir].opposite);
      }
      break;
    }
    case 'scout': {
      if (!door || door.boss || closed(next) || next.settings.knowledge !== 'scouting') throw new Error('Scouting is unavailable.');
      const targets = scoutingTargets(next, school, door);
      if (!targets.length) break;
      const cost = scoutingCost(next);
      if (next.wing.charges < cost) throw new Error('Not enough scouting charges.');
      next.wing.charges -= cost;
      next.metrics.scouts += 1;
      next.metrics.charges += cost;
      reveal(next, targets);
      tell(next, targets.length === 1 ? 'Scouted one room.' : 'Scouted ' + targets.length + ' rooms.');
      break;
    }
    case 'move': {
      if (!next.wing.cleared.includes(action.room)) throw new Error('Only cleared rooms are available for travel.');
      walk(next, shortestRoute(next, school, action.room, action.cell));
      break;
    }
    case 'rest': {
      if (!movementLimit(next) || next.wing.movement === movementLimit(next)) throw new Error('Movement is already full.');
      if (next.settings.pressure === 'immediate' && next.wing.turn + 1 === allowance(next) &&
          !action.confirm) throw new Error('Confirm the final exploration turn.');
      advanceClock(next);
      afterTurn(next, school);
      break;
    }
    case 'interact': {
      const id = action.room ?? next.wing.room;
      if (!next.wing.cleared.includes(id) || (next.settings.movement !== 'free' && id !== next.wing.room)) {
        throw new Error('Move to this room before interacting.');
      }
      const room = school[id];
      const feature = roomFeatures(next, room).find(candidate => candidate.id === action.feature);
      if (!feature || !next.wing.cleared.includes(room.id) || next.wing.resolved[room.id]?.includes(feature.id)) {
        throw new Error('This feature cannot be used.');
      }
      if (next.settings.movement === 'interior' && !sameCell(next.wing.cell, feature.at)) {
        throw new Error('Move to this feature to interact.');
      }
      const option = feature.options[action.choice];
      if (option?.turns && next.settings.pressure === 'immediate' && next.wing.turn + 1 === allowance(next) &&
          !action.confirm) throw new Error('Confirm the final exploration turn.');
      useOption(next, school, room, option, action.item, feature);
      (next.wing.resolved[room.id] ??= []).push(feature.id);
      if (option.turns) afterTurn(next, school);
      break;
    }
    case 'item': {
      const item = Object.hasOwn(items, action.item) && items[action.item];
      if (!item || !(next.inventory[action.item] > 0) ||
          !(item.heal || (item.charges && next.settings.knowledge === 'scouting'))) throw new Error('This item cannot be used here.');
      increment(next.inventory, action.item, -1);
      if (item.heal) heal(next, item.heal);
      if (item.charges) next.wing.charges += item.charges;
      tell(next, 'Used ' + item.name + '.');
      break;
    }
    case 'boss':
      if (!bossAtWill(next, school)) throw new Error('Find a boss entrance first.');
      next.pending = {type: 'boss'};
      break;
    default: throw new Error('Unknown experiment action.');
  }
  return result();
}

function encounterView(run, room, boss = false, forceRewards = false) {
  const type = boss ? 'boss' : room.entrance;
  const encounter = encounters[type];
  const scouting = roomScoutReward(run, room);
  const show = forceRewards || !run.curses.includes('fog') || visited(run, room.id);
  return {name: encounter.name, damage: encounter.damage ? damageCost(run, type) : 0,
    reward: show ? (boss ? 'Act completion' : [
      encounter.supplies && (encounter.supplies + stat(run, 'supplies')) + ' supplies',
      encounter.relic && 'one traversal relic',
      scouting && scouting.name + ' (+' + scouting.amount + ' scouting)',
      encounter.heal && 'up to ' + healing(run, encounter.heal) + ' HP or supplies',
      type === 'mystery' && room.mystery.filter(option => optionVisible(run, option))
        .map(option => describeEffects(run, option.effects)).filter(Boolean).join(' / '),
      type === 'safe' && run.settings.contents === 'single' && '1 supply',
    ].filter(Boolean).join(' + ')) : null};
}
function routeView(route, school) {
  return route ? {cost: route.cost, rooms: route.steps.map(id => school[id].name), cells: route.cells, trail: route.trail} : null;
}
function optionsView(run, list) {
  return list.flatMap((option, index) => optionVisible(run, option) ? [{
    index, label: option.label, effects: describeEffects(run, option.effects), turns: allowance(run) === null ? 0 : option.turns ?? 0,
    ...optionState(run, option), ...(option.turns && closed(run) ? {allowed: false, needs: 'more exploration time'} : {}),
  }] : []);
}

// The browser and CLI consume the same redacted state. Hidden destinations are
// referenced by a doorway on a cleared room, so their identifiers stay private.
export function inspectExpedition(run) {
  const school = lab(run);
  const {wing, settings} = run;
  const connections = [];
  for (const id of Object.keys(school).filter(id => visible(run, id))) {
    for (const [dir, {to, shortcut}] of Object.entries(school[id].exits)) {
      if (id >= to || !visible(run, to) || (shortcut && !wing.unlocked.includes(shortcut) && settings.knowledge !== 'full')) continue;
      connections.push({from: id, dir, to, offset: school[id].exits[dir].offset, locked: !!shortcut && !wing.unlocked.includes(shortcut)});
    }
  }
  const rooms = Object.values(school).filter(room => visible(run, room.id)).map(room => ({
    id: room.id, name: room.name, tile: room.tile, rect: room.rect, shape: room.shape,
    state: visited(run, room.id) ? 'visited' : 'scouted', current: room.id === wing.room, boss: isBoss(run, room.id),
    encounter: encounterView(run, room, isBoss(run, room.id)),
    route: routeView(shortestRoute(run, school, room.id), school),
    features: (visited(run, room.id) || settings.knowledge === 'full' || wing.scouted.includes(room.id)) && !isBoss(run, room.id) ?
      roomFeatures(run, room).filter(feature => !wing.resolved[room.id]?.includes(feature.id)).map(feature => ({
        id: feature.id, name: feature.name, at: feature.at, options: optionsView(run, feature.options)
          .map(option => ({...option, ...(!visited(run, room.id) && run.curses.includes('fog') ? {label: 'Examine feature', effects: null} : {})})),
        inRange: wing.cleared.includes(room.id) && (settings.movement === 'free' ||
          (room.id === wing.room && (settings.movement !== 'interior' || sameCell(feature.at, wing.cell)))),
        route: room.id === wing.room || visited(run, room.id) ? routeView(shortestRoute(run, school, room.id, feature.at), school) : null,
      })) : [],
  }));
  const doors = frontier(run, school).map(door => ({
    id: door.id, from: door.from, dir: door.dir, offset: school[door.from].exits[door.dir].offset, to: visible(run, door.to) ? door.to : null,
    label: door.boss ? 'Boss entrance' : visible(run, door.to) ? school[door.to].name : 'Unknown room',
    boss: door.boss, closed: closed(run) && !door.boss, route: routeView(doorRoute(run, school, door), school),
    scouting: settings.knowledge === 'scouting' && !door.boss && !closed(run) &&
      scoutingTargets(run, school, door).length > 0 ? scoutingCost(run) : 0,
  }));
  const pending = run.pending?.type === 'entrance' ? {type: 'entrance', room: school[run.pending.room].name,
    encounter: encounterView(run, school[run.pending.room], false, true),
    choices: optionsView(run, entranceChoices(school[run.pending.room], run))} :
    run.pending?.type === 'boss' ? {type: 'boss', encounter: encounterView(run, school.bell, true)} :
    run.pending?.type === 'draft' ? {type: 'draft', choices: run.draft.map(id => ({
      id, name: curses[id].name, description: curses[id].description,
    }))} : run.pending;
  const current = school[wing.room];
  const grid = settings.movement === 'interior' ? {cell: wing.cell, blocked: current.blocked,
    moves: Array.from({length: 25}, (_, index) => [index % 5, Math.floor(index / 5)])
      .map(cell => ({cell, route: routeView(shortestRoute(run, school, current.id, cell), school)}))} : null;
  return {status: run.status, act: acts[run.act], actNumber: run.act + 1, layout: layouts[wing.layout].name,
    settings, hp: run.hp, maxHp: maxHp(run), supplies: run.supplies, charges: wing.charges,
    inventory: Object.entries(run.inventory).filter(([, amount]) => amount > 0).map(([id, amount]) => ({
      id, amount, name: items[id].name, effect: items[id].effect ?? null,
      usable: !!(items[id].heal || (items[id].charges && settings.knowledge === 'scouting')),
    })),
    relics: run.relics.map(id => relics[id]), curses: run.curses.map(id => ({name: curses[id].name, description: curses[id].description})),
    turn: wing.turn, allowance: allowance(run), movement: wing.movement, movementLimit: movementLimit(run),
    lastTurn: settings.pressure === 'immediate' && wing.turn + 1 === allowance(run),
    bell: bellRung(run), bossDamage: damageCost(run, 'boss'), directBoss: bossAtWill(run, school), rooms, connections, doors,
    current: current.id, grid, pending, log: run.log,
    summary: run.status === 'playing' ? null : {...run.metrics, curses: run.curses.map(id => curses[id].name)},
  };
}
