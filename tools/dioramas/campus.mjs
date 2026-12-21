// Campus assembly. World Y is up, +X/+Z face the camera. Attachments are
// local to the object, so hiding or moving a placement keeps all its pieces.
import { registerGrid, boxLandmarks } from '../../.agents/skills/texture-projection/scripts/register.mjs';
import { box } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { boxPins } from '../../.agents/skills/texture-projection/scripts/project.mjs';
import { furniture } from './furniture.mjs';
import { layouts, dioramas } from '../../isometric/exterior.mjs';
import { rooms as specs, caches } from '../../isometric/content.mjs';

// The lower edge hangs from measured contact points on the painted floor.
const hems = {
  math: ['fringe', 0],
  bell: ['fringe', 1],
  utility: ['fringe', 2],
  security: ['fringe', 3],
  library: ['trim', 0],
  cafe: ['trim', 1],
  music: ['trim', 2],
  gym: ['trim', 3],
  art: ['rays', 1],
  courtyard: ['rays', 2],
  science: ['rays', 3],
};
const grounds = {
  paving: ['lobby', 'english', 'science', 'utility'],
  timber: ['shop', 'music', 'council', 'art'],
  dining: ['cafe', 'library'],
  slate: ['math', 'bell'],
  courts: ['gym', 'courtyard'],
  yard: ['security'],
};
// Stepped profiles need separate registrations for the upper and lower ledges.
// Ordered corners are back, right, front, left and the three visible feet.
const fitted = {
  seat: [
    [1121, 113],
    [1473, 313],
    [1400, 351],
    [1047, 155],
    [1474, 380],
    [1400, 418],
    [1046, 206],
  ],
  riser: [
    [1094, 180],
    [1409, 359],
    [1365, 405],
    [1032, 219],
    [1406, 429],
    [1365, 455],
    [1032, 261],
  ],
  keyboard: [
    [163, 44],
    [444, 208],
    [362, 264],
    [69, 102],
    [443, 410],
    [361, 455],
    [70, 310],
  ],
  manual: [
    [84, 211],
    [352, 365],
    [312, 397],
    [55, 243],
    [352, 383],
    [312, 415],
    [55, 266],
  ],
  tray: [
    [1209, 629],
    [1471, 783],
    [1304, 886],
    [1047, 732],
    [1470, 811],
    [1305, 917],
    [1047, 760],
  ],
  screen: [
    [279, 724],
    [512, 790],
    [398, 868],
    [130, 804],
    [507, 1069],
    [397, 1172],
    [132, 1104],
  ],
};
const diagonal = Math.PI / 4,
  west = Math.PI / 2;
