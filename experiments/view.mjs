import {playableCharacters} from '../roster.mjs';
import {directions} from './school.mjs';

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

const tileRect = ([x, y]) => [x * 122, y * 122, 100, 100];
function centerOf([x, y, w, h]) { return [x + w / 2, y + h / 2]; }
function doorway([x, y, w, h], dir) {
  return ({n: [x + w / 2, y], s: [x + w / 2, y + h], w: [x, y + h / 2], e: [x + w, y + h / 2]})[dir];
}
const position = ([x, y]) => 'left:' + x + 'px;top:' + y + 'px';
const rectStyle = ([x, y, w, h]) => position([x, y]) + ';width:' + w + 'px;height:' + h + 'px';
const lineStyle = (a, b) => rectStyle([Math.min(a[0], b[0]), Math.min(a[1], b[1]),
  Math.max(3, Math.abs(a[0] - b[0])), Math.max(3, Math.abs(a[1] - b[1]))]);
const roomFlag = room => room.boss ? 'Bell' : room.features.length ? room.features.length + (room.features.length === 1 ? ' feature' : ' features') :
  room.state === 'scouted' ? 'Revealed' : 'Cleared';

export function interiorGrid(view, selected, compact = false) {
  if (!view.grid) return '';
  const room = view.rooms.find(entry => entry.current);
  const exits = view.doors.filter(door => door.from === room.id);
  const connections = view.connections.filter(edge => edge.from === room.id || edge.to === room.id);
  const preview = selected?.[0] === 'cell' ? view.grid.moves.find(move => move.cell.join() === selected[1])?.route?.cells :
    selected?.[0] === 'feature' ? room.features.find(feature => feature.id === selected[1])?.route?.cells : null;
  return '<div class="interior-grid' + (compact ? ' on-plan' : '') + '" aria-label="' + esc(room.name) + ' interior">' +
    view.grid.moves.map(({cell, route}) => {
      const key = cell.join();
      const here = key === view.grid.cell.join();
      const blocked = view.grid.blocked.some(square => square.join() === key);
      const feature = room.features.find(entry => entry.at.join() === key);
      const exit = exits.find(door => directions[door.dir].cell.join() === key);
      const connection = connections.find(edge => {
        const dir = edge.from === room.id ? edge.dir : directions[edge.dir].opposite;
        return directions[dir].cell.join() === key;
      });
      const target = connection && (connection.from === room.id ? connection.to : connection.from);
      const otherRoom = target && view.rooms.find(entry => entry.id === target);
      const label = here ? 'Party' : feature ? feature.name : exit || connection ? 'Door' : blocked ? 'Furniture' : 'Floor';
      const style = ['grid-cell', here && 'party-cell', blocked && 'blocked', feature && 'feature-cell',
        (exit || connection) && 'exit-cell', preview?.some(point => point.join() === key) && 'route-cell'].filter(Boolean).join(' ');
      const title = label + ', column ' + (cell[0] + 1) + ', row ' + (cell[1] + 1);
      const text = here ? '●' : feature ? '◇' : exit || connection ? '▯' : blocked ? '▧' : '·';
      if (blocked) return '<span class="' + style + '" title="' + esc(title) + '">' + text + '</span>';
      if (exit) return command(text, 'inspect-door', exit.id, {style, extra: 'aria-label="' + esc(exit.label + ' · ' + directions[exit.dir].name) + '"'});
      if (otherRoom && !connection.locked) return command(text, 'inspect-room', otherRoom.id, {style, extra: 'aria-label="' + esc('Door to ' + otherRoom.name) + '"'});
      return command(text, feature ? 'inspect-feature' : 'inspect-cell', feature?.id ?? key, {
        style, off: !route, extra: 'aria-label="' + esc(title) + '" title="' + esc(title) + '"',
      });
    }).join('') + '</div>';
}

