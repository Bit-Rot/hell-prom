import * as T from './three.mjs';
import { extraFinishes, looks } from './riso-school.mjs';
import { dress } from './riso-props.mjs';
import { hasStairs, stairFloor } from './tape-fixtures.mjs';
import { mosaicFloor, mosaicWalls } from './tape-mosaic.mjs';
import * as tape from './tape.mjs';

export const unit = 8;
export function point(room, u = 0.5, v = 0.5) {
  const [x, z, w, d] = room.rect;
  return new T.Vector3((x + u * w) * unit, 0, (z + v * d) * unit);
}
export const onCell = (room, [x, y]) => point(room, (x + 0.5) / 5, (y + 0.5) / 5);
export function doorPoint(room, door) {
  const n = door.offset;
  return point(room, ...{ n: [n, 0], e: [1, n], w: [0, n], s: [n, 1] }[door.dir[0]]);
}

export function projectDoor(dir, p, { inset, width, height }) {
  if ('se'.includes(dir[0])) {
    const outward = p.clone();
    outward[dir[0] === 's' ? 'z' : 'x'] += 1;
    return { outward };
  }
  const west = dir[0] === 'w';
  const along = west ? 'z' : 'x';
  p[west ? 'x' : 'z'] += inset;
  p.y = height / 2;
  const corners = [-1, 1].flatMap(sign => [0, height].map(y => {
    const corner = p.clone();
    corner[along] += sign * width / 2;
    corner.y = y;
    return corner;
  }));
  return { corners };
}

// Each shell is one inward-wound cube. Face colours and the trim are geometry,
// so the only images in the scene belong to the billboards.
const ink = 0x303245,
  brass = 0xefbb71,
  wood = 0x865044,
  parchment = 0xffe4ab;
const finishes = {
  lobby: [0xe3bb85, 0x46767a],
  hall: [0xdda578, 0x51769c],
  shop: [0xc5855d, 0x724854],
  nurse: [0xb5d1bc, 0x477e78],
  math: [0xddb88a, 0x557464],
  cafe: [0xeab37f, 0xa85145],
  library: [0xc39370, 0x704955],
  auditorium: [0xb97769, 0x80384e],
  bell: [0xad8178, 0x503e5c],
  english: [0xd2ae88, 0x51737a],
  security: [0x95aaa8, 0x485971],
  science: [0xb3cdc6, 0x347376],
  courtyard: [0x91b979, 0x335d59],
  utility: [0xabb0a1, 0x466473],
  music: [0xd8ac91, 0x835570],
  art: [0xe3bca2, 0x6073a0],
  gym: [0xe7a561, 0x4e6493],
  pool: [0xb2d3cd, 0x3a7392],
  council: [0xc39874, 0x434c68],
};
// Prom Night Riso: every authored colour snaps to the reference palette, and
// each room trades its finish for a cream or tan floor under one ink wall.
const riso = globalThis.document?.documentElement.dataset.look === 'riso';
const swatches = [0x190924, 0x341839, 0x56255a, 0xe64166, 0xf1b337, 0xe77e3b, 0x0f9088, 0x67a57a, 0x3f7460,
  0xe4be8b, 0x91695a, 0xf9e3b5].map((hex) => new T.Color(hex));
