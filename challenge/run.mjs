import { inventory, numeric, tune, totals, rollAttributes } from './variants.mjs?v=71';
import {
  balance,
  pay,
  offerLoot,
  take,
  count,
  provisionStock,
  settle,
  depart,
  dropLoot,
  inventoryActions,
  manage,
  bill,
  trinkets,
} from './inventory.mjs?v=73';
import { afflictions, afflict, afflicted, purify, resolveAfflictions } from './afflictions.mjs?v=70';
import { features, mysteries, encounters, cinderSites, boothServices } from './encounters.mjs?v=66';
import { simulateCinder } from './simulation.mjs?v=61';
import { distances, migrateWeights } from './floor.mjs?v=61';
import {
  cost,
  affordable,
  previousRewards,
  hearts,
  maxHearts,
  has,
  available,
  capacity,
  offered,
  normalizeUnlocks,
  classmates,
  relevant,
  sanityLimit,
  tier,
} from './unlocks.mjs?v=70';
import { cards } from '../content.mjs';
import { combatSnapshot } from '../game.mjs';
import {
  eligible,
  smithable,
  curses,
  buildDeck,
  addCard,
  offers,
  combatGame,
  beginFight,
  moves,
  takeMove,
  battleView,
  preview,
} from './combat.mjs?v=70';
import { configure, defaults, floor, arcane, mundane, rules, route, random } from './floor.mjs?v=61';
import {
  names,
  checkOptions,
  unavailable,
  character,
  roll,
  autoSlot,
  singleRoll,
  pool,
  die,
  utilityDie,
  pairs,
  sanityDie,
  hudDice,
  matches,
  locked,
  socketOf,
  place,
} from './dice.mjs?v=71';