export function schoolMap(view, zoom, selected, local) {
  const tiles = view.settings.map === 'tiles';
  const appendGrid = !tiles && view.grid && zoom >= 1.5;
  const roomRects = Object.fromEntries(view.rooms.map(room => [room.id, tiles ? tileRect(room.tile) : room.rect]));
  const squares = Object.values(roomRects);
  const left = Math.min(...squares.map(rect => rect[0])) - 36;
  const top = Math.min(...squares.map(rect => rect[1])) - 36;
  const width = Math.max(...squares.map(([x, , w]) => x + w)) - left + 36;
  const height = Math.max(...squares.map(([, y, , h]) => y + h)) - top + 36;
  const translate = ([x, y]) => [(x - left) * zoom, (y - top) * zoom];
  const scaled = ([x, y, w, h]) => [...translate([x, y]), w * zoom, h * zoom];

  const [kind, id] = selected ?? [];
  const selectedDoor = view.doors.find(door => kind === 'door' && door.id === id);
  const selectedRoom = view.rooms.find(room => (kind === 'room' && id === room.id) || selectedDoor?.to === room.id);
  const feature = view.rooms.find(room => room.current)?.features.find(entry => kind === 'feature' && entry.id === id);
  const route = selectedDoor?.route ?? selectedRoom?.route ?? feature?.route;
  const onPath = name => route?.rooms.includes(name);
  const names = Object.fromEntries(view.rooms.map(room => [room.id, room.name]));
  const followsRoute = (from, to) => route?.rooms.some((name, index) =>
    name === names[from] && route.rooms[index + 1] === names[to]);
  const lines = view.connections.filter(edge => edge.from in roomRects && edge.to in roomRects).map(edge => {
    const a = translate(doorway(roomRects[edge.from], edge.dir));
    const b = translate(doorway(roomRects[edge.to], directions[edge.dir].opposite));
    return '<span aria-hidden="true" class="connector' + (edge.locked ? ' locked' : '') +
      (followsRoute(edge.from, edge.to) || followsRoute(edge.to, edge.from) ? ' on-route' : '') + '" style="' + lineStyle(a, b) + '"></span>';
  }).join('');

  const rooms = view.rooms.map(room => {
    const style = ['map-room', room.state, room.shape, room.current && 'current', room.boss && 'boss-room',
      selectedRoom?.id === room.id && 'selected', onPath(room.name) && 'on-route'].filter(Boolean).join(' ');
    const party = room.current && view.settings.movement !== 'free' ? '<span class="party-token" aria-hidden="true"></span>' : '';
    const tools = room.features.some(feature => feature.options.some(option => option.choices?.some(choice => choice.held)));
    const attributes = ' ' + active(selectedRoom?.id === room.id) + ' aria-label="' + esc(room.name + ', ' + roomFlag(room)) + '"';
    return '<div class="' + style + '" style="' + rectStyle(scaled(roomRects[room.id])) + '">' +
      '<button type="button" class="room-label" data-do="inspect-room" data-value="' + room.id + '"' + attributes + '>' +
      '<strong>' + esc(room.name) + '</strong><small>' + esc(roomFlag(room)) + (tools ? ' · Tool ready' : '') + '</small>' +
      (!appendGrid ? party : '') + '</button>' + (appendGrid && room.current ? interiorGrid(view, selected, true) : '') + '</div>';
  }).join('');

  const doors = view.doors.map(door => {
    const at = translate(doorway(roomRects[door.from], door.dir));
    const flags = ['map-door', door.dir, door.boss && 'boss-door', door.closed && 'closed',
      (door.id === selectedDoor?.id || door.to === selectedRoom?.id) && 'selected'].filter(Boolean).join(' ');
    const from = view.rooms.find(room => room.id === door.from)?.name;
    const label = directions[door.dir].name + ' door from ' + from + ' · ' + door.label + (door.closed ? ' · Closed' : '');
    return command(door.boss ? '!' : door.closed ? '×' : '+', 'inspect-door', door.id, {
      style: flags, extra: 'style="' + position(at) + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"',
    });
  }).join('');

  const frame = '<div class="map-scroll" tabindex="0" role="region" aria-label="School map. Use arrow keys to pan.">' +
    '<div class="map-paper ' + (tiles ? 'tiles-paper' : 'floor-paper') + '"><div class="map-plan" style="width:' +
    width * zoom + 'px;height:' + height * zoom + 'px">' + lines + rooms + doors + '</div></div></div>';
  const current = view.rooms.find(room => room.current);
  return '<section class="map-panel"><div class="map-tools"><div><h2>' + esc(view.layout) + '</h2><small>' +
    (local ? esc(current.name) + ' interior' : tiles ? 'Room tile map' : 'Schematic floor plan') +
    '</small></div><div class="map-controls">' +
    (view.grid && tiles ? command(local ? 'School map' : 'Room grid', 'toggle-local', '', {extra: active(local)}) : '') +
    (!local ? command('−', 'zoom', '-1', {off: zoom <= 0.65, extra:'aria-label="Zoom out"'}) +
      command('+', 'zoom', '1', {off: zoom >= 2.6, extra:'aria-label="Zoom in"'}) +
      command('Center', 'center', '', {extra:'aria-label="Recenter map"'}) : '') +
    '</div></div>' + (local ? '<div class="local-room"><h3>' + esc(current.name) + '</h3>' +
      interiorGrid(view, selected) + '<p>Choose a floor square, feature or doorway.</p></div>' : frame) + '</section>';
}