const risoFinishes = {
  lobby: [0xf3dcab, 0x0f9088], hall: [0xe4be8b, 0x56255a], shop: [0xe9c98f, 0x3f7460], nurse: [0xf9e3b5, 0xe64166],
  math: [0xe4be8b, 0x0f9088], cafe: [0xf3dcab, 0xe77e3b], library: [0xe4be8b, 0x341839], auditorium: [0xe9c98f, 0x56255a],
  bell: [0x91695a, 0x341839], english: [0xf3dcab, 0x3f7460], security: [0xe4be8b, 0x341839], science: [0xf9e3b5, 0x0f9088],
  courtyard: [0x67a57a, 0x3f7460], utility: [0xe4be8b, 0x56255a], music: [0xf3dcab, 0xe64166], art: [0xf9e3b5, 0xe77e3b],
  gym: [0xe9c98f, 0x0f9088], pool: [0xf9e3b5, 0x0f9088], council: [0xe4be8b, 0x56255a],
};
// Rugs, doors and upholstery become the pink and violet splashes.
const accents = { 0x9d5448: 0xe64166, 0xaa6243: 0x56255a, 0x97c7c4: 0xf1b337, 0x9c5441: 0xe77e3b, 0x8c2639: 0xe64166, 0xb64349: 0xe64166 };
function snap(tint) {
  let best = swatches[0], near = Infinity;
  for (const c of swatches) {
    const d = (c.r - tint.r) ** 2 + (c.g - tint.g) ** 2 + (c.b - tint.b) ** 2;
    if (d < near) [near, best] = [d, c];
  }
  // Keep a little of the authored value so stacked trims stay distinct.
  return tint.lerp(best, 0.86);
}
let paintMaps;
function painted(material) {
  if (!paintMaps) {
    const load = (name) => {
      const map = new T.TextureLoader().load(
        new URL('../assets/isometric/riso/' + name + '.webp', import.meta.url).href,
        () => dispatchEvent(new Event('resize'))
      );
      map.wrapS = map.wrapT = 1000;
      map.anisotropy = 4;
      return map;
    };
    paintMaps = { stroke: load('paint-drybrush'), tone: load('paint-halftone'), block: load('paint-blocks') };
  }
  material.customProgramCacheKey = () => 'riso-room';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      strokeMap: { value: paintMaps.stroke }, toneMap: { value: paintMaps.tone }, blockMap: { value: paintMaps.block },
      dotCell: { value: 7 * Math.min(devicePixelRatio, 2) },
    });
    shader.vertexShader = 'varying vec3 paintPos;\nvarying vec3 paintN;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\npaintPos = position; paintN = normal;');
    shader.fragmentShader = `varying vec3 paintPos; varying vec3 paintN;
      uniform sampler2D strokeMap; uniform sampler2D toneMap; uniform sampler2D blockMap; uniform float dotCell;
      ` + shader.fragmentShader.replace('#include <dithering_fragment>', `
      {
        // Display-space paint: Midjourney brush scans laid over the flat fills.
        vec3 c = gl_FragColor.rgb;
        const vec3 paper = vec3(0.976, 0.89, 0.71), ink = vec3(0.098, 0.035, 0.141);
        const vec3 pink = vec3(0.902, 0.255, 0.4), gold = vec3(0.945, 0.702, 0.216);
        bool flat_ = abs(paintN.y) > 0.5;
        vec2 uv = flat_ ? paintPos.xz : vec2(paintPos.x - paintPos.z, paintPos.y * 1.4);
        float stroke = texture2D(strokeMap, uv * 0.13).r;
        float block = texture2D(blockMap, uv * 0.071 + 0.37).r;
        float tone = texture2D(toneMap, uv * 0.09 + 0.11).r;
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        // Dry brush: light scans let the paper through, dark scans pool the pigment.
        c = mix(c, mix(c, paper, 0.5), smoothstep(0.45, 0.95, stroke) * (flat_ ? 0.55 : 0.8));
        c = mix(c, c * mix(vec3(0.5, 0.36, 0.62), vec3(0.78), lum), (1.0 - smoothstep(0.08, 0.55, block)) * 0.6);
        // Scanned halftone passes carry a spot colour: pink on light fills, gold on dark.
        vec3 spot = lum > 0.5 ? pink : gold;
        c = mix(c, spot, (1.0 - smoothstep(0.1, 0.5, tone)) * (lum > 0.5 ? 0.3 : 0.38));
        // Screen-space ink dots take over in the shade.
        vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / dotCell;
        float r = 0.5 * (1.0 - smoothstep(0.1, 0.42, lum));
        c = mix(c, ink, (1.0 - smoothstep(r - 0.08, r + 0.08, length(fract(g) - 0.5))) * 0.7);
        gl_FragColor.rgb = c;
      }
      #include <dithering_fragment>`);
  };
  return material;
}
const cube = new T.BoxGeometry();
const { position, normal } = cube.attributes;

