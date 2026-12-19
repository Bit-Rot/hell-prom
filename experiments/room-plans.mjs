// Furniture is drawn in plan view. Keep the center open for the encounter
// or party, with the bottom strip reserved for the room name.
function repeat(symbol, points) {
  return points.map(([x, y]) => '<g transform="translate(' + x + ' ' + y + ')">' + symbol + '</g>').join('');
}

const desk = '<rect width="15" height="8" rx="1"/><path d="M4 10v2h7v-2"/>';
const table = '<rect width="27" height="10" rx="2"/><path d="M2-3h23M2 13h23"/>';
const bed = '<rect width="19" height="33" rx="2"/><rect x="3" y="3" width="13" height="7" rx="2"/><path d="M0 13h19"/>';
const stacks = '<path d="M0 0h10v48H0zM0 12h10M0 24h10M0 36h10"/>';
const lab = '<rect width="23" height="13" rx="2"/><circle cx="6" cy="6.5" r="3"/><path d="M13 4h6v5h-6z"/>';
const seats = '<path d="M0 0h23v6H0zM8 0v6m7-6v6"/>';
const plant = '<circle r="7"/><path d="M0-4v8M-4 0h8"/>';
const locker = '<path d="M0 0h28v8H0zM7 0v8m7-8v8m7-8v8"/>';
const board = '<path d="M27 8h46v4H27z"/>';
const fixtures = {
  lobby: '<circle cx="50" cy="46" r="22"/><circle cx="50" cy="46" r="18"/>' +
    '<path d="m50 31 3.5 11.5L65 46l-11.5 3.5L50 61l-3.5-11.5L35 46l11.5-3.5z"/>' +
    repeat(plant, [[16, 16], [84, 16]]) + '<path d="M9 55h7v19H9zM84 55h7v19h-7z"/>',
  hall: repeat(locker, [[8, 9], [64, 9], [8, 66], [64, 66]]) +
    '<path d="M12 36h76M12 49h76" fill="none"/>',
  math: board + repeat(desk, [[15, 23], [42, 23], [69, 23], [15, 45], [42, 45], [69, 45]]),
  english: board + repeat(desk, [[14, 23], [14, 45], [70, 23], [70, 45], [31, 61], [54, 61]]),
  nurse: repeat(bed, [[12, 14], [69, 14]]) + '<path d="M46 20h8v8h8v8h-8v8h-8v-8h-8v-8h8z"/>',
  library: repeat(stacks, [[11, 16], [27, 16], [63, 16], [79, 16]]),
  auditorium: '<path d="M13 9h74v12Q50 32 13 21z"/>' +
    repeat(seats, [[17, 34], [60, 34], [17, 48], [60, 48], [17, 62], [60, 62]]),
  cafe: repeat(table, [[12, 19], [61, 19], [12, 52], [61, 52]]),
  science: repeat(lab, [[13, 14], [64, 14], [13, 51], [64, 51]]) + board,
  shop: '<path d="M10 10h24v9H19v17h-9zM66 10h24v26h-9V19H66zM28 50h44v14H28z"/>' +
    '<circle cx="50" cy="57" r="5"/><path d="M50 48v18"/>',
  pool: '<rect x="12" y="12" width="76" height="58" rx="4"/>' +
    '<path d="M14 27h72M14 41h72M14 55h72" stroke-dasharray="4 4"/><path d="M21 12v7h8v-7m42 58v-7h8v7"/>',
  courtyard: repeat(plant, [[16, 17], [34, 17], [66, 17], [84, 17], [16, 65], [84, 65]]) +
    '<circle cx="50" cy="46" r="15"/><circle cx="50" cy="46" r="8"/>',
  gym: '<rect x="17" y="8" width="66" height="64"/><path d="M17 40h66M37 8v13h26V8M37 72V59h26v13"/>' +
    '<circle cx="50" cy="40" r="10"/>',
  security: '<path d="M14 12h72v25H75V23H25v14H14zM17 8h17m8 0h16m8 0h17"/>' +
    '<rect x="43" y="29" width="14" height="12" rx="3"/>',
  utility: repeat(locker, [[10, 10], [10, 22], [62, 10], [62, 22]]) +
    '<rect x="13" y="48" width="17" height="22" rx="2"/><circle cx="21.5" cy="57" r="5"/>',
  council: repeat(plant, [[15, 15], [85, 15]]) +
    '<rect x="42" y="12" width="16" height="12" rx="3"/><rect x="29" y="25" width="42" height="17" rx="2"/>' +
    '<path d="M28 51h13v12H28zM59 51h13v12H59z"/>',
  music: '<path d="M24 55V20c0-12 23-14 27-2s25 9 25 25v12zM24 44h52M38 62h24v8H38z"/>' +
    '<path d="M31 44v7m6-7v7m6-7v7m12-7v7m6-7v7m6-7v7"/>',
  art: repeat('<circle r="12"/><circle cx="-7" cy="0" r="2"/><circle cx="6" cy="4" r="2"/>',
    [[25, 24], [75, 24], [25, 57], [75, 57]]),
  bell: '<path d="M21 12h58v58H21zM21 12l58 58m0-58L21 70"/>' +
    '<circle cx="50" cy="41" r="22"/><circle cx="50" cy="41" r="14"/><circle cx="50" cy="41" r="4"/>',
};

