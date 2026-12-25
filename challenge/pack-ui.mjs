import { btn } from './card-ui.mjs?v=65';
import { itemIcon as icon } from './item-art.mjs';
import {
  provisions,
  price,
  bill,
  balance,
  limit,
  trinkets,
  inventoryActions,
  bagSlots,
} from './inventory.mjs?v=73';

const stack = ({ item, qty }) => icon(item) + '<b>' + qty + '</b>';
export const gold = (n) => n + ' ' + icon('Gold');
export function supplies(r) {
  return (
    '<div class="supplies">' +
    r.pending.provisions
      .map(({ item, cost, sold }) =>
        btn(
          icon(item) + '<span class="item-name">' + item + '</span>' + (sold ? 'Sold' : gold(cost)),
          'supply',
          item,
          'witch',
          sold || cost > balance(r),
          'aria-label="' + item + ' · ' + (sold ? 'Sold' : cost + ' Gold') + '"',
        ),
      )
      .join('') +
    '</div>'
  );
}
const description = (item) =>
  trinkets[item]?.description ?? { Gem: gold(25), Heirloom: '1 Cinder', Food: '+4 HP' }[item] ?? '';

export function pack(r, selection, incoming = 0, looting = !!r.loot.length) {
  const lobby = r.status === 'lobby';
  const allowed = new Set();
  inventoryActions(r, (op, v) => allowed.add(op + '/' + v));
  const action = (name, op, v) =>
    btn(
      name,
      op,
      v,
      'pack-act',
      !allowed.has(op + '/' + v),
      op === 'undo' ? 'aria-label="Undo ' + v + '"' : '',
    );
  const tile = (s, i, slot) => {
    const attr = slot == null ? '' : ' data-bag-slot="' + slot + '"';
    if (!s) {
      if (looting && r.loot.length)
        return btn(
          '',
          'placeLoot',
          incoming + ':' + slot,
          'cell empty',
          false,
          attr + ' aria-label="Place ' + r.loot[incoming].item + ' in slot ' + (slot + 1) + '"',
        );
      return '<span class="cell"' + attr + '></span>';
    }
    return btn(
      stack(s),
      'inspectItem',
      i,
      'cell' + (String(i) === selection ? ' selected' : ''),
      false,
      attr + ' title="' + s.item + '" aria-label="' + s.item + ' × ' + s.qty + '"',
    );
  };
  const active = selection === 'active';
  const chosen = active ? r.equipped && { item: r.equipped, qty: 1 } : r.bag[selection];
  const equipped =
    '<div class="worn">' +
    (r.equipped ? tile({ item: r.equipped, qty: 1 }, 'active') : '<span class="cell">◇</span>') +
    '<small>Equipped</small></div>';
  const grid =
    '<div class="kit"><div class="bag">' +
    bagSlots(r)
      .map((s, slot) => tile(s, r.bag.indexOf(s), slot))
      .join('') +
    '</div>' +
    equipped +
    '</div>';
  let detail = '';
  if (chosen) {
    const { item, qty } = chosen,
      i = Number(selection);
    const actions = [];
    if (looting) {
      if (!active && r.loot.length)
        actions.push(
          action(
            item === r.loot[incoming].item ? 'Stack' : 'Swap',
            'placeLoot',
            incoming + ':' + chosen.slot,
          ),
        );
    } else if (active) {
      actions.push(action('Unequip', 'unequip'));
      if (lobby) actions.push(action('Store', 'store'));
    } else {
      if (trinkets[item]) actions.push(action('Equip', 'equip', i));
      if (!lobby && item === 'Food') actions.push(action('Eat · +4 HP', 'eat'));
      if (!lobby) actions.push(action('Discard stack', 'discard', i));
      else if (trinkets[item]) actions.push(action('Store', 'unpack', i));
      else actions.push(action('Undo', 'undo', item));
    }
    const desc = description(item);
    detail =
      '<div class="inspection"><strong>' +
      item +
      ' · ' +
      qty +
      '/' +
      limit(r, item) +
      '</strong> ' +
      desc +
      '<div>' +
      actions.join('') +
      '</div></div>';
  }
  if (looting) {
    const focus = r.loot[incoming];
    const drops = r.loot
      .map((s, i) => {
        const canTake = allowed.has('takeLoot/' + i);
        return btn(
          stack(s),
          canTake ? 'takeLoot' : 'inspectLoot',
          i,
          'cell find' + (i === incoming ? ' selected' : ''),
          false,
          'data-loot="' +
            i +
            '" title="' +
            s.item +
            '" aria-label="' +
            (canTake ? 'Take ' : 'Select ') +
            s.item +
            ' × ' +
            s.qty +
            '"',
        );
      })
      .join('');
    return `<div class="treasure">
        <h2>Loot</h2>
        <div class="incoming-loot">${drops}</div>
        <div class="find-detail">${focus ? '<strong>' + focus.item + '</strong> ' + description(focus.item) : ''}</div>
        <div class="loot-actions">${action('Leave all', 'leaveLoot')}${action('Take all', 'takeAll')}</div>
      </div>
      <div class="loot-bag">
        <div class="pack-title">Inventory <b>${r.bag.length}/${r.settings.capacity}</b></div>
        ${grid}
        <div class="slot-detail">${detail}</div>
      </div>`;
  }
  if (!lobby) return '<h2>Inventory</h2>' + grid + detail;
  const used = bill(r),
    credit = r.settings.credit;
  const goods = provisions
    .map(
      (k) =>
        '<div>' +
        action(icon(k) + k + '<span>' + gold(price(r, k)) + '</span>', 'provision', k) +
        action('↶', 'undo', k) +
        '</div>',
    )
    .join('');
  const collection = [...new Set(r.collection)]
    .map(
      (k) =>
        '<div>' +
        icon(k) +
        k +
        ' × ' +
        r.collection.filter((n) => n === k).length +
        '<small>' +
        trinkets[k].description +
        '</small>' +
        action('Pack', 'pack', k) +
        action('Equip', 'wear', k) +
        '</div>',
    )
    .join('');
  return (
    '<h2>Provisions</h2><div class="funds">Credit ' +
    gold(Math.max(0, credit - used)) +
    ' · Bank ' +
    gold(r.bank - Math.max(0, used - credit)) +
    '</div>' +
    '<div class="goods">' +
    goods +
    '</div>' +
    grid +
    detail +
    '<div class="collection-rack">' +
    collection +
    '</div>' +
    btn('Depart', 'depart', '', 'witch primary')
  );
}
