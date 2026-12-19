import {playableCharacters} from '../roster.mjs';
import {roomPlan} from './room-plans.mjs';
import {thresholds} from './school.mjs';
import {featureIcon, glyph, itemIcon} from './map-icons.mjs';

export const esc = value => String(value ?? '').replace(/[&<>"']/g,
  char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
export const disabled = condition => condition ? ' disabled' : '';
export const active = condition => ' aria-pressed="' + Boolean(condition) + '"';
export function command(label, type, value = '', {style = '', off = false, extra = ''} = {}) {
  return '<button type="button" class="' + style + '" data-do="' + type + '" data-value="' + esc(value) + '"' +
    disabled(off) + ' ' + extra + '>' + esc(label) + '</button>';
}
export function portraits(party) {
  return '<div class="portraits" aria-label="Party">' + party.map(id => {
    const name = playableCharacters[id].name;
    return '<img src="./assets/party/' + id + '.webp" alt="' + esc(name) + '" title="' + esc(name) + '" width="44" height="44">';
  }).join('') + '</div>';
}


export function iconButton(label, type, value, content, style = '', off = false, extra = '') {
  return '<button type="button" class="' + style + '" data-do="' + type + '" data-value="' + esc(value) +
    '" aria-label="' + esc(label) + '" title="' + esc(label) + '"' + disabled(off) + ' ' + extra + '>' + content + '</button>';
}

export function uses(feature, id) {
  return feature.options.some(option => option.choices?.some(choice => choice.id === id));
}

function featurePin(room, feature, highlight, at) {
  const resources = feature.options.flatMap(option => option.choices ?? []);
  const requirement = resources.find(resource => resource.held) ?? resources[0];
  const enabled = feature.options.some(option => option.allowed);
  const matches = !highlight || uses(feature, highlight);
  const style = ['feature-pin', enabled ? 'ready' : 'requires', !matches && 'dim',
    highlight && matches && 'matched'].filter(Boolean).join(' ');
  const title = [feature.name, room.name, resources.map(resource => resource.name + ' ×' + resource.held).join(' or '),
    ...feature.options.map(option => option.effects)].filter(Boolean).join(' · ');
  return iconButton(title, 'inspect-feature', room.id + '/' + feature.id, featureIcon(feature.id) +
    (requirement ? '<i>' + itemIcon(requirement.id) + '</i>' : ''), style, false, at);
}

const position = ([x, y]) => 'left:' + x + 'px;top:' + y + 'px';
const cellCenter = ([x, y, w, h], [cx, cy]) => [x + w * (cx + .5) / 5, y + h * (cy + .5) / 5];
const at = point => 'style="' + position(point) + '"';
const tile = ([x, y]) => [x, y, 1, 1];
function wall([x, y, w, h], dir, offset) {
  return ({n:[x + w * offset, y], s:[x + w * offset, y + h], w:[x, y + h * offset], e:[x + w, y + h * offset]})[dir];
}
const encounterMarks = {'Boss':'crown', 'Standard fight':'blade', 'Elite':'flame', 'Mystery':'question', 'Healing':'heart', 'Safe':'check'};

function roomArt(room, rect, view, highlight, southExit) {
  const [, , w, h] = rect;
  const visited = room.state === 'visited';
  const style = 'style="' + position(rect) + ';width:' + w + 'px;height:' + h + 'px"';
  const buttons = [];
  const interior = view.settings.movement === 'interior';
  if (visited && interior && room.current) {
    for (const move of view.grid.moves) {
      const cell = move.cell;
      if (room.features.some(feature => feature.at.join() === cell.join())) continue;
      const pos = at(cellCenter([0, 0, w, h], cell));
      buttons.push(move.route ? iconButton('Move to column ' + (cell[0] + 1) + ', row ' + (cell[1] + 1),
        'inspect-cell', cell.join(), '', 'walk-cell', false, pos) : '<span class="obstacle" ' + pos + '></span>');
    }
  }
  if (visited || highlight) {
    for (const feature of room.features) {
      if (!visited && !uses(feature, highlight)) continue;
      buttons.push(featurePin(room, feature, highlight, at(cellCenter([0, 0, w, h], feature.at))));
    }
  }
  const {encounter} = room;
  const combat = !visited ? '<span class="encounter-tag">' + glyph(encounterMarks[encounter.name]) +
    (encounter.damage ? '−' + encounter.damage : esc(encounter.name)) + '</span>' : '';
  return '<div class="map-room ' + room.state + (southExit ? ' south-exit' : '') + (room.current ? ' current' : '') + (room.boss ? ' boss-room' : '') +
    '" data-room="' + room.id + '" ' + style + '>' + roomPlan(room.id, w / h) +
    iconButton(room.name + ', ' + (visited ? room.features.length + ' features' : encounter.name),
      'inspect-room', room.id, '<strong>' + esc(room.name) + '</strong>' + combat, 'room-label') + buttons.join('') + '</div>';
}

export const minimumZoom = .6;
export const floorUnit = 160;
export function mapBounds(view) {
  const tiles = view.settings.map === 'tiles';
  const unit = (tiles ? 176 : floorUnit) * (view.settings.movement === 'interior' ? 1.48 : 1);
  const rects = Object.fromEntries(view.rooms.map(room => [room.id, tiles ? tile(room.tile) : room.rect]));
  const boxes = Object.values(rects);
  const left = Math.min(...boxes.map(rect => rect[0]));
  const top = Math.min(...boxes.map(rect => rect[1]));
  const width = Math.max(...boxes.map(([x, , w]) => x + w)) - left;
  const height = Math.max(...boxes.map(([, y, , h]) => y + h)) - top;
  return {tiles, unit, rects, left, top, width, height};
}

export function schoolMap(view, zoom, highlight, selection, scouting) {
  const {tiles, unit, rects, left, top, width, height} = mapBounds(view);
  const interior = view.settings.movement === 'interior';
  const cell = Math.round(unit * zoom);
  for (const [id, [x, y, w, h]] of Object.entries(rects)) {
    rects[id] = [(x - left) * cell, (y - top) * cell, w * cell, h * cell];
  }
  const rooms = view.rooms.map(room => roomArt(room, rects[room.id], view, highlight,
    view.doors.some(door => door.from === room.id && door.dir === 's'))).join('');
  const threshold = door => wall(rects[door.from], door.dir[0], tiles ? .5 : door.offset);
  const openings = view.connections.filter(edge => !view.doors.some(door => door.to &&
    [edge.from, edge.to].includes(door.from) && [edge.from, edge.to].includes(door.to))).map(edge =>
      '<span class="passage ' + edge.dir + (edge.locked ? ' locked' : '') + '" ' + at(threshold(edge)) + '>' +
      (edge.locked ? glyph('lock') : '') + '</span>').join('');
  const doors = view.doors.map(door => {
    const from = view.rooms.find(room => room.id === door.from).name;
    const cost = door.route?.cost ?? 0;
    const fee = scouting ? door.scouting === 1 ? '1 scout charge' : door.scouting + ' scout charges' : cost + ' MP';
    const label = (scouting ? 'Scout ' : '') + thresholds[door.dir].name + ' door from ' + from + ' · ' + door.label +
      (door.closed ? ' · Closed' : scouting && !door.scouting ? ' · Unavailable' : scouting || cost ? ' · ' + fee : '');
    const warning = door.boss ? glyph('crown') : door.closed ? glyph('lock') : '';
    const style = 'map-door ' + door.dir[0] + (door.boss ? ' boss-door' : door.closed ? ' closed' : '');
    const off = scouting ? !door.scouting || door.scouting > view.charges : door.closed || !door.route || cost > view.movement;
    const mark = scouting && door.scouting ? glyph('scout') : glyph('door');
    const price = !scouting && cost && !door.closed ? '<sup>' + cost + '</sup>' : '';
    return iconButton(label, scouting ? 'scout' : 'enter', door.id, mark + warning + price, style, off, at(threshold(door)));
  }).join('');
  const [kind, key] = selection ?? [];
  let route;
  if (kind === 'feature') {
    const [id, feature] = key.split('/');
    route = view.rooms.find(room => room.id === id)?.features.find(entry => entry.id === feature)?.route;
  } else if (kind === 'room') route = view.rooms.find(room => room.id === key)?.route;
  else if (kind === 'cell') route = view.grid.moves.find(move => move.cell.join() === key)?.route;
  const trail = route?.trail.slice(1).map(([room, cell]) =>
    '<span class="path-dot" ' + at(cellCenter(rects[room], cell)) + '></span>').join('') ?? '';
  const token = !view.showParty ? '' :
    '<span class="party-token" role="img" aria-label="Party location" ' + at(cellCenter(rects[view.current], view.grid?.cell ?? [2, 2])) +
    '><img alt="" src="./assets/party/' + view.settings.party[0] + '.webp"></span>';
  return '<div class="map-scroll" role="region" tabindex="0" aria-label="School map. Arrow keys pan the map.">' +
    '<div class="map-paper' + (tiles ? '' : ' floor-paper') + '" style="--cell:' + cell + 'px"><div class="map-plan ' + (scouting ? 'scouting ' : '') + (tiles ? 'tiles' : 'floor') + (interior ? ' inside' : '') + (cell < 132 ? ' compact' : '') +
    '" style="width:' + width * cell + 'px;height:' + height * cell + 'px;--scale:' + cell / 176 + '">' +
    rooms + openings + doors + trail + token + '</div></div></div>';
}

// Use the same grid coordinates as the pathfinder. Each doorway crossing adds
// a waypoint in the next room; turns around furniture stay visible in motion.
export function animateParty(root, trail, interior) {
  const token = root.querySelector('.party-token');
  if (!token || !trail?.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const frames = trail.map(([id, cell]) => {
    const room = root.querySelector('[data-room="' + id + '"]');
    const point = cellCenter([room.offsetLeft, room.offsetTop, room.offsetWidth, room.offsetHeight],
      interior ? cell : [2, 2]);
    return {left:point[0] + 'px', top:point[1] + 'px'};
  });
  if (frames.length > 1) return token.animate(frames, {duration:(frames.length - 1) * (interior ? 135 : 240), easing:'ease-in-out'});
}
