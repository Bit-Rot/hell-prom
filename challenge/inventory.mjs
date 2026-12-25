import { random } from './floor.mjs?v=61';
import { bonds } from './bonds.mjs';

export const prices = {
  Food: 5,
  Key: 10,
  Medicine: 10,
  Shovel: 10,
  Bandage: 5,
  'Holy Water': 10,
  Antivenom: 10,
};
export const trinkets = {
  'Tarnished Medal': bonds.Ryan,
  'Spare Ticket': bonds.Hunter,
  'Brass Knuckles': bonds.Stasi,
  'Broken Watch': bonds.Talia,
};
export const limits = {
  ...Object.fromEntries(Object.keys(prices).map((k) => [k, 2])),
  Food: 4,
  Gold: 60,
  Gem: 3,
  Heirloom: 3,
};
export const provisions = Object.keys(prices);
const charms = Object.keys(trinkets);
export const inventoryFields = {
  capacity: ['Inventory slots', 1, 24, 8],
  drops: ['Crates with loot', 0, 60, 6],
  credit: ['Provision credit', 0, 999, 30],
  ...Object.fromEntries(Object.entries(prices).map(([k, v]) => ['price-' + k, [k + ' price', 1, 999, v]])),
  ...Object.fromEntries(Object.entries(limits).map(([k, v]) => ['stack-' + k, [k + ' stack', 1, 999, v]])),
};
export const price = (r, item) => r.settings['price-' + item];
export const limit = (r, item) => r.settings['stack-' + item] ?? 1;
export const count = (r, item) => r.bag.reduce((n, s) => n + (s.item === item ? s.qty : 0), 0);
export const balance = (r) => (r.bag ? count(r, 'Gold') : r.silver);
export const bill = (r) => provisions.reduce((n, item) => n + count(r, item) * price(r, item), 0);
const space = (r, item) =>
  r.bag.length < r.settings.capacity || r.bag.some((s) => s.item === item && s.qty < limit(r, item));
export function take(r, item, qty = 1) {
  for (let i = r.bag.length - 1; i >= 0 && qty; i--) {
    const stack = r.bag[i];
    if (stack.item !== item) continue;
    const n = Math.min(qty, stack.qty);
    stack.qty -= n;
    qty -= n;
    if (!stack.qty) r.bag.splice(i, 1);
  }
  if (qty) throw Error('Missing ' + item);
}
export function pay(r, qty) {
  if (r.bag) take(r, 'Gold', qty);
  else r.silver -= qty;
}
// Found stacks stay outside the bag until the player transfers them.
// Explicit provision purchases in the lobby already have the bag in view.
export function offerLoot(r, item, qty = 1) {
  const max = limit(r, item);
  while (qty > 0) {
    const amount = Math.min(max, qty);
    r.loot.push({ item, qty: amount });
    qty -= amount;
  }
}

// Keep the bag dense for prices, equipment and settlement. The display slot
// stays with a stack even if a different stack is spent or discarded.
export function bagSlots(r) {
  const slots = Array(r.settings.capacity).fill(null);
  for (const stack of r.bag) slots[stack.slot] = stack;
  return slots;
}

function stow(r, item, qty) {
  const max = limit(r, item);
  const slots = bagSlots(r);
  for (const stack of slots) {
    if (stack?.item !== item) continue;
    const n = Math.min(qty, max - stack.qty);
    stack.qty += n;
    qty -= n;
    if (!qty) return 0;
  }
  for (const [slot, stack] of slots.entries()) {
    if (stack || !qty) continue;
    const amount = Math.min(max, qty);
    r.bag.push({ item, qty: amount, slot });
    qty -= amount;
  }
  return qty;
}

export function gain(r, item, qty = 1) {
  offerLoot(r, item, stow(r, item, qty));
}

function placeLoot(r, index, slot) {
  const incoming = r.loot[index];
  const held = bagSlots(r)[slot];
  if (!held) {
    r.bag.push({ ...incoming, slot });
    r.loot.splice(index, 1);
  } else if (held.item === incoming.item) {
    const moved = Math.min(incoming.qty, limit(r, held.item) - held.qty);
    held.qty += moved;
    incoming.qty -= moved;
    if (!incoming.qty) r.loot.splice(index, 1);
  } else {
    // Swaps are reversible until the player leaves the tray.
    r.loot[index] = { item: held.item, qty: held.qty };
    Object.assign(held, incoming);
  }
}