export const utility = [...mundane, ...arcane];
export const saveVersion = 18;
export const giftPrice = 5;
function relationships() {
  return {
    cinder: 0,
    gifts: 0,
    bossEssence: 0,
    lifetimeEssence: 0,
    hearts: {},
    alternate: {},
    legacyRewards: [],
  };
}
function awardBoss(r) {
  r.bossEssence++;
  r.lifetimeEssence++;
}
export function recipients(r) {
  const canGive =
    r.status === 'playing' ? !r.pending && !r.loot?.length : r.status === 'lobby' && r.simulatedGift;
  return r.gifts && canGive ? r.party.filter((n) => hearts(r, n) < maxHearts) : [];
}
const vendorPrices = [1, 3, 5];
// Align each dual die with its two single-symbol counterparts in the vendor grid.
const vendorPairs = pairs.map((pair) => pair.split('/'));
const singles = vendorPairs.flat();
const duals = vendorPairs.map(([first]) => first);
export const simulations = {
  win: 'Successful run',
  'death-3': 'Die at the Act III boss',
  'death-2': 'Die at the Act II boss',
  'death-1': 'Die at the Act I boss',
};
const startingFractals = 2;
export const shopDice = ['Hammer', 'Fire', 'Heal'];
export const dieCost = 15;
export const cleanseCost = 15;
// Upgrades expand the lobby selection. The traveling shop only sells the highest tier.
export function diceOffers(r) {
  if (r.mode) return [];
  const shop = r.pending?.type === 'shop';
  const highest = tier(r, 'utility');
  const space = r.utility.length < capacity(r);
  const offer = (label, level, cost) => {
    // Preserve single-symbol purchase IDs for Tier 1 and the traveling shop.
    const value = shop || level === 1 ? label : level + ':' + label;
    return {
      value,
      level,
      cost,
      available: space && (shop ? r.silver : r.fractals) >= cost,
      die: die('utility', label, 'stock-' + value, level),
    };
  };
  if (shop) return r.pending.diceStock.map((label) => offer(label, highest, dieCost));
  return vendorPrices.slice(0, highest).flatMap((cost, index) => {
    const level = index + 1;
    const labels = level === 3 ? duals : singles;
    return labels.map((label) => offer(label, level, cost));
  });
}
function shop(r, old) {
  const priceRoll = random(r.settings.seed + '/shop/' + r.act + '/' + r.current);
  const count = old?.offers?.length || (has(r, 'shop-stock') ? 4 : 3);
  const discount = has(r, 'shop-discount')
    ? random(r.settings.seed + '/sale/' + r.act + '/' + r.current)(count)
    : -1;
  const stock = offers(r, 'shop-cards', count).map((key, i) => {
    const cost = 50 + priceRoll(26),
      saved = old?.offers?.[i];
    const sale = i === discount ? { original: cost } : {};
    return {
      key,
      name: cards[key].name,
      ...sale,
      cost: saved?.cost ?? (sale.original ? Math.floor(cost / 2) : cost),
      sold: !!saved?.sold,
    };
  });
  return {
    type: 'shop',
    offers: stock,
    ...(r.bag
      ? { provisions: provisionStock(r) }
      : r.mode
        ? {}
        : {
            diceStock: tier(r, 'utility') === 3 ? ['Hammer', 'Rope', 'Heal'] : shopDice,
            dieCost,
          }),
    ...(has(r, 'shop-cleanse') ? { cleanseCost } : {}),
  };
}
export const labels = {
  entrance: 'Entrance',
  empty: 'Empty room',
  combat: 'Combat',
  boss: 'Boss',
  shop: 'Shop',
  mystery: 'Mystery',
};
export function lobby(input = {}) {
  const { party = [], loadout = [], unlocks: ids = [], mode, ...settings } = input;
  if (mode) {
    tune(mode, settings);
    if (loadout.length) throw Error('Utility dice are unavailable.');
  }
  const unlocked = mode
    ? ['shop', ...classmates.slice(3).map((n) => 'join-' + n), ...ids.filter((id) => relevant(mode, id))]
    : ids;
  const progress = { unlocks: normalizeUnlocks(unlocked) };
  settings.sanity ??= sanityLimit(progress);
  if (
    !Array.isArray(party) ||
    new Set(party).size !== party.length ||
    party.length > 3 ||
    party.some((x) => !available(progress, x))
  )
    throw Error('Choose up to three different characters.');
  if (
    !Array.isArray(loadout) ||
    loadout.length > capacity(progress) ||
    loadout.some((x) => !utility.includes(x))
  )
    throw Error('Invalid Utility Die loadout.');
  return {
    version: saveVersion,
    ...progress,
    ...relationships(),
    plots: progress.unlocks.filter((id) => id.startsWith('plot-')).map(() => null),
    resources: {},
    ...(mode ? { mode } : {}),
    ...(mode === inventory ? { bag: [], loot: [], bank: 0, collection: [], equipped: null } : { silver: 0 }),
    nextUtility: loadout.length,
    fractals: startingFractals,
    status: 'lobby',
    settings: configure(settings),
    party: [...party],
    utility: loadout.map((label, i) => utilityDie(progress, label, 'utility-' + i)),
    pending: null,
  };
}
export function restart(r, settings = r.settings) {
  const fresh = lobby({
    ...settings,
    mode: r.mode,
    ...(r.legacyRun ? { sanity: sanityLimit(r) } : {}),
    unlocks: r.unlocks,
  });
  for (const key of Object.keys(relationships())) fresh[key] = structuredClone(r[key]);
  if (r.bag) Object.assign(fresh, { bank: r.bank, collection: [...r.collection] });
  fresh.fractals = r.fractals;
  fresh.plots = structuredClone(r.plots);
  return fresh;
}
export function resumeSave(r) {
  if (
    ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, saveVersion].includes(r.version) ||
    !['lobby', 'playing', 'hp', 'sanity', 'abandoned', 'won', ...(r.bag ? ['returned'] : [])].includes(
      r.status,
    )
  )
    throw Error('Unknown save format.');
  // Saves from before manual loot placement used the array index as the slot.
  r.bag?.forEach((stack, index) => (stack.slot ??= index));
  // Retire the old room feature without resolving or charging for a practice roll.
  if (r.rooms) {
    delete r.rooms[0].dummy;
    if (r.pending?.source === 'dummy') r.pending = null;
    delete r.practiceRolls;
  }
  if (r.version < 17) {
    Object.assign(r, relationships());
    if (r.version === 16) {
      r.legacyRewards = previousRewards(r.unlocks);
      r.unlocks = normalizeUnlocks(r.unlocks);
    }
  }
  if (r.version < 16) {
    r.unlocks = [];
    r.plots = [];
    if (r.status === 'lobby') {
      r.party = r.party.filter((n) => available(r, n));
      r.settings.sanity = 2;
    } else {
      // Preserve the active expedition. Its original party and rolls can finish.
      r.legacyRun = true;
    }
  }
  if (r.version < 7) {
    for (const layer of [r.settings, ...r.settings.acts]) {
      if (layer.crates != null) {
        layer.hallucinations =
          layer === r.settings && layer.crates === 3 ? defaults.hallucinations : layer.crates;
        delete layer.crates;
      }
    }
    r.settings = configure(r.settings);
    r.fractals = r.supplies ?? r.fractals ?? startingFractals;
    r.silver = r.gold ?? r.silver ?? 0;
    delete r.supplies;
    delete r.gold;
    if (r.pending) delete r.pending.gold;
  } else r.settings = configure(r.settings);
  if (r.status !== 'lobby' && !r.rooms?.[r.current]) throw Error('Missing floor.');
  if (r.version === 1) {
    r.utility = r.utility.map((label, i) => die('utility', label, 'utility-' + i));
    if (r.rooms) {
      r.sanity = Array.from({ length: r.sanity }, (_, i) => sanityDie(i));
      for (const room of r.rooms) {
        room.w = room.h = 1;
        room.offsets = Object.fromEntries(Object.keys(room.exits).map((d) => [d, 0.5]));
      }
      if (r.pending?.dice) {
        const dice =
          r.pending.target != null
            ? r.sanity
            : [...r.party.map((name) => ({ id: 'character-' + name })), ...r.utility];
        r.pending.dice.forEach((roll, i) => (roll.id = dice[i].id));
      }
    }
  }
  if (r.version < 3) {
    // Free purchases made before this version are grandfathered in.
    r.fractals = startingFractals;
    r.version = 3;
  }
  if (r.version < 4) {
    r.resources = {};
    for (const room of r.rooms ?? []) {
      if (room.kind !== 'rest') continue;
      room.kind = 'empty';
      // An old mandatory rest already resolved on any prior visit.
      if (!r.visited.includes(room.id)) room.rest = true;
      else if (room.id === r.current && r.pending?.type === 'rest') {
        room.rest = true;
        r.pending.source = 'bed';
      }
    }
    if (r.pending?.type === 'result' && ['Supply crate', 'Rested'].includes(r.pending.title))
      r.pending = null;
    r.version = 4;
  }
  if (r.version < 5) {
    r.silver = 0;
    // Old saves can have holes after consuming a particular utility copy.
    r.nextUtility = Math.max(0, ...r.utility.map((d) => Number(d.id.split('-')[1]) + 1));
    for (const room of r.rooms ?? []) {
      if (room.kind !== 'treasure') continue;
      room.kind = 'empty';
      if (!r.visited.includes(room.id) || (r.current === room.id && r.pending?.type === 'treasure'))
        room.treasure = true;
    }

    if (r.pending?.type === 'result' && r.pending.title === 'Treasure') r.pending = null;
    r.version = 5;
  }
  if (r.version < 6) {
    // Apply the old default's replacement only to future runs. Preserve
    // this run's remaining Luck and every face the player has already rolled.
    if (r.settings.luck === 6) r.settings.luck = defaults.luck;
    for (const d of r.utility) {
      d.faces = die('utility', d.label, d.id).faces;
      const rolled = r.pending?.dice?.find((item) => item.id === d.id);
      if (rolled && d.faces[rolled.face] !== rolled.value) rolled.face = d.faces.indexOf(rolled.value);
    }
    r.version = 6;
  }
  if (r.version < 7) {
    if (r.pending?.source === 'crate') r.pending.source = 'hallucination';
    if (r.rooms) {
      const generated = floor(r.settings, r.act);
      for (const room of r.rooms) {
        if (room.crate || (!r.visited.includes(room.id) && generated[room.id]?.hallucination))
          room.hallucination = true;
        delete room.crate;
        if (generated[room.id]?.silverPile) room.silverPile = generated[room.id].silverPile;
      }
    }
    r.version = 7;
  }
  if (r.version < 8) {
    // Pre-v8 active runs didn't record which dice came from the shop.
    // Lobby dice are all vendor stock.
    if (r.status === 'lobby') r.utility = r.utility.map((d) => die('utility', d.label, d.id));
    if (r.metrics) {
      r.metrics.utilityUsed = r.metrics.utilitySpent ?? 0;
      delete r.metrics.utilitySpent;
    }
  }
  if (r.version < 10) {
    r.version = 10;
    if (r.status === 'lobby') r.party = r.party.filter(eligible);
    if (r.status === 'playing') prepareDeck(r);
  }
  if (r.version < 13) {
    // Put unfinished pickup checks back on the map. Keep the player's dice
    // and balances intact, and never regenerate already claimed pickups.
    for (const room of r.rooms ?? []) {
      for (const key of ['hallucination', 'silverPile']) if (room[key]) room[key] = true;
    }
    if (r.pending?.type === 'check' && ['hallucination', 'silverPile'].includes(r.pending.source)) {
      r.rooms[r.current][r.pending.source] = true;
      r.pending = null;
    }
  }
  if (r.version < 11) {
    if (['abandoned', 'hp', 'sanity'].includes(r.status)) r.utility = [];
    const p = r.pending;
    // Leave combat, resolved outcomes and numeric checks untouched.
    if (p?.type === 'replace' && p.resume?.source === 'forge') p.resume = { type: 'forge', source: 'forge' };
    else if (['forge', 'smith'].includes(p?.type) || (p?.type === 'check' && p.source === 'forge'))
      r.pending = { type: 'forge', source: 'forge', slots: {}, frozen: [] };
    else if (p?.type === 'campfire' || (p?.type === 'check' && p.target == null))
      check(r, p.source ?? 'campfire');
  }
  const event = r.pending?.type === 'replace' ? r.pending.resume : r.pending;
  const oldForgeRows =
    r.version >= 11 && r.version < 14 && event?.source === 'forge' && ['check', 'smith'].includes(event.type);
  if (r.version < 12) {
    const p = r.pending?.type === 'replace' ? r.pending.resume : r.pending;
    // Old single rows mapped each tool to one socket. Keep every roll
    // and move a pending card selection to the exact price it showed.
    if (p?.type === 'forge') {
      p.type = 'check';
      if (p === r.pending) {
        if (p.dice) autoSlot(r);
        else check(r, 'forge');
      }
    } else if (
      r.version === 11 &&
      p?.target == null &&
      ['check', 'smith'].includes(p?.type) &&
      ['forge', 'campfire'].includes(p.source)
    ) {
      if (p.type === 'smith') p.row = p.row * 2 + (p.slots[p.row + '/0'] ? 0 : 1);
      p.slots = Object.fromEntries(
        Object.entries(p.slots).map(([key, id]) => [Number(key.split('/')[0]) * 2 + '/0', id]),
      );
    }
  }
  const oldFireRows =
    r.version >= 11 &&
    r.version < 15 &&
    event?.type === 'check' &&
    event.source === 'campfire' &&
    event.target == null;
  if (oldForgeRows || oldFireRows) {
    // Both events used alternating tool and fallback rows before their redesigns.
    const slots = {};
    for (const [index, previous] of [0, 2, 4].entries()) {
      const id = event.slots?.[previous + '/0'];
      if (id) slots[index + '/0'] = id;
    }
    event.slots = slots;
    // Reopen changed card offers so an older save can't silently spend a die.
    if (event.type === 'smith' && event.row !== 0) {
      event.type = 'check';
      delete event.row;
    }
  }
  if (r.version < 17) {
    // Keep the original purchase tier even when a better die is available.
    // Rolled values and sockets are stored separately on the pending check.
    if (r.version === 16 || r.status === 'lobby')
      r.utility = r.utility.map((d) => {
        const level = d.faces[0]?.includes('/') ? 3 : d.faces.every(Boolean) ? 2 : 1;
        return die('utility', d.label, d.id, level);
      });
    if (r.status === 'playing' && r.act === 1) placeGift(r.rooms, r.settings.seed);
  }
  if (r.version < 18) {
    r.cinder = 0;
    migrateWeights(r.settings);
  }
  r.version = saveVersion;
  // Older Blinkfang fights can have Blind on a loose or already slotted die.
  // Keep the rolled values and the player's placements when resuming.
  const battle = r.pending?.combat?.battle;
  if (r.pending?.foe === 'blinkfang' && battle?.enemies[0].history.at(-1) === 'DISTRACT') {
    const slotted = battle.hand.flatMap((card) => card?.sockets?.flat() ?? []);
    for (const die of [...battle.dice, ...slotted]) die.statuses = die.statuses.filter((s) => s !== 'blind');
  }
  return r;
}
// Pick an ordinary room that every route to the boss must cross. The last
// approach is always available because the boss has only one entrance.
function placeGift(rooms, seed) {
  const boss = rooms.find((room) => room.kind === 'boss');
  if (!boss) return;
  const candidates = rooms.filter((room) => {
    if (!room.id || room === boss) return false;
    const seen = new Set([0]);
    for (const id of seen) {
      for (const to of Object.values(rooms[id].exits)) if (to !== room.id) seen.add(to);
    }
    return !seen.has(boss.id);
  });
  const quiet = candidates.filter((r) => r.kind === 'empty' && !r.treasure && !r.rest);
  const choices = quiet.length ? quiet : candidates;
  if (choices.length) choices[random(seed + '/gift')(choices.length)].gift = true;
}
export function cinderSite(r, act = 0) {
  const symbols = r.party.flatMap((n) => character(n, r).faces);
  const options = cinderSites.filter((k) => encounters[k].some((o) => symbols.includes(o.needs[0])));
  const sites = options.length ? options : cinderSites;
  return sites[random(r.settings.seed + '/cinder/' + act)(sites.length)];
}
export const featureKeys = Object.keys(features);
function addFeatures(r, rooms, act) {
  const pick = random(r.settings.seed + '/features/' + act),
    dist = distances(rooms);
  const pool = rooms.filter((d) => d.id && d.kind !== 'boss' && !d.gift);
  const early = pool.filter((d) => dist[d.id] <= 3);
  const choose = (list) => {
    const quiet = list.filter((d) => !d.rest && !d.treasure);
    const candidates = quiet.length ? quiet : list;
    return candidates[pick(candidates.length)];
  };
  const first = choose(early.length ? early : pool);
  if (r.mode) {
    const sites = [...featureKeys];
    let room = first;
    while (sites.length) {
      room[sites.splice(pick(sites.length), 1)[0]] = true;
      pool.splice(pool.indexOf(room), 1);
      if (sites.length) room = choose(pool);
    }
  } else {
    first[cinderSite(r, act)] = true;
    const other = choose(pool.filter((d) => d !== first));
    other[pick(2) ? 'locker' : 'booth'] = true;
  }
  if (!act) {
    const candidates = r.mode ? rooms : pool;
    const adjacent = candidates.filter((d) => dist[d.id] === 1);
    const crate = candidates.find((d) => d.hallucination);
    if (crate && adjacent.length && !adjacent.some((d) => d.hallucination)) {
      delete crate.hallucination;
      adjacent[pick(adjacent.length)].hallucination = true;
    }
  }
}
function generate(r, act) {
  const rooms = floor(r.settings, act);
  // Preserve seed layout and feature placements when the shop is absent.
  if (!has(r, 'shop')) for (const room of rooms) if (room.kind === 'shop') room.kind = 'empty';
  if (act === 1) placeGift(rooms, r.settings.seed);
  addFeatures(r, rooms, act);
  if (r.bag) dropLoot(r, rooms, act);
  return rooms;
}
function beginAct(r, act) {
  Object.assign(r, { act, rooms: generate(r, act), current: 0, visited: [0], pending: null });
}
export function threshold(r) {
  const s = rules(r.settings, r.act);
  return Math.max(0, s.threshold - (r.visited.length - 1) * s.reduction);
}
export function doors(r, from = r.current) {
  return Object.entries(r.rooms[from].exits).map(([dir, to]) => {
    const boss = r.rooms[to].kind === 'boss',
      seen = r.visited.includes(to);
    return {
      from,
      dir,
      offset: r.rooms[from].offsets[dir],
      to,
      boss,
      seen,
      name: boss ? 'Boss door' : seen ? labels[r.rooms[to].kind] : 'Unknown room',
    };
  });
}
// Legacy checks keep their original dice until the next deck interaction.
function prepareDeck(r) {
  const p = r.pending;
  if (!r.party.every(eligible)) {
    if (
      ['fight', 'shop', 'treasure', 'forge', 'smith'].includes(p?.type) ||
      (p?.type === 'check' && p.source === 'forge')
    ) {
      r.party = r.party.filter(eligible);
      r.pending = { type: 'replace', resume: p, kept: [...r.party] };
    }
    return;
  }
  if (!r.deck) buildDeck(r);
  if (p?.type === 'fight' && !p.combat) beginFight(r, p.kind);
  if (p?.type === 'shop' && !p.offers?.[0]?.key) r.pending = shop(r, p);
  if (p?.type === 'treasure') p.cards = offers(r, 'treasure');
  if (r.version >= 12 && p?.source === 'forge' && !p.dice) check(r, 'forge');
}
export const healing = (r) => Math.ceil(r.settings.hp / 3);
function end(r, status) {
  r.pending = null;
  r.status = status;
  if (r.bag) settle(r, status === 'returned' || status === 'won');
  if (status !== 'won') r.utility = [];
}
function result(r, source, title, message) {
  r.pending = { type: 'result', source, title, message };
}
function arrive(r, id) {
  r.current = id;
  if (r.visited.includes(id)) return;
  const room = r.rooms[id];
  r.visited.push(id);
  if (room.kind !== 'boss') {
    r.metrics.rooms++;
    grow(r);
  }
  openEncounter(r, room);
}
// Room discovery and encounter setup are separate so callers can also play a single encounter.
export function openEncounter(r, room) {
  if (['boss', 'combat'].includes(room.kind)) r.pending = { type: 'fight', kind: room.kind };
  else if (room.kind === 'shop') r.pending = { type: 'shop' };
  else if (mysteries[room.event]) check(r, room.event);
  else if (room.event === 'campfire') check(r, 'campfire');
  else if (room.event === 'forge') r.pending = { type: 'check', source: 'forge' };
  else if (room.kind !== 'empty') r.pending = { type: room.event ?? room.kind };
  prepareDeck(r);
}
function check(r, source, details = {}) {
  r.pending = { type: 'check', source, frozen: [], slots: {}, ...details };
  if (r.mode === numeric && features[source]) {
    Object.assign(r.pending, { checkAttribute: null, dice: [] });
  } else if (source !== 'boss') roll(r);
}
function openFeature(r, source) {
  const room = r.rooms[r.current];
  if (room.attempt) {
    const p = (r.pending = room.attempt);
    delete room.attempt;
    if (r.mode) {
      // Only older, multi-pool attempts refilled restored dice on entry.
      if (!r.bag && p.checkAttribute === undefined) rollAttributes(r);
      return;
    }
    const active = pool(r);
    const held = p.frozen.map((i) => p.dice[i].id);
    p.dice = active.map((d) => ({
      ...p.dice.find((roll) => roll.id === d.id),
      ...(d.index != null ? { index: d.index } : {}),
    }));
    p.frozen = p.dice.flatMap((d, i) => (held.includes(d.id) ? [i] : []));
    for (const [key, id] of Object.entries(p.slots))
      if (!active.some((d) => d.id === id)) delete p.slots[key];
  } else if (!r.mode && source === 'booth') r.pending = { type: 'booth', source };
  else check(r, source);
}
function closeFeature(r, source) {
  if (!features[source]) return;
  const room = r.rooms[r.current];
  delete room[source];
  delete room.attempt;
}
function loseSanity(r) {
  // A disabled die goes first. Keep surviving die IDs stable for the renderer.
  const pride = r.sanity.findIndex((d) => d.affliction === 'pride');
  r.sanity.splice(pride < 0 ? r.sanity.length - 1 : pride, 1);
  r.metrics.sanityLost++;
}
function accept(r, index) {
  const p = r.pending;
  if (p.source === 'dummy') {
    r.pending = null;
    return;
  }
  const choice = checkOptions(r).choices[index];
  if (choice.effect?.method) {
    p.type = 'smith';
    p.row = index;
    return;
  }
  if (choice.effect?.cleanse && afflicted(r).length) {
    p.type = 'purify';
    p.row = index;
    return;
  }
  r.pending = null;
  if (p.target != null) {
    resolveAfflictions(r, p.dice);
    if (!r.hp) return end(r, 'hp');
    if (index === 1) {
      loseSanity(r);
      if (!r.sanity.length) return end(r, 'sanity');
      result(
        r,
        p.source,
        'Lost 1 Sanity die',
        p.source === 'boss'
          ? 'The door stays closed. Try again or explore more rooms.'
          : p.source === 'dance'
            ? 'The music stops.'
            : 'The fire goes out.',
      );
    } else if (p.source === 'boss') arrive(r, p.to);
    else result(r, p.source, 'Kept your nerve', 'Your Sanity dice are safe.');
  } else {
    resolveEffect(r, choice, p.source);
  }
}

