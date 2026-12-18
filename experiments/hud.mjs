import {command, esc, iconButton, portraits, uses} from './view.mjs';
import {glyph, itemIcon} from './map-icons.mjs';
import {items} from './config.mjs';

export const featureKey = (room, feature) => room.id + '/' + feature.id;
export function findFeature(view, key) {
  const [id, featureId] = key.split('/');
  const room = view.rooms.find(room => room.id === id);
  return {room, feature:room?.features.find(feature => feature.id === featureId)};
}

function knownUses(view, item) {
  return view.rooms.flatMap(room => room.features.filter(feature => uses(feature, item))
    .map(feature => ({room, feature})));
}

export function itemDetail(view, item) {
  const held = view.inventory.find(entry => entry.id === item);
  const known = knownUses(view, item);
  return '<h2>' + esc(items[item].name) + ' ×' + (held?.amount ?? 0) + '</h2>' +
    '<p>' + esc(items[item].effect) + '</p>' +
    (held?.usable ? command('Use ' + held.name, 'action', JSON.stringify({type:'item', item}), {style:'accent'}) : '') +
    (known.length ? '<h3>Known uses</h3>' + known.map(({room, feature}) =>
      command(room.name + ' · ' + feature.name, 'inspect-feature', featureKey(room, feature))).join('') +
      command('Highlight on map', 'highlight', item, {style:'accent'}) :
      held?.usable ? '' : '<p>No known uses yet.</p>');
}

export function competingUses(view, feature) {
  const resources = new Set(feature.options.flatMap(option => option.choices?.map(choice => choice.id) ?? []));
  const alternatives = new Map();
  for (const id of resources) {
    for (const entry of knownUses(view, id)) {
      if (entry.feature === feature) continue;
      const key = featureKey(entry.room, entry.feature);
      if (!alternatives.has(key)) alternatives.set(key, {...entry, tools:[]});
      alternatives.get(key).tools.push(items[id].name);
    }
  }
  if (!alternatives.size) return '';
  return '<div class="other-uses"><strong>Other known uses</strong>' +
    [...alternatives].map(([key, {room, feature, tools}]) =>
      '<small>' + esc(tools.join(' or ')) + '</small>' +
      command(room.name + ' · ' + feature.name, 'inspect-feature', key)).join('') + '</div>';
}

function stat(mark, label, value, text, warn = false) {
  return '<span class="stat ' + mark + (warn ? ' warning' : '') + '" title="' + esc(label) + '">' + glyph(mark) +
    '<b>' + esc(value) + '</b><small>' + esc(text) + '</small><span class="sr-only">' + esc(label) + '</span></span>';
}

export function hud(view, zoom, highlight) {
  const remaining = view.allowance - view.turn;
  const time = view.bell ? 'Bell rung' : remaining + (remaining === 1 ? ' turn left' : ' turns left');
  const danger = view.bell || remaining <= 1;
  const controls = iconButton('Zoom out', 'zoom', '-1', glyph('minus'), '', zoom <= .72) +
    iconButton('Recenter map', 'center', '', glyph('center')) +
    iconButton('Zoom in', 'zoom', '1', glyph('plus'), '', zoom >= 2.6);
  const inventory = view.inventory.map(item => iconButton(item.name + ' ×' + item.amount, 'inspect-item', item.id,
    itemIcon(item.id) + '<span>' + esc(item.name) + '</span> ×' + item.amount, 'tool' + (highlight === item.id ? ' highlight' : ''))).join('');
  return '<div class="hud-top">' + portraits(view.settings.party) +
    '<div class="stats">' + stat('heart', 'Party HP', view.hp + '/' + view.maxHp, 'HP') +
    stat('bell', time, view.bell ? '!' : remaining, view.bell ? 'Bell rung' : 'Turns', danger) +
    (view.settings.knowledge === 'scouting' ? stat('scout', 'Scouting charges', view.charges, 'Scout') : '') +
    stat('supplies', 'Unbanked supplies', view.supplies, 'Supplies') +
    (view.movementLimit ? stat('steps', 'Movement points', view.movement + '/' + view.movementLimit, 'Move') : '') + '</div>' +
    iconButton('Expedition menu', 'inspect-menu', '', glyph('menu'), 'menu-button') + '</div>' +
    '<div class="hud-bottom"><div class="location"><small>' + esc(view.act) + '</small><strong>' + esc(view.layout) + '</strong></div>' +
    '<div class="inventory" aria-label="Inventory">' + inventory +
    (highlight ? command('Clear highlight', 'highlight') : '') + '</div>' +
    '<div class="commands">' +
    (view.movementLimit ? iconButton('Spend a turn · Refresh movement', 'action', JSON.stringify({type:'rest'}),
      glyph('reroll') + ' Refresh · 1 turn', 'refresh', view.movement === view.movementLimit) : '') +
    (view.directBoss ? command('Face the boss', 'action', JSON.stringify({type:'boss'}), {style:'danger'}) : '') +
    '</div><div class="map-controls">' + controls + '</div></div>';
}