// Batch each room into a single draw. The mirrored triangle winding and
// negated vertex normals make both culling and lighting face the interior.
function builder() {
  const positions = [],
    normals = [],
    colours = [],
    glows = [];
  // Experiment 2 marks some geometry as giving off its own light.
  let lit = 0;
  const glow = (level) => { lit = level; };
  function box(x, y, z, w, h, d, colour, inward = false, side = null) {
    const tint = new T.Color();
    for (let f = 0; f < 6; f++) {
      if (side !== null && side !== f) continue;
      const hex = Array.isArray(colour) ? colour[f] : colour;
      tint.set(riso ? accents[hex] ?? hex : hex);
      if (riso) snap(tint);
      if (tape.on && !lit) tape.grade(tint);
      for (let n = 0; n < 6; n++) {
        const i = cube.index.getX(6 * f + (inward ? 5 - n : n)),
          sign = inward ? -1 : 1;
        positions.push(x + position.getX(i) * w, y + position.getY(i) * h, z + position.getZ(i) * d);
        normals.push(sign * normal.getX(i), sign * normal.getY(i), sign * normal.getZ(i));
        colours.push(tint.r, tint.g, tint.b);
        glows.push(lit);
      }
    }
  }
  // Free triangles for the riso props: flat-shaded, palette-snapped like the boxes.
  const shades = new Map();
  function tri(a, b, c, colour) {
    let tint = shades.get(colour);
    if (!tint) shades.set(colour, (tint = tape.on ? tape.grade(new T.Color(colour)) : snap(new T.Color(colour))));
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(nx, ny, nz);
      colours.push(tint.r, tint.g, tint.b);
      glows.push(lit);
    }
  }
  function mesh() {
    const geo = new T.BufferGeometry();
    for (const [name, values] of Object.entries({ position: positions, normal: normals, color: colours }))
      geo.setAttribute(name, new T.Float32BufferAttribute(values, 3));
    const material = new T.MeshLambertMaterial({ vertexColors: true });
    if (tape.on) {
      geo.setAttribute('glow', new T.Float32BufferAttribute(glows, 1));
      return new T.Mesh(geo, tape.surface(material));
    }
    return new T.Mesh(geo, riso ? painted(material) : material);
  }
  return { box, tri, mesh, glow };
}