function resolveEffect(
  r,
  { effect, consumes, item, name, attribute, total, required, rewards },
  source,
  copies = [],
  dieId,
) {
  if (r.mode) {
    record(r, { source, name, effect, item, attribute, total, required, rewards });
    if (item) take(r, item);
    if (effect.gold < 0) pay(r, -effect.gold);
    if (effect.gold > 0) offerLoot(r, 'Gold', effect.gold);
    for (const loot of effect.loot ?? []) offerLoot(r, loot);
  }
  closeFeature(r, source);
  const spent = new Set([consumes].flat().filter(Boolean));
  if (spent.size) {
    r.utility = r.utility.filter((d) => !spent.has(d.id));
    r.metrics.utilityUsed += spent.size;
  }
  if (effect.target) return check(r, source, { target: effect.target });
  if (effect.method === 'melt') r.deck = r.deck.filter((c) => !copies.includes(c.id));
  if (effect.method === 'reforge') for (const id of copies) r.deck.find((c) => c.id === id).up = true;
  if (effect.cleanse) {
    if (dieId) purify(r.sanity.find((d) => d.id === dieId));
    else if (curses(r).length) delete curses(r)[0].obstruction;
  }
  if (effect.afflict) afflict(r);
  r.cinder += effect.cinder ?? 0;
  r.luck += effect.luck ?? 0;
  if (effect.luck < 0) r.metrics.luckSpent -= effect.luck;
  if (effect.sanity) restore(r, 'sanity');
  if (!r.bag) r.silver += effect.silver ?? 0;
  r.fractals += effect.fractals ?? 0;
  r.hp = Math.max(0, Math.min(r.settings.hp, r.hp + (effect.hp ?? 0)));
  if (!r.hp) end(r, 'hp');
}
function restore(r, kind) {
  if (r.pending?.source === 'bed') delete r.rooms[r.current].rest;
  r.pending = null;
  if (kind !== 'sanity') r.hp = Math.min(r.settings.hp, r.hp + healing(r));
  if (kind !== 'hp' && r.sanity.length < r.settings.sanity) {
    let i = 0;
    while (r.sanity.some((d) => d.id === 'sanity-' + i)) i++;
    r.sanity.push(sanityDie(i));
  }
}