// Lay out furnishings in square units so the long rooms keep their proportions.
const tall = {
  nurse: repeat(bed, [[12, 14], [69, 14], [12, 118], [69, 118]]) +
    '<path d="M46 22h8v8h8v8h-8v8h-8v-8h-8v-8h8zM12 62h20v9H12zM68 62h20v9H68z"/>',
  math: board + repeat(desk, [28, 53, 113, 138].flatMap(y => [[15, y], [42, y], [69, y]])),
  bell: '<path d="M15 21h70v134H15zM15 21l70 134m0-134L15 155"/>' +
    '<circle cx="50" cy="88" r="25"/><circle cx="50" cy="88" r="16"/><circle cx="50" cy="88" r="4"/>',
  hall: repeat(locker, [[8, 12], [64, 12], [8, 153], [64, 153]]) +
    '<path d="M43 23v128M57 23v128" fill="none"/>',
  science: board + repeat(lab, [[13, 25], [64, 25], [13, 60], [64, 60], [13, 119], [64, 119]]),
  art: repeat(plant, [[14, 16], [86, 16]]) + repeat(table, [[12, 39], [61, 39], [12, 126], [61, 126]]),
  library: repeat(stacks, [[11, 18], [27, 18], [63, 18], [79, 18], [11, 110], [27, 110], [63, 110], [79, 110]]),
  utility: repeat(locker, [[10, 15], [10, 28], [62, 15], [62, 28]]) +
    '<rect x="13" y="116" width="26" height="35" rx="3"/><circle cx="26" cy="133" r="8"/>',
};
const wide = {
  hall: repeat(locker, [[10, 10], [45, 10], [127, 10], [162, 10], [10, 66], [45, 66], [127, 66], [162, 66]]) +
    '<path d="M12 37h176M12 51h176" fill="none"/>',
  cafe: repeat(table, [19, 52].flatMap(y => [[12, y], [51, y], [122, y], [161, y]])),
  courtyard: repeat(plant, [[16, 17], [40, 17], [160, 17], [184, 17], [16, 65], [184, 65]]) +
    '<circle cx="100" cy="46" r="21"/><circle cx="100" cy="46" r="11"/>',
  auditorium: '<path d="M33 9h134v12Q100 32 33 21z"/>' +
    repeat(seats, [34, 51].flatMap(y => [[17, y], [49, y], [128, y], [160, y]])),
  gym: '<path d="M20 9h160v62H20zM100 9v62M20 27h22v26H20M180 27h-22v26h22"/>' +
    '<circle cx="100" cy="40" r="15"/>',
};

export function roomPlan(id, aspect = 1) {
  const drawing = aspect === .5 ? tall[id] : aspect === 2 ? wide[id] : null;
  const size = !drawing ? '100 100' : aspect === .5 ? '100 200' : '200 100';
  return '<svg class="room-plan" viewBox="0 0 ' + size + '" preserveAspectRatio="none" aria-hidden="true" ' +
    'stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">' + (drawing ?? fixtures[id]) + '</svg>';
}