export function roomModel(room, active, cleared, doors, padding = 0) {
  const { box, tri, mesh, glow } = builder();
  const W = room.rect[2] * unit,
    D = room.rect[3] * unit,
    H = room.id === 'courtyard' ? 0.9 : ['mosaic', 'rehearsal'].includes(room.decor) ? 4 : 2.65;
  const [floor, wall] = (riso ? { ...risoFinishes, ...extraFinishes } : finishes)[room.template ?? room.id];
  const dark = new T.Color(wall).multiplyScalar(0.5);
  const edge = active ? (riso ? 0xe64166 : tape.on ? 0x7a1820 : 0xffce79) : ink;
  if (hasStairs(room)) stairFloor(box, floor);
  else {
    box(0, -0.23, 0, W - 0.02, 0.42, D - 0.02, ink);
    box(0, -0.075, 0, W - 0.01, 0.09, D - 0.01, edge);
    const floorColor = new T.Color(floor).multiplyScalar(cleared ? 1 : 0.8);
    // Experiment 2 keeps the floor and lets each wall stand as high as it still does.
    if (room.decor === 'mosaic') mosaicFloor({ box, glow });
    else box(0, H / 2, 0, W, H, D, [wall, wall, wall, floorColor, wall, wall], true, tape.on ? 3 : null);
  }
  const slab = (x, z, w, d, c, y = 0.012) => box(x, y, z, w, 0.012, d, c);
  // A slim perimeter inlay and expansion joints trace the underlying grid.
  // Experiment 2 leaves these out: at its 380 lines they are thinner than a pixel and sit a hair above the floor, so they flicker as the camera moves.
  if (!tape.on) for (const s of [-1, 1]) {
    slab(s * (W / 2 - 0.32), 0, 0.055, D - 0.58, wall);
    slab(0, s * (D / 2 - 0.32), W - 0.58, 0.055, wall);
  }
  // Multi-cell dioramas absorb the internal gap. Keep their joints evenly spaced.
  const cols = (W + padding) / (unit + padding), rows = (D + padding) / (unit + padding);
  if (!tape.on) for (let i = 1; i < cols; i++) slab(W * (i / cols - 0.5), 0, 0.025, D, wood);
  if (!tape.on) for (let i = 1; i < rows; i++) slab(0, D * (i / rows - 0.5), W, 0.025, wood);
  for (const face of ['n', 'w', 's', 'e']) {
    const side = { n: 5, w: 1, s: 4, e: 0 }[face];
    const along = face === 'n' || face === 's',
      length = along ? W : D;
    const sign = face === 'n' || face === 'w' ? -1 : 1;
    function strip(u, y, width, height, colour, offset = 0.015) {
      if (along) box(u, y, sign * (D / 2 - offset), width, height, 0.001, colour, true, side);
      else box(sign * (W / 2 - offset), y, u, 0.001, height, width, colour, true, side);
    }
    if (tape.on) for (const [along, up, width, height] of tape.wall(room, face, length, H)) strip(along, up, width, height, wall, 0);
    strip(0, 0.36, length, 0.72, dark);
    strip(0, 0.735, length, 0.06, brass);
    if (!tape.on) {
      strip(0, H - 0.08, length, 0.16, ink);
      strip(0, H - 0.2, length, 0.05, brass);
    }
    for (let u = 0.42; u < length; u += 0.85) strip(u - length / 2, 0.35, 0.035, 0.7, wall, 0.022);
    if (!doors) continue; // Exterior fallback rooms use arrows on all four sides.
    for (const [dir, exit] of Object.entries(room.exits)) {
      if (dir[0] !== face) continue;
      const offset = length * (exit.offset - 0.5);
      const shut = exit.locked || doors.some((d) => d.id === room.id + '/' + dir);
      strip(offset, 1.05, 1.65, 2.1, ink, 0.038);
      strip(offset, 0.98, 1.39, 1.96, shut ? wood : 0x212434, 0.05);
      if (shut) {
        strip(offset, 1, 1.22, 1.75, 0xaa6243, 0.063);
        strip(offset, 1.5, 0.78, 0.44, 0x97c7c4, 0.072);
        strip(offset + 0.44, 0.86, 0.13, 0.11, brass, 0.08);
      }
      strip(offset, 2.1, 1.78, 0.1, shut ? brass : dark, 0.08);
      const v = sign * ((along ? D : W) / 2 - 0.16);
      slab(
        along ? offset : v,
        along ? v : offset,
        along ? 1.7 : 0.32,
        along ? 0.32 : 1.7,
        shut ? brass : dark,
        0.028
      );
    }
  }

  // Simple room-specific silhouettes, kept around the walls to leave the
  // playable area and the combat line open.
  const block = (x, z, w, h, d, c) => box(x, h / 2, z, w, h, d, c);
  const table = (x, z, w, d, c = wood) => {
    block(x, z, w - 0.12, 0.66, d - 0.12, ink);
    box(x, 0.72, z, w, 0.14, d, c);
    box(x, 0.56, z, w - 0.08, 0.045, d - 0.08, brass);
  };
  const cabinet = (x, z, w, h, c) => {
    block(x, z, w, h, 0.56, c);
    box(x, h, z, w + 0.06, 0.07, 0.62, ink);
    for (const dy of [0.32, 0.55, 0.78]) box(x, h * dy, z + 0.29, w * 0.76, 0.048, 0.035, brass);
  };
  const planter = (x, z) => {
    block(x, z, 0.66, 0.62, 0.66, 0x9c5441);
    box(x, 0.59, z, 0.74, 0.15, 0.74, brass);
    box(x, 1, z, 0.73, 0.8, 0.73, 0x316154);
    box(x + 0.1, 1.44, z, 0.52, 0.46, 0.55, 0x629664);
  };
  const back = -D / 2 + 0.55,
    left = -W / 2 + 0.55;
  // Keep furniture clear of the exterior exit arrows.
  const clearNorth = padding && room.exits.n?.offset === 0.5;
  const clearWest = padding && room.exits.w?.offset === 0.5;
  // Rooms the riso school added borrow the furniture of a room like them.
  switch ((riso && looks[room.id]) || room.decor || room.id) {
    case 'stairs': case 'landing': case 'rehearsal': case 'corridor': case 'av': case 'entry': case 'classroom':
      tape.furnish(room, { box, tri, glow }, W, D);
      break;
    case 'mosaic': mosaicWalls({ box, glow }, room); break;
    case 'bare':
      break;
    case 'lobby':
      // Experiment 2: the lobby is Detention Hall, and is furnished as one.
      if (tape.on) { tape.classroom(room, { box, tri, glow }, W, D); break; }
      planter(left + 0.24, back + 0.26);
      planter(-left - 0.26, back + 0.24);
      table(left + 0.16, clearWest ? 2.35 : 0.25, 0.94, 2.55);
      box(left + 0.16, 0.97, clearWest ? 2.3 : 0.2, 0.58, 0.39, 0.55, 0x387476);
      box(left + 0.16, 1.18, clearWest ? 2.3 : 0.2, 0.65, 0.05, 0.65, brass);
      for (let i = -2; i <= 2; i++)
        box(left + 0.16, 1.46, back + 2 + i * 0.33, 0.1, 0.72, 0.25, i % 2 ? brass : parchment);
      slab(0.2, 0, 3.65, 3.5, 0x9d5448, 0.03);
      slab(0.2, 0, 3.42, 3.27, brass, 0.047);
      slab(0.2, 0, 3.28, 3.13, 0x9d5448, 0.065);
      break;
    case 'nurse':
      for (const z of [-D * 0.3, D * 0.25]) {
        block(left + 0.92, z, 2.36, 0.44, 1.22, wall);
        box(left + 0.92, 0.56, z, 2.33, 0.24, 1.2, 0xfef7e2);
        box(left + 0.16, 0.75, z, 0.55, 0.19, 0.96, 0xffffff);
      }
      box(clearNorth ? 2 : 0, 1.53, back - 0.5, 1.45, 1.43, 0.08, parchment);
      for (const a of [true, false]) box(clearNorth ? 2 : 0, 1.53, back - 0.44, a ? 0.27 : 0.98, a ? 0.98 : 0.27, 0.07, 0xc63736);
      break;
    case 'hall':
    case 'security':
    case 'utility':
      if (riso && room.id === 'hall') break; // the riso hallway brings its own lockers
      for (let i = 0; i < 4; i++) {
        const x = -1.44 + i * 0.96;
        cabinet(clearNorth ? x + Math.sign(x) * 1.1 : x, back, 0.91, 1.75, i % 2 ? 0x3b5471 : 0x506c8b);
      }
      break;
    case 'library':
    case 'music':
    case 'council':
      for (const s of [-1, 1]) cabinet(s * W * 0.31, back, 1.9, 2.15, wood);
      table(left + 0.55, back + 1.85, 1.8, 0.95);
      break;
    case 'auditorium':
    case 'bell':
      // Experiment 2, third night: the last room is the vice principal's office.
      if (tape.on && room.id === 'bell' && tape.office(room, { box, tri, glow }, W, D, H)) break;
      block(0, back + 0.55, W * 0.89, 0.47, 2.1, wood);
      for (const s of [-1, 1]) {
        block(s * W * 0.32, back, W * 0.21, 2.32, 0.58, 0x8c2639);
        block(s * W * 0.25, back + 0.23, 0.32, 2.42, 0.35, 0xb64349);
      }
      break;
    case 'courtyard':
      for (const x of [-0.4, -0.22, 0.22, 0.4]) planter(x * W, back + 0.3);
      break;
    case 'pool':
    case 'gym':
      slab(0, 0, W * 0.69, D * 0.68, parchment, 0.04);
      slab(0, 0, W * 0.66, D * 0.65, room.id === 'pool' ? 0x428ca2 : wood, 0.056);
      for (const z of [-0.16, 0, 0.16]) slab(0, D * z, W * 0.66, 0.045, parchment, 0.073);
      break;
    case 'shop':
      table(left + 0.34, back + 1, 1.55, 2.4);
      for (const [x, z, h] of [
        [2.5, -2.8, 1],
        [2.1, -1.7, 0.67],
        [2.9, -1.8, 0.4],
      ])
        block(x, z, 0.9, h, 0.9, wood);
      break;
    default:
      for (const x of [-0.31, 0.31])
        for (const z of [-0.31, 0.28]) {
          table(W * x, D * z, room.id === 'cafe' ? 2.65 : 1.55, 0.88, room.id === 'science' ? 0xb1dddd : wood);
          block(W * x, D * z + 0.74, 0.55, 0.43, 0.49, wall);
        }
      if (room.id !== 'cafe') {
        const x = clearNorth ? -2.35 : 0;
        const width = clearNorth ? 2.6 : 3.45;
        box(x, 1.58, back - 0.48, width, 1.34, 0.06, wood);
        box(x, 1.58, back - 0.43, width - 0.21, 1.14, 0.06, 0x245249);
      }
  }
  if (riso) dress(room, tri, W, D);
  if (tape.on) tape.island(room, { box, tri, glow }, W, D, H);
  const result = mesh();
  result.position.copy(point(room));
  result.name = room.id;
  return result;
}
