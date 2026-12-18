import {active, command, esc, portraits} from './view.mjs';
import {roomPlan} from './room-plans.mjs';
import {rooms} from './school.mjs';
import {glyph} from './map-icons.mjs';

const squares = ['nurse', 'library', 'auditorium', 'cafe', 'lobby', 'science', 'shop', 'math', 'pool'];

// Coordinates and footprints on the shared 4 × 3 floor grid, in back-to-front order.
const plan = [
  ['auditorium', 0, 0, 2, 2], ['nurse', 0, 2, 1, 1], ['cafe', 2, 0, 2, 1],
  ['science', 1, 2, 1, 1], ['lobby', 2, 1, 1, 1], ['shop', 2, 2, 1, 1], ['library', 3, 1, 1, 2],
];
// Six corners of each source drawing in its own 400-unit frame. Trim the
// backdrop and register the front two edges to the floor lattice.
const common = [7, 141, 200, 39, 393, 141, 287, 200, 387, 287];
const outlines = {
  auditorium: [13, 136, 201, 32, 385, 133, 270, 201, 381, 270],
  cafe: [2, 115, 103, 60, 389, 209, 291, 257, 365, 226],
  library: [10, 193, 300, 32, 398, 85, 178, 136, 368, 295],
};
function isoRoom([id, x, y, width, depth], selected) {
  const [l, tl, tx, ty, right, tr, br, bx, bottom, bl] = outlines[id] ?? common;
  const span = (width + depth) * 100;
  const scale = span / (right - l);
  const left = (x - y - depth + 3) * 100;
  const foot = 160 + (x + y + width + depth) * 50;
  const style = 'left:' + (left - l * scale) / 7 + '%;top:' + (foot - bottom * scale) / 5.1 +
    '%;width:' + 400 * scale / 7 + '%;clip-path:polygon(' +
    [[l, tl], [tx, ty], [right, tr], [right, br], [bx, bottom], [l, bl]]
      .map(([x, y]) => x / 4 + '% ' + y / 4 + '%').join(',') + ')';
  const image = '<img draggable="false" alt="" src="./experiments/studies/' + id + '.webp">';
  return artTile(id, image, style, selected, width + ' × ' + depth);
}
function artTile(id, image, style, selected, size) {
  const label = rooms[id].name + ' · ' + size;
  return '<button type="button" class="art-tile" title="' + esc(label) + '" aria-label="' + esc(label) +
    '" data-do="art-room" data-value="' + id + '" style="' + style + '"' + active(selected === id) +
    '>' + image + '</button>';
}

export function artView(mode, selected, zoom) {
  const iso = mode === 'iso';
  const arrangement = iso ? plan.map(entry => isoRoom(entry, selected)).join('') :
    squares.map(id => artTile(id, roomPlan(id), '', selected, '1 × 1')).join('');
  const focus = plan.find(([id]) => id === selected);
  const size = iso && focus ? focus[3] + ' × ' + focus[4] : '1 × 1';
  return '<main class="art-page"><div class="study-switch">' +
    command('Top-down tiles', 'art-mode', 'top', {extra:active(!iso)}) +
    command('Isometric rooms', 'art-mode', 'iso', {extra:active(iso)}) +
    command(zoom ? 'Fit map' : 'Zoom in', 'art-zoom') + '</div>' +
    '<div class="art-viewport"><div class="art-stage ' + (iso ? 'isometric' : 'overhead') +
    (zoom ? ' zoomed' : '') + '">' + arrangement + '</div></div>' +
    '<div class="study-foot">' + portraits(['max','felix','riley']) + '<span>' + glyph('heart') + ' 24/32</span><span>' +
    glyph('bell') + ' 4</span><strong>' + esc(rooms[selected]?.name ?? 'Select a room') +
    (selected ? ' · ' + size : '') + '</strong></div></main>';
}