export function settle(r, bank) {
  const carried = [...r.bag.map((s) => s.item), r.equipped].filter((k) => trinkets[k]);
  const gold = count(r, 'Gold') + 25 * count(r, 'Gem'),
    cinder = count(r, 'Heirloom');
  r.metrics.settlement = { bank, gold, cinder, carried, bag: r.bag };
  if (bank) {
    r.bank += gold;
    r.cinder += cinder;
    r.collection.push(...carried);
  }
  r.equipped = null;
  r.bag = [];
  r.loot = [];
}
export function depart(r) {
  r.bank -= Math.max(0, bill(r) - r.settings.credit);
  for (const k of [...r.bag.map((s) => s.item), r.equipped]) {
    if (trinkets[k]) r.collection.splice(r.collection.indexOf(k), 1);
  }
  r.metrics.packed = structuredClone(r.bag);
  r.metrics.equipped = r.equipped;
}
export function provisionStock(r) {
  const pick = random([r.settings.seed, 'provisions', r.act, r.current].join('/'));
  const bag = [...provisions];
  return Array.from({ length: 3 }, () => {
    const item = bag.splice(pick(bag.length), 1)[0];
    return { item, cost: price(r, item), sold: false };
  });
}
export function dropLoot(r, rooms, act) {
  const pick = random([r.settings.seed, 'drops', act].join('/'));
  const candidates = rooms.filter((d) => d.hallucination);
  for (let i = 0; i < r.settings.drops && candidates.length; ) {
    const items = ['Food', 'Bandage'];
    const other = provisions.filter((k) => !items.includes(k));
    items.push(other[pick(other.length)], 'Gem', 'Heirloom', charms[pick(charms.length)]);
    while (items.length && candidates.length && i < r.settings.drops) {
      candidates.splice(pick(candidates.length), 1)[0].drop = items.splice(pick(items.length), 1)[0];
      i++;
    }
  }
}
export function inventoryActions(r, add) {
  if (r.loot.length) {
    const slots = bagSlots(r);
    if (r.loot.some((s) => space(r, s.item))) add('takeAll');
    r.loot.forEach(({ item }, index) => {
      if (space(r, item)) add('takeLoot', index);
      slots.forEach((held, slot) => {
        if (held?.item !== item || held.qty < limit(r, item)) add('placeLoot', index + ':' + slot);
      });
    });
    add('discardLoot');
    add('leaveLoot');
    return;
  }
  const lobby = r.status === 'lobby';
  if (lobby && !r.pending) {
    const funds = r.settings.credit + r.bank - bill(r);
    for (const item of provisions) {
      if (funds >= price(r, item) && space(r, item)) add('provision', item);
      if (count(r, item)) add('undo', item);
    }
    for (const item of new Set(r.collection)) {
      const reserved = count(r, item) + Number(r.equipped === item);
      if (r.collection.filter((k) => k === item).length > reserved) {
        if (space(r, item)) add('pack', item);
        if (!r.equipped || space(r, r.equipped)) add('wear', item);
      }
    }
  }
  if ((lobby || r.status === 'playing') && !r.pending) {
    if (!lobby && count(r, 'Food') && r.hp < r.settings.hp) add('eat');
    if (r.equipped && space(r, r.equipped)) add('unequip');
    if (lobby && r.equipped) add('store');
    r.bag.forEach(({ item }, i) => {
      if (trinkets[item]) add('equip', i);
      if (lobby && trinkets[item]) add('unpack', i);
      if (!lobby) add('discard', i);
    });
  }
  if (r.pending?.type === 'shop') {
    for (const o of r.pending.provisions) if (!o.sold && balance(r) >= o.cost) add('supply', o.item);
  }
}
export function manage(r, { type, value }) {
  switch (type) {
    case 'provision':
    case 'pack':
      gain(r, value);
      break;
    case 'undo':
      take(r, value);
      break;
    case 'supply': {
      const offer = r.pending.provisions.find((o) => o.item === value);
      pay(r, offer.cost);
      offer.sold = true;
      offerLoot(r, value);
      break;
    }
    case 'eat':
      take(r, 'Food');
      r.hp = Math.min(r.settings.hp, r.hp + 4);
      break;
    case 'unpack':
    case 'discard':
      r.bag.splice(value, 1);
      break;
    case 'equip':
    case 'wear':
    case 'unequip': {
      const [removed] = type === 'equip' ? r.bag.splice(value, 1) : [];
      if (r.equipped) gain(r, r.equipped);
      r.equipped = removed?.item ?? value ?? null;
      break;
    }
    case 'store':
      r.equipped = null;
      break;
    case 'takeLoot':
    case 'takeAll':
      r.loot = r.loot.filter((stack, i) => {
        if (type === 'takeAll' || i === value) stack.qty = stow(r, stack.item, stack.qty);
        return stack.qty > 0;
      });
      break;
    case 'placeLoot': {
      const [index, slot] = value.split(':').map(Number);
      placeLoot(r, index, slot);
      break;
    }
    case 'discardLoot':
      r.loot.shift();
      break;
    case 'leaveLoot':
      r.loot = [];
      break;
    default:
      throw Error('Unknown inventory action');
  }
}