function hallucinationReward(settings, act, room) {
  return 1 + random([settings.seed, act, room, 'hallucination'].join('/'))(3);
}

export const growth = 5;
function grow(r) {
  for (const plant of r.plots) if (plant && plant.age < growth) plant.age++;
}
function simulate(r, outcome) {
  const context = {
    luck: r.settings.luck,
    utility: [...r.utility],
    random: random(r.settings.seed + '/simulation/' + (r.simulations ?? 0)),
  };
  r.simulations = (r.simulations ?? 0) + 1;
  // Assume full exploration, including the act where the party falls.
  for (const act of r.settings.acts.keys()) {
    for (const room of generate(r, act)) {
      if (room.kind !== 'boss' && room.id) grow(r);
      const site = cinderSites.find((k) => room[k]);
      if (site) simulateCinder(r, site, context);
      if (room.gift) {
        r.gifts++;
        if (r.party.length === 3 && r.party.some((n) => hearts(r, n) < maxHearts)) r.simulatedGift = true;
      }
      if (room.hallucination) r.fractals += hallucinationReward(r.settings, act, room.id);
    }
    if (outcome === 'death-' + (act + 1)) break;
    awardBoss(r);
  }
  r.utility = [];
}

function record(r, entry) {
  if (r.mode && r.metrics) r.metrics.decisions.push({ act: r.act, room: r.current, ...entry });
}
export function actions(r) {
  const list = [];
  const add = (type, value) => list.push(value == null ? { type } : { type, value });
  if (r.bag) {
    inventoryActions(r, add);
    if (r.loot.length) return [...list, { type: 'abandon' }];
  }
  if (r.pending?.source === 'dummy') {
    checkOptions(r).choices.forEach(({ used }, i) => {
      if (used) add('accept', i);
    });
    return list;
  }
  if (r.status === 'lobby' || (r.status === 'playing' && !r.pending)) {
    r.plots.forEach((plant, i) => {
      if (!plant && r.status === 'lobby') add('plant', i);
      if (plant?.age === growth && r.utility.length < capacity(r)) add('harvest', i);
    });
  }
  for (const name of recipients(r)) add('give', name);
  if (r.status === 'lobby') {
    add('dummy');
    if (r.simulatedGift) add('bank');
    if (has(r, 'exchange') && r.gifts > 0) add('exchangeGift');
    for (const name of names) if (available(r, name) && hearts(r, name) >= 5) add('starter', name);
    for (const u of offered(r)) if (!has(r, u.id) && affordable(r, u.id)) add('unlock', u.id);
    for (const offer of diceOffers(r)) if (offer.available) add('buy', offer.value);
    for (const n of names)
      if (available(r, n) && (r.party.length < 3 || r.party.includes(n))) add('select', n);
    if (r.party.length === 3) add('start');
    if (!r.mode) for (const outcome of Object.keys(simulations)) add('simulate', outcome);
    return list;
  }
  if (r.status !== 'playing') return [{ type: 'lobby' }];
  add('abandon');
  const p = r.pending;
  if (!p) {
    for (const id of r.visited) {
      const here = id === r.current;
      if (!here) add('travel', id);
      for (const d of doors(r, id)) if (here || !d.seen) add('enter', here ? d.dir : id + '/' + d.dir);
      for (const feature of ['hallucination', 'silverPile', 'gift', 'rest', 'treasure', ...featureKeys])
        if (r.rooms[id][feature])
          add(r.bag && feature === 'silverPile' ? 'goldPile' : feature, here ? undefined : id);
    }
  } else
    switch (p.type) {
      case 'booth':
        for (const [i, choice] of boothServices.entries())
          if (!unavailable(r, choice.effect)) add('service', i);
        add('roll');
        add('leave');
        break;
      case 'purify':
        for (const d of afflicted(r)) add('purify', d.id);
        add('back');
        break;
      case 'check':
        if (features[p.source]) {
          add('leave');
          if (!r.mode) add('finishAttempt');
        }
        if (r.mode && p.target == null) {
          if (r.luck > 0) for (const stat of new Set(p.dice.map((d) => d.attribute))) add('reroll', stat);
          checkOptions(r).choices.forEach((o, i) => {
            if (o.selectable) {
              add('chooseCheck', o.attribute);
              if (p.checkAttribute === o.attribute) add('roll');
            }
            if (o.used) add('accept', i);
          });
          break;
        }
        if (!p.dice) {
          if (p.source === 'boss' || pool(r).length) add('roll');
          if (p.source === 'boss') add('leave');
        } else {
          const { choices, canReroll } = checkOptions(r);
          if (canReroll) add('reroll');
          if (r.luck > 0 && !singleRoll(p)) {
            p.dice.forEach((d, i) => {
              if (d.affliction === 'gluttony' || d.affliction === 'lust') return;
              if (p.frozen.includes(i) || (p.frozen.length < r.settings.freeze && !locked(p, i)))
                add('freeze', i);
            });
          }
          if (p.target == null) for (const d of p.dice) if (socketOf(p, d.id)) add('unslot', d.id);
          choices.forEach(({ used, needs, blocked }, i) => {
            if (p.target == null && !blocked && !(p.source === 'locker' && i === 2))
              needs.forEach((face, j) => {
                const key = i + '/' + j;
                if (!p.slots[key])
                  for (const d of p.dice) if (matches(d.value, face)) add('slot', key + '/' + d.id);
              });
            if (used) add('accept', i);
          });
        }
        break;
      case 'smith': {
        const available = smithable(r, checkOptions(r).choices[p.row].effect.method);
        for (const copy of available) if (!p.selected?.includes(copy.id)) add('card', copy.id);
        add('back');
        break;
      }
      case 'replace':
        for (const n of names)
          if (available(r, n) && !p.kept.includes(n) && (r.party.length < 3 || r.party.includes(n)))
            add('select', n);
        if (r.party.length === 3) add('resume');
        break;
      case 'reward':
      case 'treasure':
        p.cards.forEach((key) => add('card', key));
        if (p.type === 'treasure' && r.bag && count(r, 'Key'))
          for (const key of p.cards) add('unlockChest', key);
        add(p.type === 'reward' ? 'skip' : 'leave');
        break;
      case 'rest':
        if (r.bag && count(r, 'Food')) add('restore', 'both');
        add('restore', 'hp');
        add('restore', 'sanity');
        if (p.source === 'bed') add('leave');
        break;
      case 'fight':
        for (const value of moves(r)) add('combat', value);
        break;
      case 'shop':
        for (const offer of diceOffers(r)) if (offer.available) add('buy', offer.value);
        for (const { key, cost, sold } of p.offers) if (!sold && balance(r) >= cost) add('buyCard', key);
        if (has(r, 'shop-cleanse') && balance(r) >= cleanseCost) {
          if (curses(r).length) add('cleanse');
          for (const d of afflicted(r)) add('cleanse', d.id);
        }
        add('continue');
        break;
      case 'extraction':
        add('returnHome');
        add('continue');
        break;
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
  if (type === 'combat') return resolveCombat(state, (game) => takeMove(game, value));
  const r = structuredClone(state),
    p = r.pending;
  delete r.simulatedGift;
  if (r.mode && r.metrics && type !== 'lobby') {
    const checks = p?.type === 'check' ? checkOptions(r).choices : undefined;
    record(r, {
      ...action,
      source: p?.source ?? p?.type,
      hp: r.hp,
      luck: r.luck,
      sanity: r.sanity.length,
      alternatives: checks
        ?.flatMap((c) => c.rewards ?? [c])
        .map((c) => ({
          name: c.name,
          available: !!c.used || !!c.selectable,
          attribute: c.attribute,
          item: c.item,
          total: c.total,
          required: c.required,
        })),
      ...(p?.target ? { target: p.target, sum: p.dice?.reduce((n, d) => n + d.value, 0) } : {}),
      ...(r.bag
        ? { bag: r.bag.map((s) => ({ ...s })), loot: r.loot.map((s) => ({ ...s })), equipped: r.equipped }
        : {}),
    });
  }
  switch (type) {
    case 'bank':
      break;
    case 'give':
      r.gifts--;
      r.hearts[value] = hearts(r, value) + 1;
      break;
    case 'starter':
      r.alternate[value] = !r.alternate[value];
      break;
    case 'exchangeGift':
      r.gifts--;
      r.fractals += giftPrice;
      break;
    case 'unlock':
      r.fractals -= cost(value).fractals;
      r.cinder -= cost(value).cinder;
      r.unlocks.push(value);
      if (value.startsWith('sanity-')) r.settings.sanity = sanityLimit(r);
      if (value.startsWith('plot-')) r.plots.push(null);
      break;
    case 'plant':
      r.plots[value] = {
        age: 0,
        label: mundane[random(r.settings.seed + '/plot/' + value + '/' + r.nextUtility)(mundane.length)],
      };
      break;
    case 'harvest':
      r.utility.push(utilityDie(r, r.plots[value].label, 'utility-' + r.nextUtility++));
      r.plots[value] = null;
      break;
    case 'simulate':
      simulate(r, value);
      break;
    case 'buy': {
      const offer = diceOffers(r).find((o) => o.value === value);
      if (r.status === 'lobby') r.fractals -= offer.cost;
      else r.silver -= offer.cost;
      r.utility.push({ ...offer.die, id: 'utility-' + r.nextUtility++ });
      break;
    }
    case 'buyCard': {
      const offer = p.offers.find((o) => o.key === value);
      pay(r, offer.cost);
      offer.sold = true;
      addCard(r, value);
      break;
    }
    case 'cleanse':
      pay(r, cleanseCost);
      if (value) purify(r.sanity.find((d) => d.id === value));
      else delete curses(r)[0].obstruction;
      break;
    case 'select':
      toggle(r.party, value);
      break;
    case 'resume':
      r.pending = p.resume;
      prepareDeck(r);
      break;
    case 'start':
      delete r.practiceRolls;
      if (r.mode === numeric) r.settings.sanity = totals(r).Sanity;
      Object.assign(r, {
        status: 'playing',
        hp: r.settings.hp,
        luck: r.settings.luck,
        sanity: Array.from({ length: r.settings.sanity }, (_, i) => sanityDie(i)),
        rolls: 0,
        metrics: { rooms: 0, utilityUsed: 0, luckSpent: 0, sanityLost: 0, bossAttempts: 0 },
      });
      if (r.mode)
        Object.assign(r.metrics, {
          party: [...r.party],
          decisions: [],
          seed: r.settings.seed,
          ...(r.bag ? {} : { stats: totals(r) }),
        });
      if (r.bag) depart(r);
      buildDeck(r);
      beginAct(r, 0);
      break;
    case 'enter': {
      const d = destination(r, action).exit;
      r.current = d.from;
      if (d.boss)
        record(r, { source: 'boss', type: 'approach', target: threshold(r), sanity: r.sanity.length });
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
    case 'treasure':
      if (value != null) r.current = value;
      r.pending = { type: 'treasure' };
      prepareDeck(r);
      break;
    case 'rest':
      if (value != null) r.current = value;
      r.pending = { type: 'rest', source: 'bed' };
      break;
    case 'dummy':
      check(r, type, { target: 1 });
      break;
    case 'gift':
    case 'hallucination':
    case 'goldPile':
    case 'silverPile': {
      if (value != null) r.current = value;
      if (type === 'gift') r.gifts++;
      else if (type === 'silverPile' || type === 'goldPile') {
        const amount = 12 + random([r.settings.seed, r.act, r.current, type].join('/'))(7);
        if (r.bag) offerLoot(r, 'Gold', amount);
        else r.silver += amount;
      } else {
        r.fractals += hallucinationReward(r.settings, r.act, r.current);
        const drop = r.rooms[r.current].drop;
        if (drop) offerLoot(r, drop);
      }
      delete r.rooms[r.current][type === 'goldPile' ? 'silverPile' : type];
      break;
    }
    case 'kiln':
    case 'incinerator':
    case 'mascot':
    case 'locker':
    case 'booth':
      if (value != null) r.current = value;
      openFeature(r, type);
      break;
    case 'finishAttempt':
      closeFeature(r, p.source);
      r.pending = null;
      break;
    case 'service':
      if (boothServices[value].effect.cleanse && afflicted(r).length) {
        p.type = 'purify';
        p.service = value;
      } else {
        r.pending = null;
        resolveEffect(r, boothServices[value], p.source);
      }
      break;
    case 'purify': {
      const choice = p.service != null ? boothServices[p.service] : checkOptions(r).choices[p.row];
      r.pending = null;
      resolveEffect(r, choice, p.source, [], value);
      break;
    }
    case 'back':
      p.type = p.service != null ? 'booth' : 'check';
      delete p.selected;
      delete p.service;
      delete p.row;
      break;
    case 'unlockChest':
    case 'card':
      if (type === 'unlockChest') {
        take(r, 'Key');
        offerLoot(r, 'Gem');
      }
      if (p.type === 'smith') {
        const choice = checkOptions(r).choices[p.row];
        const selected = [...(p.selected ?? []), value];
        if (selected.length < (choice.effect.count ?? 1)) {
          p.selected = selected;
          break;
        }
        r.pending = null;
        resolveEffect(r, choice, p.source, selected);
      } else {
        addCard(r, value);
        if (p.type === 'treasure') delete r.rooms[r.current].treasure;
        r.pending = null;
      }
      break;
    case 'restore':
      if (value === 'both') take(r, 'Food');
      restore(r, value);
      break;
    case 'chooseCheck':
      p.checkAttribute = value;
      break;
    case 'roll':
      if (p.type === 'booth') {
        check(r, 'booth');
        break;
      }
      if (p.source === 'boss') r.metrics.bossAttempts++;
      roll(r);
      break;
    case 'slot': {
      const [row, column, id] = value.split('/');
      place(p, id, row + '/' + column);
      break;
    }
    case 'unslot':
      place(p, value);
      break;
    case 'reroll':
      r.luck--;
      r.metrics.luckSpent++;
      if (value) rollAttributes(r, value);
      else roll(r);
      break;
    case 'freeze':
      toggle(p.frozen, value);
      break;
    case 'accept':
      accept(r, value);
      break;
    case 'leave':
      if (p.type === 'check' && features[p.source] && (p.checkAttribute === undefined || p.dice.length)) {
        p.eligible = p.dice.map((d) => d.id);
        r.rooms[r.current].attempt = p;
      }
      r.pending = null;
      break;
    case 'returnHome':
      end(r, 'returned');
      break;
    case 'skip':
    case 'continue':
      if (p.type === 'extraction') beginAct(r, r.act + 1);
      r.pending = null;
      break;
    case 'abandon':
      end(r, 'abandoned');
      break;
    case 'lobby': {
      const next = restart(r);
      if (r.status === 'won') Object.assign(next, { utility: r.utility, nextUtility: r.nextUtility });
      return next;
    }
    default:
      manage(r, action);
  }
  return r;
}
// The browser also passes human-only combat controls through this boundary.
export function resolveCombat(state, perform) {
  const r = structuredClone(state);
  const game = combatGame(r);
  const enemies = game.battle.enemies;
  const totalHP = () => enemies.reduce((total, enemy) => total + enemy.hp, 0);
  const before = totalHP();
  perform(game);
  r.deck = game.deck;
  const dealt = before - totalHP();
  if (dealt > 0) game.battle.line += ' · ' + dealt + ' damage';
  r.hp = game.hp;
  if (game.phase === 'battle') r.pending.combat = combatSnapshot(game);
  else if (!r.hp) end(r, 'hp');
  else if (r.pending.kind === 'boss') {
    awardBoss(r);
    if (r.act === 2) end(r, 'won');
    else if (r.bag) r.pending = { type: 'extraction', foe: r.pending.foe };
    else beginAct(r, r.act + 1);
  } else r.pending = { type: 'reward', foe: r.pending.foe, cards: offers(r, 'reward') };
  return r;
}
// The UI animates this route before committing the same legal CLI action.
export function destination(r, { type, value }) {
  if (type === 'enter') {
    const [dir, source] = value.split('/').reverse();
    const from = source == null ? r.current : Number(source);
    const exit = doors(r, from).find((d) => d.dir === dir);
    return { path: route(r, from), exit };
  }
  return { path: route(r, value ?? r.current) };
}
export function report(r) {
  const { rooms, rolls, practiceRolls, ...visible } = r;
  const list = actions(r);
  if (r.status === 'lobby')
    visible.availableUnlocks = offered(r)
      .filter((u) => !has(r, u.id))
      .map(({ id, title, description }) => ({
        id,
        title,
        description,
        cost: cost(id),
        affordable: affordable(r, id),
      }));
  if (!r.mode && r.status === 'lobby' && r.party.length === 3) {
    const site = cinderSite(r);
    visible.cinderPreview = {
      site,
      name: features[site],
      symbols: encounters[site].flatMap((row) => row.needs),
    };
  }
  if (r.mode === numeric) {
    visible.attributes = totals(r);
    if (r.sanity) visible.attributes.Sanity = r.sanity.length;
  }
  if (r.bag) {
    const publicLayer = ({ silverPiles, ...s }) =>
      silverPiles == null ? s : { ...s, goldPiles: silverPiles };
    visible.settings = { ...publicLayer(r.settings), acts: r.settings.acts.map(publicLayer) };
    Object.assign(visible, {
      gold: balance(r),
      bill: bill(r),
      trinkets: Object.fromEntries(Object.entries(trinkets).map(([k, v]) => [k, v.description])),
    });
  }
  if (r.pending?.type === 'booth')
    visible.pending = {
      ...r.pending,
      services: boothServices.map((row, index) => ({
        ...row,
        index,
        available: !unavailable(r, row.effect),
      })),
    };
  if (afflicted(r).length)
    visible.afflictions = afflicted(r).map((d) => ({
      die: d.id,
      ...afflictions[d.affliction],
      ...(r.bag ? { description: afflictions[d.affliction].description.replace('Silver', 'Gold') } : {}),
    }));
  if (r.pending?.type === 'fight')
    visible.pending = { type: 'fight', kind: r.pending.kind, foe: r.pending.foe, battle: battleView(r) };
  if (r.pending?.type === 'replace') visible.pending = { type: 'replace', kept: r.pending.kept };
  if (r.pending?.type === 'shop') visible.pending = { ...r.pending, offers: r.pending.offers.map(preview) };
  if (r.pending?.type === 'smith') {
    const choice = checkOptions(r).choices[r.pending.row];
    visible.pending = {
      ...r.pending,
      choice,
      cards: smithable(r, choice.effect.method)
        .filter((c) => !r.pending.selected?.includes(c.id))
        .map(preview),
    };
  }
  if (r.pending?.cards)
    visible.pending = { ...r.pending, previews: r.pending.cards.map((key) => preview({ key })) };
  visible.hud = hudDice(r).map((d) => d.id);
  if (r.pending?.type === 'check') visible.outcomes = checkOptions(r).choices;
  if (!rooms) return { ...visible, rooms: [], doors: [], actions: list };
  const known = r.visited.map((id) => {
    const { kind, x, y, w, h, offsets, exits, hallucination, silverPile, rest, treasure } = rooms[id];
    return {
      id,
      kind,
      x,
      y,
      w,
      h,
      offsets,
      exits: Object.keys(exits),
      feature: featureKeys.find((k) => rooms[id][k]),
      gift: !!rooms[id].gift,
      hallucination: !!hallucination,
      [r.bag ? 'goldPile' : 'silverPile']: !!silverPile,
      rest: !!rest,
      treasure: !!treasure,
    };
  });
  const exits = r.visited
    .flatMap((from) => doors(r, from).filter((d) => from === r.current || !d.seen))
    .map(({ from, dir, offset, to, seen, boss, name }) => ({
      id: from === r.current ? dir : from + '/' + dir,
      from,
      dir,
      offset,
      seen,
      boss,
      name,
      ...(seen ? { to } : {}),
    }));
  return JSON.parse(
    JSON.stringify({
      ...visible,
      rooms: known,
      doors: exits,
      threshold: threshold(r),
      actions: list,
    }),
  );
}