const edges = [
  [81, 57, 1343, 160],
  [74, 293, 1332, 394],
  [86, 512, 1326, 618],
];
export function buildCampus({ start, place, block, add, card, floor, image, finish, current }) {
  const crops = new Map();
  function crop(map, n) {
    if (!crops.has(map)) {
      const count = grounds[map]?.length ?? 4;
      crops.set(map, registerGrid(image(map), furniture[map] ? 3 : count > 2 ? 2 : 1, count === 1 ? 1 : 2));
    }
    return crops.get(map)[n];
  }
  const solids = {};
  for (const [map, items] of Object.entries(furniture)) {
    for (const [i, [key, dims]] of Object.entries(items).entries()) {
      const corners =
        fitted[key] ?? boxLandmarks(image(map), crop(map, i), ['lab', 'counter'].includes(key) ? 5 : 4);
      solids[key] = [map, dims, corners];
    }
  }
  solids.manual = ['fixtures', [2.65, 0.16, 0.39], fitted.manual];
  solids.riser = ['fixtures', [3.1, 0.26, 0.38], fitted.riser];
  solids.screen = ['sprite-security', [0.87, 0.81, 0.65], fitted.screen];
  function solid(group, name, key, [x, y, z] = [0, 0, 0], dims) {
    const [map, size, pins] = solids[key];
    const faces = box(...(dims ?? size)).map((face) => face.map(([a, b, c]) => [a + x, b + y, c + z]));
    try {
      add(group, name, map, faces, boxPins(pins), true);
    } catch (e) {
      throw Error(key + ': ' + e.message);
    }
  }
  for (const [map, ids] of Object.entries(grounds))
    for (const [n, id] of ids.entries()) {
      const site = layouts[dioramas[id].layout].plan[id],
        w = 4 * site.rect[2],
        d = 4 * site.rect[3];
      const stone = ['math', 'science', 'bell', 'security', 'utility'].includes(id)
        ? 2
        : ['music', 'library', 'gym', 'shop', 'art'].includes(id)
          ? 1
          : 0;
      const pins = {},
        shadows = {};
      start(id, shadows, pins);
      const room = current();
      const hang = floor(id, map, crop(map, n), w * 2 + 1.05, d * 2 + 1.05, edges[stone], 0.55, [w, d]);
      // Trace each flourish to its own edge on the painted floor.
      for (const side of [false, true]) {
        const half = side ? d : w;
        const offsets =
          half > 5 ? [-0.92, -0.72, -0.45, -0.22, 0.25, 0.47, 0.77, 0.92] : [-0.83, -0.54, 0.51, 0.86];
        offsets.forEach((k, i) => {
          const kind = stone === 2 ? 'shard' : i % 3 === 1 && stone === 0 ? 'moss' : 'root';
          const hem = hems[id];
          const type = hem ? { map: hem[0], pixels: crop(...hem) } : kind;
          const width = (half > 5 ? 2.32 : 1.61) * (1 - (i % 3) * 0.13);
          const height =
            width * ({ bell: 1.12, gym: 0.51, music: 0.8, library: 0.78, security: 0.53 }[id] ?? 0.72);
          hang(
            (side ? 'East ' : 'South ') + (hem ? 'trim' : kind) + ' ' + i,
            side,
            k * half,
            type,
            width,
            height
          );
        });
      }
      function paint(group, name, index, width, height, at, options = {}) {
        const { source = 'sprite-' + id, fold = 0, sky = false, ...opts } = options;
        if (fold)
          opts.profile = [
            [0, 0],
            [0.5, fold],
            [1, 0],
          ];
        card(group, name, source, crop(source, index), width, height, at, opts);
        if (sky) room.parts.at(-1).sky = true;
      }
      function prop(name, index, x, z, width, height, opts = {}, y = -0.04) {
        paint(name, name, index, width, height, [0, 0, 0], opts);
        place(name, name, x, z, 1, 0, y);
      }
      function cabinet(label, key, x, z, swap = false, scale = 1) {
        if (!room.parts.some((p) => p.group === key)) {
          solid(key, 'Cabinet', key);
          const [a, , c] = solids[key][1];
          shadows[key] = [a * 0.56, c * 0.6];
        }
        place(key, label, x, z, scale, 0, 0, swap);
      }
      function target(feature, label, y, x = 0, z = 0) {
        pins[feature] = [label, x, y, z];
      }
      function door(dir, x, z) {
        const swap = dir[0] === 'w';
        const label = { w: 'West', wn: 'Northwest', n: 'North', e: 'East', s: 'South' }[dir] ?? dir;
        if (['s', 'e'].includes(dir[0])) {
          const east = dir[0] === 'e';
          if (!room.parts.some((p) => p.group === 'Steps')) {
            for (let i = 0; i < 3; i++)
              block(
                'Steps',
                'Tread ' + (i + 1),
                'threshold',
                [0, -0.13 - i * 0.21, 0.32 + 0.42 * i],
                [1, 1.62, 0.84]
              );
          }
          place('Steps', label + ' steps', x, z, 1, 0, 0, east);
          return;
        }
        if (['math', 'library', 'gym', 'courtyard'].includes(id)) {
          const key = { math: 1, library: 1, gym: 0, courtyard: 3 }[id];
          const [a, b] = { math: [3.1, 4.3], library: [2.6, 3.8], gym: [5.5, 3.35], courtyard: [3.3, 3.25] }[
            id
          ];
          if (!room.parts.some((p) => p.group === 'Portal'))
            paint('Portal', 'Archway', key, a, b, [0, -0.04, 0], { yaw: 0 });
          place('Portal', label + ' gate', x, z, 1, 0, 0, swap);
          return;
        }
        cabinet(
          label + ' door',
          ['council', 'lobby', 'science', 'music'].includes(id) ? 'gate' : 'service',
          x,
          z,
          swap
        );
      }
      for (const [dir, { offset }] of Object.entries(site.exits)) {
        const p = 2 * offset - 1;
        const [x, z] = { n: [p * w, -d + 0.19], w: [-w + 0.19, p * d], s: [p * w, d], e: [w, p * d] }[dir[0]];
        door(dir, x, z);
      }
      const details = { source: 'details' };
      function flowers(points) {
        paint('Flowers', 'Poppies', 1, 1.12, 0.84, [0, -0.08, 0], details);
        points.forEach(([x, z, k], i) => place('Flowers', 'Blooms ' + (i + 1), x, z, k));
      }
      function cells(group, y) {
        for (const sign of [-1, 1])
          solid(group, 'Cell ' + sign, 'batteries', [sign * 0.19, y, 0], [0.33, 0.46, 0.27]);
      }
      function classroom(lab = false) {
        const z = d === 4 ? 2.42 : 5.92,
          x = w === 4 ? 2.45 : 3;
        const positions =
          d === 4
            ? [
                [0, -z],
                [x, 0],
                [-x, 0],
                [0, z],
              ]
            : [
                [-2.1, -z],
                [2.1, -z],
                [-2.1, z],
                [2.1, z],
              ];
        for (const [i, [a, b]] of positions.entries()) {
          const key = 'Desk ' + (i + 1),
            y = lab ? 0.98 : 0.88;
          solid(key, lab ? 'Enamel worktop' : 'Writing desk', lab ? 'lab' : 'desk');
          solid(key, 'Stool', 'stool', [0, 0, 0.85], [0.57, 0.49, 0.54]);
          shadows[key] = [0.94, 0.77];
          if ((id === 'english' && i === 1) || (id === 'math' && i === 2))
            paint(key, 'Open book', 3, 1.1, 0.83, [0, y + 0.018, 0], {
              source: 'sprite-library',
              flat: true,
              yaw: 0,
            });
          if (id === 'math' && i !== 2)
            paint(key, 'Textbooks', 2, 0.78, 0.63, [0, y - 0.015, 0], { ...details, fold: 0.09 });
          if (id === 'art' && i !== 3)
            paint(key, 'Palette', 3, 0.85, 0.86, [0, y + 0.016, 0], { flat: true, yaw: 0 });
          if ((lab || id === 'art') && i === 3) {
            cells(key, y);
            target('battery', key, 1.26);
          }
          if (lab && i !== 3) paint(key, 'Glassware', 3, 1.15, 0.73, [0, y - 0.02, 0], { fold: 0.11 });
          place(key, key, a, b);
        }
        if (!lab) target('drawer', 'Desk 3', 0.67, 0, 0.52);
      }

      switch (id) {
        case 'lobby':
          prop('Clock arch', 0, -3.04, -3.01, 4.4, 5.82, { fold: 0.26 });
          solid('Desk', 'Counter', 'counter');
          solid('Desk', 'Key rack', 'keys', [0, 1.08, -0.41]);
          paint('Desk', 'Service bell', 2, 0.54, 0.58, [-0.74, 1.08, 0.15]);
          place('Desk', 'Reception', -3, 1.57, 1, 0, 0, true);
          shadows.Desk = [1.72, 0.68];
          paint('Cypress', 'Spiral topiary', 1, 1.38, 4.28, [0, -0.03, 0], { fold: 0.14 });
          place('Cypress', 'East cypress', 2.99, -3.28);
          place('Cypress', 'West cypress', -3.44, -0.77, 0.86);
          shadows.Cypress = [0.48, 0.48];
          paint('Ivy', 'Climbing leaves', 3, 2, 1.97, [0, -0.36, 0], { fold: 0.1 });
          place('Ivy', 'Outer leaves', -3.79, 3.24, 0.82);
          place('Ivy', 'Inner leaves', 1.76, -3.84);
          break;
        case 'english':
          classroom();
          prop('Ink bottle', 1, -3, -3, 3.86, 4.89, { fold: 0.23 });
          prop('Raven', 0, -2.94, -2.87, 5.24, 3.91, { fold: 0.25, sky: true }, 3.23);
          prop('Slate', 2, 2.2, -3.65, 3.12, 2.66, { yaw: 0, lean: 0.31 });
          paint('Roots', 'Bleached wood', 3, 1.9, 1.75, [0, -0.1, 0], { fold: 0.13 });
          place('Roots', 'Ink roots', -3.64, 2.7, 0.86);
          place('Roots', 'Quill roots', -1.69, -3.74, 0.94);
          flowers([
            [4.06, 2.84, 0.66],
            [1.9, 3.84, 0.79],
            [-3.6, -1.46, 0.9],
          ]);
          target('journal', 'Desk 2', 1.01);
          break;
        case 'science':
          classroom(true);
          prop('Storm flask', 0, -3, -3, 3.6, 5.84, { fold: 0.34 });
          prop('Conductor', 1, -3.51, -3.51, 5.23, 4.65, { lean: 0.15 }, 0.32);
          paint('Geode', 'Amethyst', 2, 1.72, 1.58, [0, -0.1, 0], { fold: 0.22 });
          [
            [-3.77, 2.93, 1.3],
            [-3.85, -1.74, 0.82],
            [-1.72, -3.84, 0.8],
            [2.9, -3.78, 1.27],
            [3.98, -1.83, 0.58],
            [-1.98, 3.87, 0.6],
          ].forEach(([x, z, k], i) => place('Geode', 'Geode ' + i, x, z, k));
          target('fuse', 'Desk 3', 1.23);
          target('find', 'Storm flask', 2.64);
          break;
        case 'utility':
          paint('Bucket', 'Wringer', 1, 1.05, 1.54, [0, 0, 0], { fold: 0.12 });
          paint('Bucket', 'Waterspout', 0, 3.78, 6.1, [0, 0.73, 0], { fold: 0.24, sky: true });
          place('Bucket', 'Whirlpool', -2.9, -2.9);
          shadows.Bucket = [0.54, 0.49];
          cabinet('Cleaning supplies', 'drawers', -1.82, -3.41);
          cabinet('Fuse cabinet', 'drawers', 2.69, -3.45);
          prop('Breaker', 2, 2.87, -2.94, 1.01, 1.64, { yaw: 0, fold: 0.08 }, 0.38);
          prop('Wet floor', 3, 1.36, -2.85, 1.52, 2.12);
          target('box', 'Breaker', 0.98);
          break;
        case 'shop':
          prop('Tool tree', 0, -3.17, -2.34, 5.61, 6.85, { fold: 0.35 });
          prop('Circular saw', 1, -3.37, -3.6, 3.76, 4.23, { lean: 0.28 }, 0.93);
          solid('Bench', 'Butcher block', 'bench');
          paint('Bench', 'Vise', 3, 0.91, 0.89, [-0.82, 1.02, 0.39], { fold: 0.11 });
          place('Bench', 'Workbench', -2.84, 1.07, 1, 0, 0, true);
          shadows.Bench = [1.55, 0.78];
          prop('Tool chest', 2, 2.5, -1.74, 1.71, 1.63, { fold: 0.29 });
          shadows['Tool chest'] = [0.85, 0.66];
          solid('Lumber', 'Lower beam', 'bench', [0, 0, 0], [2.16, 0.44, 0.68]);
          solid('Lumber', 'Upper beam', 'bench', [-0.2, 0.44, 0], [1.74, 0.4, 0.58]);
          place('Lumber', 'Lumber', 2.77, -3.22, 1, 0, 0, true);
          target('bench', 'Workbench', 1.25, 0.4, 0);
          target('tools', 'Tool chest', 0.87);
          break;
        case 'music':
          solid('Piano', 'Upright', 'keyboard');
          solid('Piano', 'Ivories', 'manual', [0, 0.89, 0.65]);
          paint('Piano', 'Brass choir', 0, 3.86, 4.57, [0, 1.69, -0.11], { fold: 0.25 });
          paint('Piano', 'Cushion', 3, 0.94, 1.04, [0, 0, 1.42], { fold: 0.13 });
          place('Piano', 'Piano', 1.94, -3.27);
          shadows.Piano = [1.6, 0.69];
          cabinet('Hall locker', 'locker', -1.48, -3.37);
          prop('Instrument cases', 1, -0.44, -2.67, 1.44, 2.18, { fold: 0.15 });
          solid('Table', 'Music table', 'desk');
          paint('Table', 'Metronome', 2, 0.92, 0.95, [0, 0.85, 0]);
          place('Table', 'Music stand', -3.16, -2.39, 1, 0, 0, true);
          target('locker', 'Hall locker', 1.42, 0, 0.42);
          target('find', 'Instrument cases', 1.03);
          break;
        case 'council':
          prop('Balance', 0, -3.17, -2.81, 5.07, 5.89, { fold: 0.21 });
          solid('Principal', 'Mahogany desk', 'counter');
          paint('Principal', 'Chair', 1, 1.46, 2.81, [0, -0.03, -1.15], { fold: 0.17, yaw: 0.4 });
          paint('Principal', 'Lamp', 2, 1.01, 1.04, [0.69, 1.05, 0], { fold: 0.11 });
          place('Principal', 'Executive desk', -2.16, 0.43, 1, 0, 0, true);
          shadows.Principal = [1.73, 0.79];
          cabinet('Records', 'drawers', -1.69, -3.33);
          solid('Spare', 'Card index', 'drawers');
          cells('Spare', 2.05);
          place('Spare', 'Battery cabinet', 2.38, -3.31);
          prop('Red tape', 3, 3.43, -3.32, 1.79, 3.52, { fold: 0.1 }, -1.11);
          target('file', 'Records', 1.44, 0, 0.45);
          target('battery', 'Battery cabinet', 2.26);
          break;
        case 'art':
          classroom();
          prop('Frame', 0, -3.52, -1.89, 4.57, 4.96, { yaw: west, lean: 0.47 });
          prop('Brush pot', 1, -1.32, -3.53, 1.52, 3.29, { fold: 0.25 });
          prop('Easel', 2, 0.39, -3.35, 1.44, 2.78, { lean: 0.27 });
          prop('Chalkboard', 2, 2.74, -3.42, 2.32, 2.04, { source: 'sprite-english', yaw: 0 });
          flowers([
            [-3.74, 2.64, 0.86],
            [3.97, 2.85, 0.64],
          ]);
          break;
        case 'math':
          classroom();
          prop('Blackboard', 2, -0.08, -8.95, 5.44, 2.82, { yaw: 0 });
          prop('Orrery', 0, 0, -9.3, 5.35, 5.85, { fold: 0.38 }, 2.48);
          paint('Lapis', 'Crystals', 3, 1.86, 1.86, [0, -0.14, 0], { fold: 0.24 });
          [
            [-3.24, -9, 1.33],
            [3.33, -9.16, 1.3],
            [-3.86, -2.3, 0.9],
            [3.92, 6.9, 0.68],
            [-3.5, 9.52, 0.77],
            [3.6, 9.7, 0.48],
          ].forEach(([x, z, k], i) => place('Lapis', 'Outcrop ' + i, x, z, k));
          cabinet('Metal locker', 'locker', -3.27, 7.84, true);
          target('locker', 'Metal locker', 1.41, 0.45, 0);
          break;
        case 'library':
          prop('Paper wave', 0, -0.71, -9.3, 9.14, 7.53, { fold: 0.73 });
          prop('Flight', 2, -3.48, -5.69, 3.11, 3.1, { sky: true }, 4.61);
          cabinet('Left stacks', 'shelf', -2.19, -8.03);
          cabinet('Right stacks', 'shelf', 2.21, -8.03);
          cabinet('Hidden locker', 'locker', 0.04, -8.34);
          solid('Reading desk', 'Wood', 'desk');
          paint('Reading desk', 'Folio', 3, 1.22, 0.94, [0, 0.89, 0], { flat: true, yaw: 0 });
          place('Reading desk', 'Reading desk', -0.25, -6.5);
          target('research', 'Reading desk', 0.99);
          target('hidden', 'Hidden locker', 1.76, 0, 0.49);
          target('find', 'Left stacks', 1.42);
          break;

        case 'bell':
          block('Belfry', 'Dais', 'stage');
          for (let i = 0; i < 3; i++)
            block('Belfry', 'Stair ' + (i + 1), 'tread', [0, 0.15 - 0.21 * i, 1.67 + 0.42 * i], [1, 2, 1]);
          for (const s of [-1, 1]) {
            paint('Belfry', s === 1 ? 'Right pier' : 'Left pier', 1, 2.37, 6.29, [s * 3, 0.8, -0.34], {
              fold: 0.24,
              mirror: s === 1,
            });
            paint('Belfry', s === 1 ? 'East rubble' : 'West rubble', 3, 2.48, 3.32, [s * 3.57, 4.21, -0.77], {
              sky: true,
              mirror: s < 0,
            });
          }
          paint('Belfry', 'Eclipse', 2, 5.91, 7.12, [0, 2.64, -1.22], { sky: true });
          paint('Belfry', 'The last toll', 0, 6.47, 6.99, [-0.52, 1.1, 0.35], { fold: 0.53 });
          place('Belfry', 'Belfry', 0, -8.44);
          break;
        case 'cafe':
          prop('Pomegranate', 0, -8.4, -2.91, 6.59, 6.51, { fold: 0.42 });
          prop('Cauldron', 1, -7.12, -2.15, 2.47, 3.79, { fold: 0.25 });
          cabinet('Crockery', 'cupboard', -9.39, 1.32, true);
          prop('Pump', 2, 4.32, -3.34, 2.09, 3.3, { fold: 0.17 });
          solid('Trough', 'Basin', 'tray', [0, 0, 0], [1.61, 0.44, 0.72]);
          place('Trough', 'Basin', 3.74, -2.55);
          paint('Leaves', 'Red bloom', 3, 2.12, 2.17, [0, -0.11, 0], { fold: 0.17 });
          [
            [-9.86, -0.54, 0.8],
            [-5.41, -3.86, 1.4],
            [7.5, -3.68, 1.15],
            [9.55, 2.88, 0.61],
            [-3.9, 3.94, 0.52],
          ].forEach(([x, z, k], i) => place('Leaves', 'Bloom ' + i, x, z, k));
          solid('Lunch', 'Table', 'desk', [0, 0, 0], [2.69, 0.91, 1.13]);
          solid('Lunch', 'Bench', 'stool', [0, 0, 0.92], [1.75, 0.49, 0.48]);
          for (const j of [-1, 1]) solid('Lunch', 'Tray ' + j, 'tray', [0.64 * j, 0.91, 0]);
          shadows.Lunch = [1.54, 0.76];
          for (const x of [-5.74, 6.88])
            for (const z of [-1.33, 2.09]) place('Lunch', 'Table ' + [x, z], x, z);
          target('cupboard', 'Crockery', 1.24, 0.4, 0);
          target('pump', 'Pump', 1.68);
          break;
        case 'security':
          // Fold the beam at floor level so its far tip stays on the lens.
          const [l, t, r, b] = crop('rays', 0),
            mid = t + (b - t) * 0.43;
          const beam = add(
            'Lamp',
            'Beam and light pool',
            'rays',
            [
              [
                [-4.12, 4.63, 0.06],
                [-0.94, 4.63, -3.12],
                [-0.4, 0.035, -1.85],
                [-3.58, 0.035, 1.33],
              ],
              [
                [-3.58, 0.035, 1.33],
                [-0.4, 0.035, -1.85],
                [3.78, 0.035, 0.61],
                [0.61, 0.035, 3.78],
              ],
            ],
            [
              [
                [l, t],
                [r, t],
                [r, mid],
                [l, mid],
              ],
              [
                [l, mid],
                [r, mid],
                [r, b],
                [l, b],
              ],
            ]
          );
          beam.light = true;
          place('Lamp', 'Searchlight', 0, 0);
          prop('Watchtower', 1, -2.6, -2.67, 3.07, 5.85, { fold: 0.35 });
          prop('Camera', 0, -2.13, -2.2, 2.55, 2.68, { fold: 0.32 }, 3.36);
          solid('Surveillance', 'Drawers', 'console');
          for (let j = -1; j < 2; j++) solid('Surveillance', 'CRT ' + (j + 2), 'screen', [j * 1.1, 1.13, 0]);
          place('Surveillance', 'Surveillance', 1.41, -3.11);
          shadows.Surveillance = [2.01, 0.59];
          paint('Wire', 'Fence', 3, 2.47, 2.06, [0, 0, 0], { yaw: west });
          place('Wire', 'North fence', -3.88, -2.32);
          place('Wire', 'South fence', -3.88, 2.31);
          paint('Beacon', 'Red lamp', 3, 0.53, 1.52, [0, 0, 0], details);
          place('Beacon', 'Left lamp', -2.7, 3.71);
          place('Beacon', 'Right lamp', 3.72, -2.26);
          target('cameras', 'Surveillance', 1.64, 0, 0.4);
          break;
        case 'courtyard':
          prop('Poppy', 0, -8.5, -2.17, 5.48, 7.76, { fold: 0.25, lean: 0.24 }, 0.39);
          prop('Cracked glass', 1, -7.99, -1.6, 3.99, 4.3, { fold: 0.39 });
          prop('Garden shed', 2, -5.37, -2.86, 3.14, 3.93, { fold: 0.47 });
          for (const x of [-3.07, 2.56, 5.8, 8.51]) cabinet('Flower bed ' + x, 'hedge', x, -2.98);
          flowers([
            [-9.63, 1.72, 1.45],
            [-8.7, 3.42, 1.16],
            [-5.88, 3.65, 0.92],
            [-1.89, 3.93, 0.67],
            [2.92, 3.83, 1.03],
            [6.39, 3.81, 0.78],
            [9.58, 3.19, 1.25],
            [9.69, -2.08, 1.31],
            [6.27, -3.55, 1.39],
          ]);
          target('shed', 'Garden shed', 1.37);
          break;
        case 'gym':
          prop('School bell', 1, 0, -3.89, 3.5, 3.96, { yaw: 0, fold: 0.18 }, 2.07);
          paint('Basket', 'Hoop', 2, 2.07, 4.37, [0, -0.03, 0], { fold: 0.16 });
          place('Basket', 'Home', -9.34, 0);
          place('Basket', 'Visitors', 9.34, -0.89, 1, 0, 0, true);
          prop('Fireball', 0, -8.08, 0.2, 2.46, 2.14, details, 3.77);
          solid('Flagpole', 'Staff', 'bench', [0, 0, 0], [0.105, 4.86, 0.105]);
          for (const sign of [-1, 1])
            place('Flagpole', sign === 1 ? 'Visitor pole' : 'Home pole', sign * 7.69, -3.87);
          paint('Flags', 'Pennants', 3, 6.14, 2.87, [0, 0, 0], { yaw: 0 });
          place('Flags', 'Home flags', -4.72, -3.87, 1, 0, 2.02);
          place('Flags', 'Visitor flags', 4.72, -3.87, 1, 0, 2.02);
          for (let i = 0; i < 2; i++) {
            solid('Bleachers', 'Back ' + i, 'seat', [0, 0.48 * i, -0.89 * i]);
            solid('Bleachers', 'Front ' + i, 'riser', [0, 0.48 * i, 0.53 - 0.89 * i]);
          }
          place('Bleachers', 'Bleachers', 4.56, -2.54);
          target('bleachers', 'Bleachers', 0.76);
          break;
      }
      // Optional objects have their own placement, including the emergency
      // cabinet on a lockdown roll. They never change the walking grid.
      const kinds = [specs[id].entrance].flat();
      if (!['lobby', 'bell'].includes(id)) {
        if (kinds.includes('safe')) {
          block('Supplies', 'Case', 'case');
          place('Supplies', 'Supplies', w - 1.58, d - 1.19, 0.7);
          room.placements.at(-1).pickup = 'supplyCache';
          target('supplyCache', 'Supplies', 0.49);
        }
        if (caches[id]) {
          block('Bonus', 'Coffer', 'case');
          const [bx, bz] = { shop: [2.96, 0.07], council: [2.57, -1.46] }[id] ?? [w - 1.18, -d * 0.56];
          place('Bonus', 'Bonus', bx, bz, 0.64);
          room.placements.at(-1).pickup = caches[id].id;
          target(caches[id].id, 'Bonus', 0.45);
        }
        if (!pins.locker) {
          cabinet('Emergency', 'locker', w - 0.62, id === 'shop' ? 1.41 : d * 0.39, true, 0.59);
          room.placements.at(-1).pickup = 'emergency';
          target('emergency', 'Emergency', 0.88);
        }
      }
      for (const f of site.features) if (!pins[f.id]) throw Error(id + ' missing ' + f.id);
      const scout = {
        math: [-2.85, 3.54],
        english: [-2.27, 2.98],
        science: [-2.18, 2.72],
        art: [-2.34, 2.68],
        security: [-2.61, 2.28],
        courtyard: [-7.3, 2.36],
        cafe: [-8.35, 2.83],
        shop: [-2, 3.13],
      };
      finish(id, ['lobby', 'bell'].includes(id) ? false : (scout[id] ?? [-w + 1.18, d - 1.18]));
    }
}
