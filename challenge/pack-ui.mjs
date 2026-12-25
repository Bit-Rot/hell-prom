import { btn } from './card-ui.mjs?v=65';
import { itemIcon as icon } from './item-art.mjs';
import { provisions, price, bill, balance, limit, trinkets, inventoryActions } from './inventory.mjs';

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
export function pack(r, selection) {
  const lobby = r.status === 'lobby',
    overflow = r.loot.length > 0;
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
  const tile = (s, i) =>
    s
      ? btn(
          stack(s),
          'inspectItem',
          i,
          'cell' + (String(i) === selection ? ' selected' : ''),
          false,
          'aria-label="' + s.item + ' × ' + s.qty + '"',
        )
      : '<span class="cell"></span>';
  const active = selection === 'active';
  const chosen = active ? r.equipped && { item: r.equipped, qty: 1 } : r.bag[selection];
  const equipped =
    '<div class="worn">' +
    (r.equipped ? tile({ item: r.equipped, qty: 1 }, 'active') : '<span class="cell">◇</span>') +
    '<small>Equipped</small></div>';
  const grid =
    '<div class="kit"><div class="bag">' +
    Array.from({ length: r.settings.capacity }, (_, i) => tile(r.bag[i], i)).join('') +
    '</div>' +
    equipped +
    '</div>';
  let detail = '';
  if (chosen) {
    const { item, qty } = chosen,
      i = Number(selection);
    const actions = [];
    if (overflow) {
      if (!active) actions.push(action('Replace', 'replaceLoot', i));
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
    const desc =
      trinkets[item]?.description ?? { Gem: gold(25), Heirloom: '1 Cinder', Food: '+4 HP' }[item] ?? '';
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
  if (overflow) {
    const first = r.loot[0];
    return (
      '<h2>Loot</h2><div class="incoming-loot">' +
      r.loot.map((s) => '<span>' + stack(s) + '</span>').join('') +
      '</div><strong>' +
      first.item +
      '</strong> ' +
      (trinkets[first.item]?.description ?? '') +
      grid +
      detail +
      '<div class="loot-actions">' +
      action('Discard ' + first.item, 'discardLoot') +
      action('Leave all', 'leaveLoot') +
      '</div>'
    );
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
