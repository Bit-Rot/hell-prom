// Chris Aesthetic Experiment 2: the school as found footage.
//
// The room is drawn small, with snapped vertices and chunky texels, lit only
// by what the party carries and whatever still has power. A second canvas
// plays that picture back through a worn tape: chroma smear, tracking noise,
// dither, and the void behind everything.
//
// Under the grey school there is something in flat poster colours. It shows
// through cracks, in whatever lightning touches, on a Stuffhead's screen, and
// for a frame or two at a time when the mind slips.
import * as T from './three.mjs';

import { sound } from './tape-sound.mjs';
export const on = globalThis.document?.documentElement.dataset.look === 'tape';
const asset = (name) => new URL('../assets/isometric/tape/' + name, import.meta.url).href;
const query = new URLSearchParams(globalThis.location?.search);

// ---------------------------------------------------------------- palette
export const hues = {
  void: 0x0a0608, oxblood: 0x4a0e13, blood: 0xb5121b, ember: 0xe04a2a, ultra: 0x1c2fa3, violet: 0x3b1d7a,
  amber: 0xf4a93a, bone: 0xe9e0c9, teal: 0x1e6f7a, sick: 0xa6e22e, concrete: 0x5c5a60, rust: 0x6b3a2a,
};
// Institutional paint under thirty years of nobody: everything authored for
// the bright school is pulled toward grey, and only the reds are let through.
const grey = new T.Color();
export function grade(tint) {
  // Before the egg, the school is the colours it was painted.
  if (state.build.day) return tint;
  const { r, g, b } = tint;
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  const red = r > g * 1.5 && r > b * 1.4;
  grey.setRGB(l * 0.92, l * 0.96, l * 1.04);
  tint.lerp(grey, red ? 0.1 : 0.58);
  if (red) tint.setRGB(tint.r * 1.05, tint.g * 0.55, tint.b * 0.6);
  return tint;
}

// ---------------------------------------------------------------- time
// Everything that flickers is a function of the clock, so a film of the
// game can be stepped frame by frame and come out the same every time.
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const state = {
  lamp: true, lights: {}, mind: 0, frozen: false, lines: 380, reach: 0.6, tilt: 7,
  bench: query.has('bench'), storms: !query.has('calm'), manual: null, boltAt: -99, glimpseAt: -99, tearAt: -99, tearKind: 'hit',
  figures: [], danger: 0, revealAt: -99, seenSlot: -1, onReveal: null, night: null, dangerBase: 0,
  // The first minutes are an ordinary evening. build.day is read while a room is
  // being built; dayRoom is the room that still has its ordinary twin; turnAt is
  // when it started to go.
  build: { day: false }, dayRoom: null, turnAt: 1e9, twin: null, egg: 0, eggAt: null, waveAt: -99, melt: 0, rain: 0.25,
  rewAt: -99, poses: {}, spots: null, spotsRoom: null, keys: {}, near: null, lastDoor: -9,
  // The third night: the room as it would be if nothing had happened, shown for a few frames (sunAt, sunFor) or held (sunHold).
  sunAt: -99, sunFor: '', sunHold: false, held: 19 * 3600 + 58 * 60 + 14, growth: 0,
};
export const now = () => state.manual ?? performance.now() / 1000;
const FRAME = 1 / 15;
// How the evening goes: whole, then a frame of the other place, then more of
// them, then nothing else. 1 is the ordinary room.
const turning = '111101111011100111001100010011000100001000000100000';
export function day(t) {
  if (!state.dayRoom) {
    // Later on, the ordinary evening comes back for a moment at a time, to whoever is still looking.
    if (!state.twin) return 0;
    if (state.sunHold) return 1;
    const f = Math.floor((t - state.sunAt) / FRAME);
    return f >= 0 && f < state.sunFor.length ? +state.sunFor[f] : 0;
  }
  const k = Math.floor((t - state.turnAt) / FRAME);
  return k < 0 ? 1 : k >= turning.length ? 0 : +turning[k];
}
// A look at the world going on without you: a stutter, then a held breath of it, then gone.
const glances = ['1101111111', '111011111111110', '10111111', '1111111111111111101'];
export function sun(pattern) { state.sunFor = pattern ?? glances[Math.floor(Math.random() * glances.length)]; state.sunAt = now(); repaint(); return state.sunFor.length * FRAME; }
// Ordinary lightning: two hard frames, a gap, then a longer one that dies
// away. It is pale and it only lights things.
const strike = [1, 1, 0, 0.9, 0.75, 0.5, 0.3, 0.15];
// The reveal is the rare kind: the same storm, but for about a second the
// light is a black light and the room answers in colour.
const held = [1, 1, 0.15, 1, 1, 1, 0.95, 0.9, 0.85, 0.8, 0.72, 0.62, 0.5, 0.38, 0.26, 0.14];
function scheduled(t) {
  if (!state.storms) return null;
  const slot = Math.floor(t / 13), k = Math.floor((t - (slot * 13 + 3 + hash(slot) * 8)) / FRAME);
  if (k < 0 || k >= held.length) return null;
  // Seldom while the mind is whole. Less seldom after.
  return [k, hash(slot + 91) < 0.04 + 0.5 * Math.pow(state.mind, 1.5), slot];
}
function pale(t) {
  const k = Math.floor((t - state.boltAt) / FRAME);
  if (k >= 0 && k < strike.length) return strike[k];
  const s = scheduled(t);
  return s && !s[1] && s[0] < strike.length ? strike[s[0]] : 0;
}
function bolt(t) {
  const k = Math.floor((t - state.revealAt) / FRAME);
  if (k >= 0 && k < held.length) return held[k];
  const s = scheduled(t);
  if (s && s[1]) {
    if (state.seenSlot !== s[2]) { state.seenSlot = s[2]; state.onReveal?.('storm'); }
    return held[s[0]];
  }
  // With the mind going, two frames of the same thing with no storm to blame.
  return glimpse(t) ? 0.85 : 0;
}
// A flicker: two frames, more often as the mind goes.
function glimpse(t) {
  if (t >= state.glimpseAt && t - state.glimpseAt < FRAME * 3) return 1;
  if (state.mind <= 0) return 0;
  const slot = Math.floor(t / 1.6);
  if (state.mind < 0.3 || hash(slot + 40) > state.mind * state.mind * 0.6) return 0;
  const d = t - (slot * 1.6 + hash(slot + 7) * 1.3);
  return d >= 0 && d < FRAME * 2 ? 1 : 0;
}
// A Stuffhead's set shows something else for a third of a second, now and then.
function flash(t) {
  const slot = Math.floor(t / 2.6);
  if (hash(slot + 3) < 0.4) return 0;
  const d = t - (slot * 2.6 + hash(slot + 5) * 1.9);
  return d >= 0 && d < 0.34 ? 1 : 0;
}

// ---------------------------------------------------------------- shared state
const NEAREST = 1003, REPEAT = 1000;
let repaint = () => {};
function texel(name, wrap = true) {
  const map = new T.TextureLoader().load(asset(name + '.webp'), () => repaint());
  if (wrap) map.wrapS = map.wrapT = REPEAT;
  map.magFilter = map.minFilter = NEAREST;
  map.generateMipmaps = false;
  // Tiling textures stay chunky up close and are averaged when small, so a floor does not shimmer as the camera moves.
  if (wrap) { map.minFilter = 1008; map.generateMipmaps = true; }
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export const u = {
  tTime: { value: 0 },
  tGrid: { value: new Float32Array([200, 150]) },
  tRes: { value: new Float32Array([640, 380]) },
  tLamp: { value: new T.Vector3(0, 1.4, 0) },
  tLampOn: { value: 1 },
  tLampR: { value: 5.8 },
  tBulbs: { value: new Float32Array(16) },
  tSmall: { value: new T.Vector3(0.55, 0.78, 1.0) },
  tDark: { value: 1 },
  tPower: { value: 0 },
  tRoom: { value: new Float32Array([0, 0, 8, 8]) },
  tWin: { value: new Float32Array([99, 99]) },
  tBolt: { value: 0 },
  tBoltDir: { value: new T.Vector3(0.78, -0.5, 0.38).normalize() },
  tTruth: { value: 0 },
  tFlash: { value: 0 },
  tPale: { value: 0 },
  tDay: { value: 0 },
  tMelt: { value: 0 },
  tEgg: { value: new Float32Array([0, 0, 0, 0]) },
  tFloor: { value: null }, tWall: { value: null }, tRubble: { value: null }, tCard: { value: null },
};
function maps() {
  if (u.tFloor.value) return;
  u.tFloor.value = texel('tex-floor');
  u.tWall.value = texel('tex-wall');
  u.tRubble.value = texel('tex-rubble');
  u.tCard.value = texel('tex-testcard');
}

const lightGLSL = /* glsl */ `
  uniform float tTime; uniform vec3 tLamp; uniform float tLampOn; uniform float tLampR; uniform vec4 tBulbs[4]; uniform vec3 tSmall;
  uniform float tDark; uniform float tPower;
  float tBayer(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.0));
    float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
    return (m[i.x + i.y * 4] + 0.5) / 16.0;
  }
  // Light falls off in steps, and the steps are dithered into each other.
  float tBand(float a, vec2 fc) { return mix(a, floor(a * 9.0 + tBayer(fc)) / 9.0, 0.8); }
  vec3 tLight(vec3 P, vec3 N, vec2 fc) {
    // The void lights everything a little: red from below, blue from above.
    vec3 sum = mix(vec3(0.11, 0.01, 0.02), vec3(0.02, 0.028, 0.1), N.y * 0.5 + 0.5);
    // Whatever is down there glows, and the undersides of things catch it.
    sum += vec3(0.62, 0.05, 0.045) * max(-N.y, 0.0) * smoothstep(0.2, -1.5, P.y);
    sum += vec3(0.2, 0.014, 0.02) * (1.0 - abs(N.y)) * smoothstep(-0.2, -3.0, P.y);
    vec3 L = tLamp - P;
    float d = length(L);
    float a = clamp(1.0 - d / tLampR, 0.0, 1.0);
    a = a * a * (0.4 + 0.6 * max(dot(N, L / max(d, 0.001)), 0.0));
    sum += vec3(1.0, 0.84, 0.6) * tBand(a, fc) * 2.05 * tLampOn;
    for (int i = 0; i < 4; i++) {
      vec4 b = tBulbs[i];
      if (b.w <= 0.0) continue;
      L = b.xyz - P;
      d = length(L);
      // A strip light fills its room; a small light (a screen, a sign) only reaches so far.
      bool small = b.w < 0.5;
      a = clamp(1.0 - d / (small ? 4.6 : 12.5), 0.0, 1.0);
      a = a * (0.35 + 0.65 * max(dot(N, L / max(d, 0.001)), 0.0));
      sum += (small ? tSmall * b.w * 3.0 : vec3(0.5, 0.98, 0.74) * 1.45 * b.w) * tBand(a, fc);
    }
    return sum;
  }
`;
// The five flat inks of what is underneath, and how lightning finds its way in.
const beneathGLSL = /* glsl */ `
  uniform vec4 tRoom; uniform vec2 tWin; uniform float tBolt; uniform vec3 tBoltDir; uniform float tTruth; uniform float tFlash; uniform float tPale; uniform vec2 tRes;
  uniform sampler2D tCard; uniform float tDay; uniform float tMelt; uniform vec4 tEgg;
  vec3 tInk(float l) {
    vec3 c = l < 0.2 ? vec3(0.17, 0.06, 0.42) : l < 0.4 ? vec3(0.0, 0.62, 0.6) : l < 0.6 ? vec3(0.95, 0.09, 0.36) : l < 0.8 ? vec3(1.0, 0.5, 0.06) : vec3(1.0, 0.86, 0.12);
    return pow(c, vec3(2.2));
  }
  // 1 where a bolt from outside can reach P: through a window, over the wall, or anywhere not indoors.
  float tReach(vec3 P, vec3 N) {
    vec3 q = P - vec3(tRoom.x, 0.0, tRoom.y);
    float wall = -tRoom.z * 0.5;
    bool indoors = q.x > wall + 0.03 && q.x < tRoom.z * 0.5 && abs(q.z) < tRoom.w * 0.5 && q.y > -0.2;
    float open = 1.0;
    if (indoors) {
      vec3 h = q - tBoltDir * ((q.x - wall) / tBoltDir.x);
      bool through = h.y > 1.0 && h.y < 2.25 && (abs(h.z - tWin.x) < 0.8 || abs(h.z - tWin.y) < 0.8);
      open = float(through || (h.y > 3.05 && tDay < 0.5));
    }
    return open * smoothstep(0.0, 0.12, dot(N, -tBoltDir));
  }
`;
const snapGLSL = `
  gl_Position.xy = floor(gl_Position.xy / gl_Position.w * tGrid + 0.5) / tGrid * gl_Position.w;`;

// ---------------------------------------------------------------- materials
// Rooms, props and models: vertex colour (and a map, if the mesh has one)
// under the tape's own lighting.
// Glow levels: 1 lit when the power is on · 2 only in the dark · 3 always ·
// 4 the light under a door · 5 a screen · 6 paper that fluoresces · 7 a chalkboard.
export function surface(material, textured = true, stark = false) {
  maps();
  material.customProgramCacheKey = () => 'tape-surface3-' + textured + stark;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = 'attribute float glow; varying vec3 tP; varying vec3 tN; varying vec3 tL; varying float tGlow; uniform vec2 tGrid;\n' +
      shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n tL = position; tP = (modelMatrix * vec4(position, 1.0)).xyz; tN = mat3(modelMatrix) * normal; tGlow = glow;')
        // Figures keep the snapped-vertex wobble. Rooms do not: their floors are layered a hair apart (rugs, courts, mats),
        // and snapping let those layers swap places in patches whenever the camera moved.
        .replace('#include <project_vertex>', '#include <project_vertex>' + (textured ? '' : snapGLSL));
    shader.fragmentShader = 'varying vec3 tP; varying vec3 tN; varying vec3 tL; varying float tGlow; uniform sampler2D tFloor; uniform sampler2D tWall; uniform sampler2D tRubble;\n' +
      lightGLSL + beneathGLSL + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      {
        vec3 N = normalize(tN);
        vec3 base = diffuseColor.rgb;
        ${textured ? /* glsl */ `
        vec2 uv = abs(N.y) > 0.5 ? tP.xz : abs(N.x) > 0.5 ? vec2(tP.z, tP.y) : vec2(tP.x, tP.y);
        vec3 tex = tP.y < -0.3 ? texture2D(tRubble, uv * 0.2).rgb
          : (N.y > 0.5 && tP.y < 0.1) ? texture2D(tFloor, uv * 0.25).rgb
          : texture2D(tWall, uv * 0.25).rgb;
        float grime = dot(tex, vec3(0.299, 0.587, 0.114));
        base *= mix(0.5 + 1.15 * grime, 0.86 + 0.3 * grime, tDay);` : 'base = pow(base, vec3(0.8)) * 1.7 + 0.03;'}
        // What only shows in the dark is not there at all with the lights on.
        if (tGlow > 1.5 && tGlow < 2.5 && tDark < tBayer(gl_FragCoord.xy)) discard;
        vec3 c = base * tLight(tP, N, gl_FragCoord.xy);
        // An ordinary evening in May: the sun low in the west windows, the strip lights on, nothing wrong.
        if (tDay > 0.5) {
          vec3 amb = mix(vec3(0.5, 0.48, 0.5), vec3(0.84, 0.84, 0.88), N.y * 0.5 + 0.5);
          c = base * (amb + vec3(1.0, 0.8, 0.52) * 1.05 * tReach(tP, N)) * ${textured ? '1.0' : '0.62'};
        }
        // The egg lights whatever is near it, and it is not a colour the room has.
        if (tEgg.w > 0.0) {
          float ed = length(tEgg.xyz - tP);
          c += base * vec3(1.0, 0.22, 0.6) * tEgg.w * 2.4 * clamp(1.0 - ed / 3.4, 0.0, 1.0) * (0.75 + 0.25 * sin(tTime * 13.0));
        }
        float tone = pow(clamp(dot(base, vec3(0.3, 0.59, 0.11)) * 1.7, 0.0, 1.0), 0.5);
        // Lightning is a black light. The room drops to violet, and whatever is
        // pale in it (a white suit, chalk, paper, the light squares of the floor)
        // fluoresces. No second set of models: the same things, lit differently.
        // Plain lightning only lights what it reaches.
        if (tPale > 0.0) c += base * vec3(0.8, 0.86, 1.0) * 2.6 * tReach(tP, N) * tPale + base * vec3(0.1, 0.1, 0.16) * tPale;
        float tMax = max(base.r, max(base.g, base.b)), tMin = min(base.r, min(base.g, base.b));
        float tSat = (tMax - tMin) / (tMax + 0.02);
        if (tBolt > 0.0) {
          float shaft = tReach(tP, N);
          // Out of the direct light only what is nearly white answers. In it, anything light does.
          float pale = ${textured
            ? 'smoothstep(0.5, 0.64, tone) * (1.0 - smoothstep(0.34, 0.6, tSat))'
            : 'smoothstep(0.4, 0.6, tone) * (1.0 - smoothstep(0.4, 0.7, tSat))'};
          pale = max(pale, shaft * smoothstep(0.74, 0.8, tone));
          vec3 unlit = vec3(0.07, 0.016, 0.23) * (0.2 + 0.85 * tone) * (1.0 + 0.9 * shaft);
          vec3 lit = tInk(0.2 + 0.8 * fract(0.3 + tone * 1.1 + floor(tP.y * 2.6 + 0.5) * 0.37 + shaft * 0.4)) * (1.15 + 0.4 * shaft);
          c = mix(c, mix(unlit, lit, pale), tBolt);
        }
        // And for a frame or two, sometimes, that is simply how the room is.
        if (tTruth > 0.5) c = ${textured ? 'tInk(fract(tone * 1.6 + 0.3 + floor(tP.y * 0.7) * 0.2)) * (0.75 + 0.5 * step(0.5, tBayer(gl_FragCoord.xy * 0.5)))' : stark
          // What is really standing there has no colour at all, which is how you pick it out.
          ? 'vec3(1.0, 0.97, 0.88) * 1.5 * step(0.2, dot(base, vec3(0.3, 0.59, 0.11))) + vec3(0.03, 0.0, 0.05)'
          : 'pow(base, vec3(1.5)) * 1.15'};
        // Things that give off their own light.
        if (tGlow > 6.5) {
          // A chalkboard. What is written on it holds still until it does not.
          vec2 s = vec2(tP.x, tP.y);
          float run = tMelt * (0.55 + 0.45 * sin(s.x * 7.0 + 1.3)) * (0.6 + 0.4 * sin(s.x * 23.0));
          s.y += run * 0.9;
          float row = fract(s.y * 5.0), word = step(0.42, fract(sin(floor(s.x * 4.0 + floor(s.y * 5.0) * 3.7) * 12.9898) * 43758.5453));
          float chalk = step(0.62, row) * step(row, 0.8) * word * step(0.25, fract(s.x * 19.0)) * (1.0 - smoothstep(0.5, 1.2, run));
          // Where it has run, it has run into drips.
          float drip = tMelt * step(0.78, fract(s.x * 6.0 + 0.2)) * step(fract(s.y * 5.0), 0.9) * step(0.3, run);
          vec3 slate = vec3(0.06, 0.2, 0.15) * (0.8 + 0.2 * row);
          vec3 lit = mix(slate, vec3(0.92, 0.94, 0.88), max(chalk, drip * 0.8));
          c = lit * mix(tLight(tP, N, gl_FragCoord.xy) * 1.1, vec3(0.95), tDay);
          if (tBolt > 0.0) c = mix(c, mix(vec3(0.07, 0.016, 0.23), tInk(0.2 + 0.8 * fract(s.y * 1.7)), max(chalk, drip)), tBolt);
        } else if (tGlow > 4.5 && tGlow < 5.5) {
          float snow = fract(sin(dot(floor(tL.xy * 110.0) + floor(tTime * 15.0), vec2(12.9898, 78.233))) * 43758.5453);
          vec3 card = texture2D(tCard, tL.xy * 2.4 + vec2(0.37, floor(tTime * 7.5) * 0.11)).rgb * 1.7;
          c = mix(vec3(0.45 + 0.75 * snow) * vec3(0.8, 1.0, 0.95), card, max(max(tFlash, tTruth), step(0.05, tBolt)));
        } else if (tGlow > 5.5) {
          // Paper on the wall: a washed-out notice until the flash, and then not a notice.
          vec2 s = vec2(abs(N.x) > 0.5 ? tP.z : tP.x, tP.y);
          vec3 art = tInk(0.2 + 0.8 * fract(floor((s.x + s.y) * 5.0) * 0.2 + floor(s.y * 2.2) * 0.4));
          vec3 paper = vec3(0.66, 0.63, 0.55) * (0.72 + 0.28 * step(0.3, fract(s.y * 9.0))) * tLight(tP, N, gl_FragCoord.xy);
          c = mix(paper, art * 1.4, tBolt);
        } else if (tGlow > 3.5) {
          // The light under a door, from whatever the next room is now. It is never the same colour for long.
          c = tInk(0.2 + 0.8 * fract(floor(tTime * 0.35 + tP.x * 0.21 + tP.z * 0.17) * 0.2 + 0.4)) * (0.55 + 0.25 * sin(tTime * 2.3 + tP.x + tP.z)) * (1.0 - tPower * 0.6);
        } else if (tGlow > 2.5) c = diffuseColor.rgb * (1.5 + 0.25 * sin(tTime * 2.3 + tP.x));
        else if (tGlow > 1.5) c = mix(c, diffuseColor.rgb * 1.9, tDark * (0.82 + 0.18 * sin(tTime * 1.7 + tP.x + tP.z)));
        else if (tGlow > 0.5) c = mix(c * 0.6, diffuseColor.rgb * 2.4, tPower);
        // Everything below the floor is going back to where it came from.
        float sink = smoothstep(-1.5, -9.0, tP.y);
        c = mix(c, tTruth > 0.5 ? tInk(0.5) * 0.5 : vec3(0.11, 0.006, 0.018), sink * 0.94);
        outgoingLight = c;
      }
      #include <opaque_fragment>`);
  };
  return material;
}

// Cutouts: lit from where their feet are, and seen at whatever resolution
// they were drawn. (The test room is all models now; cutouts remain for
// anything that has not been modelled yet.)
export function cutout(material, depth, kind) {
  const map = material.map;
  // A watcher is only there with the lights off, and its head is a lit screen.
  const watcher = kind === 'watcher';
  if (map) { map.magFilter = map.minFilter = NEAREST; map.generateMipmaps = false; }
  material.depthTest = true;
  material.customProgramCacheKey = () => 'tape-cutout';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, { tScreen: { value: watcher ? 0.8 : 2 }, tShy: { value: watcher ? 1 : 0 } });
    depth(shader);
    shader.vertexShader = 'varying vec3 tFoot;\n' + shader.vertexShader.replace('void main() {', 'void main() {\n tFoot = modelMatrix[3].xyz;');
    shader.fragmentShader = 'varying vec3 tFoot; uniform float tScreen; uniform float tShy;\n' + lightGLSL + shader.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
       vec3 seen = diffuseColor.rgb * min(tLight(tFoot + vec3(0.0, 1.1, 0.0), normalize(vec3(0.5, 0.45, 0.5)), gl_FragCoord.xy) * 1.25, vec3(1.6));
       float snow = fract(sin(dot(floor(vMapUv * vec2(102.0, 208.0)) + floor(tTime * 15.0), vec2(12.9898, 78.233))) * 43758.5453);
       vec3 screen = diffuseColor.rgb * (0.9 + 0.9 * snow) * vec3(0.8, 1.0, 0.95);
       diffuseColor.rgb = mix(seen, screen, step(tScreen, vMapUv.y) * smoothstep(0.3, 0.6, dot(diffuseColor.rgb, vec3(0.333))));
       diffuseColor.a = step(0.5, diffuseColor.a) * opacity * mix(1.0, smoothstep(0.55, 0.95, tDark), tShy);`);
  };
  return material;
}

// ---------------------------------------------------------------- the island
function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// Where a room's west wall has windows, as centres along the wall. A room
// with a west door keeps clear of it.
export function windows(room, D) {
  const door = room.exits?.w ? (room.exits.w.offset - 0.5) * D : 99;
  return [-D * 0.28, -D * 0.02].filter((z) => Math.abs(z - door) > 1.9);
}
const SILL = 1.0, HEAD = 2.25, HALF = 0.8;

// How tall each stretch of wall still stands. Stretches with a door or a
// window in them are left whole; the rest broke off wherever they broke off.
export function skyline(room, face, length, H) {
  const rand = rng(room.id + face);
  const n = Math.max(2, Math.round(length / 1.6));
  if (state.build.day) return Array.from({ length: n }, () => H + 0.12);
  const heights = [];
  const bite = Math.floor(rand() * n), size = 1 + Math.floor(rand() * 2.2);
  for (let i = 0; i < n; i++) {
    let h = H + 0.15 + rand() * 0.75;
    if (i >= bite && i < bite + size) h = 0.9 + rand() * 0.9;
    else if (rand() < 0.22) h = H - 0.5 - rand() * 0.6;
    heights.push(h);
  }
  const keep = (at, reach) => {
    for (let i = Math.max(0, Math.floor(at - reach)); i <= Math.min(n - 1, Math.floor(at + reach)); i++) heights[i] = Math.max(heights[i], H + 0.1);
  };
  for (const [dir, exit] of Object.entries(room.exits || {})) if (dir[0] === face) keep(exit.offset * n, 0.9);
  if (face === 'w') for (const z of windows(room, length)) keep((z / length + 0.5) * n, 0.75);
  return heights;
}
// The wall along one side as rectangles [along, up, width, height], with the
// windows left out of the west one.
export function wall(room, face, length, H) {
  const heights = skyline(room, face, length, H), step = length / heights.length;
  const panes = face === 'w' ? windows(room, length) : [];
  const out = [];
  heights.forEach((h, i) => {
    const a = i * step - length / 2, b = a + step;
    const cut = panes.filter((z) => z + HALF > a && z - HALF < b);
    if (!cut.length) return out.push([(a + b) / 2, h / 2, step, h]);
    out.push([(a + b) / 2, SILL / 2, step, SILL], [(a + b) / 2, (HEAD + h) / 2, step, h - HEAD]);
    // What is left of this stretch between and beside the openings.
    let from = a;
    for (const z of [...cut, null]) {
      const to = z === null ? b : Math.max(a, z - HALF);
      if (to - from > 0.01) out.push([(from + to) / 2, (SILL + HEAD) / 2, to - from, HEAD - SILL]);
      if (z !== null) from = Math.min(b, z + HALF);
    }
  });
  return out;
}

// A ragged strip between two edges, drawn both ways round so it shows from
// either side. `at` turns a point along the strip into a place in the room.
function ribbon(tri, pts, widths, at, colour) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
    const p = [[ax + nx * widths[i], ay + ny * widths[i]], [ax - nx * widths[i], ay - ny * widths[i]],
      [bx - nx * widths[i + 1], by - ny * widths[i + 1]], [bx + nx * widths[i + 1], by + ny * widths[i + 1]]].map(at);
    tri(p[0], p[1], p[2], colour); tri(p[0], p[2], p[3], colour);
    tri(p[2], p[1], p[0], colour); tri(p[3], p[2], p[0], colour);
  }
}

// What is under the floor, what has come away from it, and what the room
// still has for light. `tri` takes room-relative points and a colour;
// `glow` marks what follows as self-lit (see surface()).
export function island(room, { box, tri, glow }, W, D, H) {
  if (state.build.day) return grounds(room, { box, tri, glow }, W, D, H);
  const rand = rng(room.id + 'island');
  const cols = Math.max(3, Math.round(W / 1.9)), rows = Math.max(3, Math.round(D / 1.9));
  const rock = [0x5c5a60, 0x4a474e, 0x6b6468, 0x3d3a41, 0x5a4a44];
  const pts = [];
  for (let j = 0; j <= rows; j++) {
    pts.push([]);
    for (let i = 0; i <= cols; i++) {
      const fx = i / cols, fz = j / rows;
      const edge = Math.min(fx, 1 - fx, fz, 1 - fz) * 2;
      const rim = edge === 0;
      const depth = rim ? 0.44 : 0.9 + Math.pow(edge, 0.7) * (3.2 + rand() * 4.4) + rand() * 0.8;
      const jitter = rim ? 0 : 0.5;
      pts[j].push([(fx - 0.5) * W + (rand() - 0.5) * jitter, -depth, (fz - 0.5) * D + (rand() - 0.5) * jitter]);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
    const k = rock[Math.floor(rand() * rock.length)];
    // Wound so the faces look down and out.
    if ((i + j) % 2) { tri(a, b, c, k); tri(a, c, d, rock[Math.floor(rand() * rock.length)]); }
    else { tri(a, b, d, k); tri(b, c, d, rock[Math.floor(rand() * rock.length)]); }
  }
  // Rebar and pipe hanging out of the break.
  for (let n = 0; n < 7; n++) {
    const x = (rand() - 0.5) * W * 0.9, z = (rand() - 0.5) * D * 0.9, len = 1.5 + rand() * 4.5;
    box(x, -0.6 - len / 2, z, 0.07, len, 0.07, n % 3 ? 0x6b3a2a : 0x8a8f96);
  }
  // Pieces that came away and have not finished leaving.
  const drift = [[W * 0.62, -1.4, D * 0.2], [W * 0.3, -2.6, D * 0.66], [-W * 0.1, -3.4, D * 0.72], [W * 0.74, -3.1, -D * 0.2], [W * 0.66, 0.9, D * 0.58]];
  for (const [x, y, z] of drift) chunk(tri, [x + (rand() - 0.5), y, z + (rand() - 0.5)], [0.7 + rand() * 1.3, 0.3 + rand() * 0.5, 0.6 + rand() * 1.1], rand() * 6.28, (rand() - 0.5) * 0.9, rock[Math.floor(rand() * 3)]);
  // A flight of stairs that goes on after the building stops.
  const sx = W / 2 + 0.6, sz = D * 0.12;
  for (let s = 0; s < 7; s++) box(sx + s * 0.62, -0.25 + s * 0.3 + (s > 4 ? (s - 4) * 0.35 : 0), sz + (s > 4 ? (s - 4) * 0.3 : 0), 0.6, 0.14, 1.5, s % 2 ? 0x5c5a60 : 0x6b6468);
  fittings(room, { box, tri, glow }, W, D, H);
  // What somebody wrote on the wall, in something that only shows in the dark.
  const board = room.id === 'lobby';
  glow(2);
  const wx = board ? W * 0.3 : -W * 0.27, wy = 1.55, wz = -D / 2 + 0.04, g = 0x7fffd0;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    box(wx + Math.cos(a) * 0.78, wy + Math.sin(a) * 0.78, wz, 0.2, 0.08, 0.02, g);
  }
  box(wx, wy, wz, 0.18, 0.5, 0.02, g);
  box(wx, wy, wz, 0.5, 0.14, 0.02, g);
  for (const s of [-1, 1]) box(wx + s * 0.02, wy - 1.05, wz, 0.07, 0.3, 0.02, g);
  // A door nobody built, outlined on the west wall.
  const [fx, fy_, fz] = fakeDoorAt(room, W, D);
  box(fx, 1.05, fz - 0.62, 0.02, 2.1, 0.07, 0xff3b5c);
  box(fx, 1.05, fz + 0.62, 0.02, 2.1, 0.07, 0xff3b5c);
  box(fx, 2.1, fz, 0.02, 0.07, 1.3, 0xff3b5c);
  glow(0);
}
export const fakeDoorAt = (room, W, D) => [-W / 2 + 0.04, 1.05, D * 0.24];
// What a room has by day or by night: window frames, a strip light, a switch, paper on the walls.
function fittings(room, { box, glow }, W, D, H) {
  const day = state.build.day;
  for (const z of windows(room, D)) {
    const x = -W / 2 + 0.05, mid = (SILL + HEAD) / 2, tall = HEAD - SILL, frame = day ? 0xe8e4d8 : 0x2c2a30;
    box(x, SILL - 0.04, z, 0.14, 0.09, HALF * 2 + 0.16, day ? 0xf2efe6 : 0x8a8f96);
    box(x, HEAD + 0.04, z, 0.1, 0.08, HALF * 2 + 0.12, frame);
    for (const s of [-1, 0, 1]) box(x, mid, z + s * HALF, 0.08, tall, s ? 0.08 : 0.045, frame);
    box(x, mid + 0.1, z, 0.08, 0.045, HALF * 2, frame);
  }
  // One strip light, hung from nothing (by day, from a ceiling you are looking through).
  const fy = H + 0.25;
  if (!day) { box(0, fy + 1.0, 0, 0.03, 2, 0.03, 0x303038); box(1.4, fy + 1.0, 0, 0.03, 2, 0.03, 0x303038); }
  box(0.7, fy, 0, 2.2, 0.07, 0.16, 0x8a8f96);
  glow(1);
  for (const s of [-1, 1]) box(0.7, fy - 0.03, s * 0.17, 2.05, 0.09, 0.09, 0xc9f2dc);
  glow(0);
  const [sx_, sy_, sz_] = switchAt(room, W, D);
  box(sx_, sy_ - 0.5, sz_ - 0.05, 0.26, 0.38, 0.06, 0xd8d2c0);
  glow(3);
  box(sx_, sy_ - 0.45, sz_ - 0.01, 0.06, 0.12, 0.03, day ? 0x4a8a5a : 0xe04a2a);
  // Notices on the walls. Under a flash they are something else.
  glow(6);
  const nz = -D / 2 + 0.035, wxp = -W / 2 + 0.035, board = room.id === 'lobby';
  if (!board) { box(W * 0.3, 1.62, nz, 0.74, 1.0, 0.02, 0xcfc8b4); box(-W * 0.06, 1.95, nz, 1.7, 0.42, 0.02, 0xcfc8b4); }
  box(W * 0.3 + 0.95, 1.5, nz, 0.5, 0.66, 0.02, 0xcfc8b4);
  box(wxp, 1.6, -D * 0.4, 0.02, 0.9, 0.66, 0xcfc8b4);
  if (board) { box(wxp, 1.65, D * 0.3, 0.02, 0.8, 1.2, 0xcfc8b4); box(W * 0.3 - 0.3, 1.7, nz, 0.6, 0.8, 0.02, 0xcfc8b4); }
  glow(0);
}
// The same evening, before: lawn, a car park, the rest of the building as a plan.
function grounds(room, b, W, D, H) {
  const { box, tri } = b, rand = rng(room.id + 'grounds');
  fittings(room, b, W, D, H);
  const [rx, rz] = room.rect, ox = -(rx + room.rect[2] / 2) * 8, oz = -(rz + room.rect[3] / 2) * 8;
  // Lawn as far as the camera can see, mown in stripes.
  box(-10, -0.42, 0, 130, 0.1, 130, 0x74b352);
  for (let i = -8; i < 8; i++) box(-W / 2 - 4 - 14, -0.36, i * 6 + 1.5, 28, 0.02, 3, 0x82c15c);
  // The rest of the wing, drawn the way a fire plan draws it.
  box(ox + 20, -0.33, oz + 20, 40.6, 0.12, 40.6, 0xd6cfbd);
  for (let i = 0; i <= 5; i++) { box(ox + i * 8, -0.262, oz + 20, 0.12, 0.012, 40, 0xb9b09c); box(ox + 20, -0.262, oz + i * 8, 40, 0.012, 0.12, 0xb9b09c); }
  // A path along the windows, and one out to the cars.
  const wx = -W / 2;
  box(wx - 1.3, -0.33, oz + 20, 1.9, 0.1, 44, 0xdcd6c8);
  box(wx - 8, -0.33, 2.2, 12, 0.1, 1.6, 0xdcd6c8);
  // Staff parking. A Friday night: half full.
  box(wx - 22, -0.34, 1, 15, 0.1, 30, 0x50525a);
  for (let i = -6; i <= 6; i++) { box(wx - 17.4, -0.28, i * 2.2 + 1, 3.6, 0.012, 0.1, 0xe9e6dc); box(wx - 26.6, -0.28, i * 2.2 + 1, 3.6, 0.012, 0.1, 0xe9e6dc); }
  const paint = [0xb5332e, 0x3b5ea8, 0xe8e6e0, 0x2f6b4f, 0x8a8f96, 0xd9c27a, 0x7a2f3a];
  const car = (x, z, c, long = 3.3) => { box(x, 0.18, z, long, 0.55, 1.5, c); box(x - 0.15, 0.68, z, long * 0.52, 0.48, 1.36, c); box(x - 0.15, 0.7, z, long * 0.5, 0.36, 1.4, 0x2b3440); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(x + sx * long * 0.3, -0.1, z + sz * 0.72, 0.5, 0.5, 0.16, 0x1c1c20); };
  for (const [slot, side] of [[-5, 0], [-3, 0], [-2, 0], [1, 0], [4, 0], [-4, 1], [0, 1], [2, 1], [5, 1]]) car(side ? wx - 26.6 : wx - 17.4, slot * 2.2 + 2.1, paint[Math.floor(rand() * paint.length)]);
  // The bus that brought the after-prom committee.
  box(wx - 22, 0.75, -17, 8.4, 2.0, 2.3, 0xe2b93b); box(wx - 22, 1.15, -17, 7.6, 0.6, 2.34, 0x2b3440); box(wx - 22, -0.1, -17, 6.2, 0.5, 2.36, 0x1c1c20);
  // Trees, and the long shadows of eight o'clock in May.
  const tree = (x, z, k = 1) => {
    box(x, 0.5 * k, z, 0.34, 1.9 * k, 0.34, 0x6b4a32);
    chunk(tri, [x, 2.3 * k, z], [2.3 * k, 1.5 * k, 2.1 * k], rand() * 3, 0.1, 0x3f8a3a);
    chunk(tri, [x + 0.2, 3.3 * k, z - 0.1], [1.5 * k, 1.1 * k, 1.5 * k], rand() * 3, -0.1, 0x57a548);
    box(x + 3.4 * k, -0.352, z + 1.6 * k, 5.2 * k, 0.01, 2.0 * k, 0x5e9a44);
  };
  for (const [x, z, k] of [[-5.5, -9, 1], [-6.2, 7.5, 1.15], [-9, -1.6, 0.9], [-11, 12, 1], [-8, -17, 1.1], [-13, -8.5, 1.2], [-7, 16, 0.95], [-34, -4, 1.3], [-33, 10, 1.1], [-36, -16, 1.2]]) tree(wx + x, z, k);
  // The flag, the sign, a bench.
  box(wx - 6.2, 2.9, 4.6, 0.09, 6.6, 0.09, 0xd9dbe0);
  box(wx - 5.5, 5.55, 4.6, 1.3, 0.24, 0.03, 0xb5332e); box(wx - 5.5, 5.31, 4.6, 1.3, 0.24, 0.03, 0xf2efe6); box(wx - 5.5, 5.07, 4.6, 1.3, 0.24, 0.03, 0xb5332e); box(wx - 5.86, 5.43, 4.61, 0.56, 0.48, 0.03, 0x2f3f86);
  box(wx - 10.5, 0.1, -3.4, 0.5, 0.9, 3.4, 0x9c5441); box(wx - 10.22, 0.25, -3.4, 0.06, 0.5, 2.9, 0xf2efe6); box(wx - 10.5, 0.6, -3.4, 0.6, 0.1, 3.6, 0xd9d4c8);
  box(wx - 3.2, 0.0, 5.6, 0.5, 0.08, 1.6, 0x865044); box(wx - 3.45, 0.25, 5.6, 0.08, 0.5, 1.6, 0x865044);
  // Somebody's corsage box on the path, and a few balloons that got away, tied to the rail.
  for (const [dx, c] of [[0, 0xe64166], [0.3, 0xf1b337], [-0.25, 0x3b5ea8]]) { box(wx - 2.2 + dx, 1.2, 0.6 + dx, 0.02, 1.6, 0.02, 0xd9dbe0); chunk(tri, [wx - 2.2 + dx, 2.2 + dx * 0.6, 0.6 + dx], [0.42, 0.5, 0.42], dx * 4, 0.2, c); }
}

// The detention room, as the script has it: rows of desks, the vice
// principal's desk under the board, a bin of confiscated things. `after` is
// the same furniture once the room has gone over.
export const seats = { mirlande: [-1.9, -0.4], sofia: [-0.2, -0.4], hunter: [1.5, -0.4], nidal: [-1.9, 1.0], shaun: [-0.2, 1.0], ryan: [1.5, 1.0], charity: [-1.9, 2.4], wendy: [-0.2, 2.4], caleb: [1.5, 2.4] };
export const katzDesk = [-2.45, -2.75];
export function classroom(room, { box, tri, glow }, W, D) {
  const after = !state.build.day, rand = rng('detention'), wood = after ? 0x7a5a48 : 0xc9925e, steel = after ? 0x5c5a60 : 0x9aa0a8, seat = after ? 0x4a5d6e : 0x3f7fb5;
  const nz = -D / 2;
  // The board, with its tray. By night it is glow 7 too: the shader runs the chalk.
  box(-2.4, 1.6, nz + 0.05, 2.9, 1.3, 0.05, 0x6b4a32);
  glow(7);
  box(-2.4, 1.6, nz + 0.085, 2.7, 1.12, 0.02, 0x1f4a3c);
  glow(0);
  box(-2.4, 0.98, nz + 0.13, 2.7, 0.05, 0.12, steel);
  if (after) for (let k = 0; k < 7; k++) { glow(7); box(-3.5 + k * 0.36 + rand() * 0.1, 0.92 - (0.15 + rand() * 0.5) / 2, nz + 0.09, 0.05, 0.15 + rand() * 0.5, 0.02, 0x1f4a3c); glow(0); }
  // A clock over the door, a flag, the speaker for the PA.
  box(0, 2.42, nz + 0.05, 0.42, 0.42, 0.05, after ? 0x3b3940 : 0xf2efe6); box(0, 2.42, nz + 0.08, 0.03, 0.18, 0.02, 0x1c1c20); box(0.07, 2.4, nz + 0.08, 0.14, 0.03, 0.02, 0x1c1c20);
  box(3.2, 2.2, nz + 0.07, 0.5, 0.36, 0.1, after ? 0x4a474e : 0xb9b09c);
  if (!after) { box(3.55, 1.5, nz + 0.25, 0.05, 2.6, 0.05, 0xd9c27a); box(3.2, 2.35, nz + 0.27, 0.7, 0.5, 0.03, 0xb5332e); box(3.38, 2.47, nz + 0.275, 0.3, 0.26, 0.03, 0x2f3f86); }
  // Radiators under the windows, and a shelf of textbooks nobody asked for.
  for (const z of windows(room, D)) { box(-W / 2 + 0.16, 0.42, z, 0.18, 0.62, 1.3, after ? 0x6b6468 : 0xe1ddd2); for (let k = -3; k <= 3; k++) box(-W / 2 + 0.26, 0.42, z + k * 0.18, 0.02, 0.56, 0.05, after ? 0x4a474e : 0xc4c0b6); }
  box(-W / 2 + 0.3, 0.5, 2.6, 0.42, 1.0, 1.7, wood);
  for (let k = 0; k < 7; k++) box(-W / 2 + 0.34, 0.78, 1.95 + k * 0.2, 0.3, 0.36, 0.14, [0xb5332e, 0x2f6b4f, 0x3b5ea8, 0xd9c27a][k % 4]);
  // The AV cart. Its tape deck is running.
  box(3.3, 0.5, 3.1, 0.8, 0.06, 0.6, steel); box(3.3, 0.95, 3.1, 0.8, 0.06, 0.6, steel);
  for (const [dx, dz] of [[-0.36, -0.26], [0.36, -0.26], [-0.36, 0.26], [0.36, 0.26]]) box(3.3 + dx, 0.5, 3.1 + dz, 0.04, 1.0, 0.04, steel);
  box(3.3, 1.3, 3.1, 0.7, 0.62, 0.55, 0x2b2b30); box(3.3 - 0.0, 1.32, 3.1 - 0.28, 0.54, 0.42, 0.02, after ? 0x1a2a2a : 0x3a4a4a);
  box(3.3, 0.62, 3.1, 0.6, 0.14, 0.42, 0x1c1c20); glow(3); box(3.52, 0.63, 3.1 - 0.215, 0.05, 0.03, 0.01, 0xe04a2a); glow(0);
  // A desk and its chair, facing the board; knocked about, if this is after.
  const desk = (x, z, yaw = 0, roll = 0, lift = 0) => {
    const top = [x, 0.82 + lift, z];
    if (!yaw && !roll) {
      box(x, 0.82, z, 0.95, 0.06, 0.62, wood); box(x, 0.7, z, 0.8, 0.14, 0.5, steel);
      for (const [dx, dz] of [[-0.42, -0.26], [0.42, -0.26], [-0.42, 0.26], [0.42, 0.26]]) box(x + dx, 0.4, z + dz, 0.04, 0.8, 0.04, steel);
      box(x, 0.5, z + 0.62, 0.5, 0.06, 0.46, seat); box(x, 0.86, z + 0.86, 0.5, 0.5, 0.05, seat);
      for (const [dx, dz] of [[-0.22, 0.42], [0.22, 0.42], [-0.22, 0.84], [0.22, 0.84]]) box(x + dx, 0.24, z + dz, 0.035, 0.5, 0.035, steel);
      return;
    }
    chunk(tri, top, [0.95, 0.06, 0.62], yaw, roll, wood);
    chunk(tri, [x, 0.42 + lift, z], [0.8, 0.72, 0.5], yaw, roll, steel);
    const cx = x + Math.sin(yaw + 0.9) * 0.9, cz = z + Math.cos(yaw + 0.9) * 0.9;
    chunk(tri, [cx, 0.28, cz], [0.5, 0.06, 0.46], yaw * 1.7, 1.2, seat);
    chunk(tri, [cx + 0.2, 0.3, cz + 0.1], [0.5, 0.5, 0.05], yaw * 1.7, 0.3, seat);
  };
  for (const [name, [x, z]] of Object.entries(seats)) {
    if (!after) { desk(x, z); continue; }
    // Everything went away from the egg, as far as the walls let it.
    const dx = x - katzDesk[0], dz = z - katzDesk[1], d = Math.hypot(dx, dz), push = 1.5 + rand() * 1.1;
    const nx = Math.max(-3.2, Math.min(3.3, x + (dx / d) * push + (rand() - 0.5))), nz_ = Math.max(-1.2, Math.min(3.3, z + (dz / d) * push + (rand() - 0.5)));
    desk(nx, nz_, rand() * 6.28, rand() < 0.45 ? 1.45 : (rand() - 0.5) * 0.5, rand() < 0.3 ? 0.12 : 0);
  }
  // The vice principal's desk, the bin, an apple nobody gave him.
  const [kx, kz] = katzDesk;
  if (!after) {
    box(kx, 0.86, kz, 2.0, 0.08, 0.9, 0x9a6a44); box(kx, 0.45, kz, 1.86, 0.74, 0.78, 0x7d5536);
    box(kx - 0.5, 1.08, kz - 0.08, 0.46, 0.36, 0.34, 0x8a8f96); box(kx - 0.5, 1.26, kz - 0.08, 0.5, 0.03, 0.38, 0x6b6468);
    box(kx + 0.75, 0.94, kz + 0.1, 0.1, 0.1, 0.1, 0xb5332e); box(kx + 0.3, 0.92, kz - 0.2, 0.34, 0.03, 0.26, 0xf2efe6);
    box(kx - 0.2, 0.5, kz - 0.75, 0.56, 0.06, 0.5, 0x2b2b30); box(kx - 0.2, 0.9, kz - 0.98, 0.56, 0.7, 0.06, 0x2b2b30);
  } else {
    chunk(tri, [kx + 0.3, 0.6, kz + 0.15], [2.0, 0.08, 0.9], 0.5, 0.42, 0x6b4a32);
    chunk(tri, [kx + 0.2, 0.36, kz + 0.1], [1.86, 0.7, 0.78], 0.5, 0.42, 0x5a3f2c);
    // The bin landed the right way up. It would.
    box(0.4, 0.2, -3.2, 0.46, 0.36, 0.34, 0x5c5a60); box(0.4, 0.38, -3.2, 0.5, 0.03, 0.38, 0x4a474e);
    glow(3); box(0.4, 0.43, -3.2, 0.14, 0.1, 0.12, 0xff4fb0); glow(0);
  }
}

// The vice principal's office, on the third night. By its own light it is the
// office it was at one second to eight: desk, blotter, two chairs for whoever
// has been sent down. With the light off it is what has been living in it.
// Returns false on any other night, and the room keeps the furniture it had.
export const katzChair = [-2.0, -2.35];
export function office(room, { box, tri, glow }, W, D, H = 3) {
  if (!state.night?.sunny?.(room.id)) return false;
  const day = state.build.day, rand = rng('office'), nz = -D / 2, wx = -W / 2;
  const wood = 0x9a6a44, dark = 0x7d5536, steel = 0x9aa0a8, flesh = 0x4a0e13, wet = 0x7a1820, pale = 0xe9e0c9;
  const [kx, kz] = katzChair;
  if (day) {
    // A rug the district paid for, and the desk on it.
    box(kx, 0.02, kz + 0.9, 4.2, 0.03, 3.4, 0x8c2639); box(kx, 0.03, kz + 0.9, 3.8, 0.03, 3.0, 0xa6404a);
    box(kx, 0.86, kz, 2.2, 0.08, 1.0, wood); box(kx, 0.44, kz, 2.06, 0.76, 0.86, dark);
    box(kx - 0.55, 0.92, kz + 0.05, 0.6, 0.03, 0.42, 0x2f6b4f); box(kx + 0.7, 0.98, kz - 0.2, 0.12, 0.16, 0.12, 0xf2efe6);
    box(kx + 0.3, 1.0, kz - 0.3, 0.34, 0.26, 0.04, 0xd9c27a); box(kx - 0.9, 0.95, kz - 0.25, 0.1, 0.1, 0.1, 0xb5332e);
    // The nameplate. It took him nine years to get the VICE taken off the door and it is still on the desk.
    box(kx, 0.94, kz + 0.42, 0.7, 0.1, 0.06, 0x2b2b30); glow(3); box(kx, 0.94, kz + 0.455, 0.56, 0.05, 0.01, 0xd9c27a); glow(0);
    box(kx, 0.5, kz - 0.85, 0.6, 0.08, 0.56, 0x2b2b30); box(kx, 1.0, kz - 1.1, 0.6, 1.0, 0.08, 0x2b2b30);
    // Two chairs for the sent-down.
    for (const dx of [-0.75, 0.75]) { box(kx + dx, 0.46, kz + 1.5, 0.5, 0.06, 0.46, 0x3f7fb5); box(kx + dx, 0.82, kz + 1.74, 0.5, 0.5, 0.05, 0x3f7fb5); for (const [ax, az] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.2], [0.2, 0.2]]) box(kx + dx + ax, 0.22, kz + 1.5 + az, 0.035, 0.46, 0.035, steel); }
    // Filing cabinets. Eleven years of other people's permanent records.
    for (let i = 0; i < 4; i++) { const x = 0.7 + i * 0.62; box(x, 0.7, nz + 0.36, 0.56, 1.4, 0.62, i % 2 ? 0x8f9a8c : 0x9aa593); for (let k = 0; k < 4; k++) { box(x, 0.24 + k * 0.33, nz + 0.675, 0.46, 0.26, 0.02, 0xb4bfae); box(x, 0.27 + k * 0.33, nz + 0.69, 0.16, 0.03, 0.02, 0x5c5a60); } }
    box(1.65, 1.5, nz + 0.36, 0.5, 0.2, 0.4, 0xd9c27a); box(2.5, 1.55, nz + 0.36, 0.16, 0.3, 0.16, 0xd9c27a);
    // Diplomas, the clock, a pennant.
    for (const [x, y] of [[-0.6, 2.05], [-0.05, 2.05], [-0.6, 1.5]]) { box(x, y, nz + 0.05, 0.44, 0.36, 0.03, 0x2b2b30); box(x, y, nz + 0.07, 0.36, 0.28, 0.02, 0xf2efe6); }
    box(-3.2, 2.45, nz + 0.05, 0.4, 0.4, 0.05, 0xf2efe6); box(-3.2, 2.45, nz + 0.08, 0.03, 0.16, 0.02, 0x1c1c20); box(-3.12, 2.45, nz + 0.08, 0.16, 0.03, 0.02, 0x1c1c20);
    box(2.9, 2.2, nz + 0.05, 0.9, 0.3, 0.02, 0x8c2639); box(2.9, 2.2, nz + 0.065, 0.5, 0.1, 0.02, 0xd9c27a);
    // A ficus he waters himself, the flag, the hat stand.
    box(3.4, 0.25, nz + 0.6, 0.5, 0.5, 0.5, 0xb9643c); box(3.4, 0.9, nz + 0.6, 0.08, 0.9, 0.08, 0x6b4a32);
    chunk(tri, [3.4, 1.6, nz + 0.6], [1.1, 0.9, 1.0], 0.5, 0.1, 0x3f8a3a); chunk(tri, [3.3, 2.15, nz + 0.65], [0.7, 0.6, 0.7], 1.1, -0.1, 0x57a548);
    box(wx + 0.5, 1.3, nz + 0.5, 0.05, 2.6, 0.05, 0xd9c27a); box(wx + 0.84, 2.2, nz + 0.52, 0.66, 0.46, 0.03, 0xb5332e); box(wx + 0.68, 2.31, nz + 0.525, 0.3, 0.24, 0.03, 0x2f3f86);
    box(3.5, 0.9, 2.6, 0.06, 1.8, 0.06, dark); box(3.5, 1.7, 2.6, 0.4, 0.05, 0.4, dark); chunk(tri, [3.42, 1.35, 2.52], [0.3, 0.7, 0.2], 0.4, 0.05, 0x6b6468);
    // The bin of confiscated things, on its own little table, under the window.
    box(wx + 0.55, 0.36, 2.2, 0.7, 0.72, 0.9, dark); box(wx + 0.55, 0.9, 2.2, 0.5, 0.34, 0.6, 0x8a8f96); box(wx + 0.55, 1.08, 2.2, 0.54, 0.03, 0.64, 0x6b6468);
    box(wx + 0.5, 1.12, 2.1, 0.16, 0.06, 0.2, 0xe64166); box(wx + 0.62, 1.12, 2.34, 0.12, 0.07, 0.12, 0xf1b337);
    return true;
  }
  // After. The rug goes all the way under it now, and is not a rug.
  box(kx + 0.3, 0.03, kz + 1.5, 4.4, 0.05, 4.6, wet);
  for (let i = 0; i < 9; i++) box(kx - 1.6 + i * 0.45 + rand() * 0.1, 0.07, kz + 1.5 + (rand() - 0.5) * 0.3, 0.12, 0.05, 3.6 + rand() * 0.8, flesh);
  // The desk, the chairs: pushed outward, the way the detention desks were.
  chunk(tri, [kx + 2.4, 0.55, kz + 0.2], [2.2, 0.08, 1.0], 1.1, 0.5, 0x6b4a32); chunk(tri, [kx + 2.3, 0.3, kz + 0.25], [2.06, 0.6, 0.86], 1.1, 0.5, 0x5a3f2c);
  chunk(tri, [kx + 1.7, 0.2, kz + 2.9], [0.5, 0.06, 0.46], 2.2, 1.3, 0x4a5d6e); chunk(tri, [kx - 1.2, 0.26, kz + 3.2], [0.5, 0.5, 0.05], 0.7, 1.2, 0x4a5d6e);
  // The cabinets have been gone through. Every drawer, every file. Something read all of them.
  for (let i = 0; i < 4; i++) {
    const x = 0.7 + i * 0.62, lean = (rand() - 0.5) * 0.24;
    chunk(tri, [x, 0.7, nz + 0.38], [0.56, 1.4, 0.62], 0, lean, 0x5c5a60);
    for (let k = 0; k < 4; k++) if (rand() < 0.7) box(x + lean * (0.3 + k * 0.3), 0.24 + k * 0.33, nz + 0.9 + rand() * 0.3, 0.46, 0.24, 0.5, 0x6b6468);
  }
  glow(6);
  for (let i = 0; i < 26; i++) { const x = -0.6 + rand() * 4.2, z = nz + 0.9 + rand() * 4.6; chunk(tri, [x, 0.05 + rand() * 0.03, z], [0.22, 0.01, 0.3], rand() * 6.28, 0, 0xcfc8b4); }
  glow(0);
  // What it has grown into the corner: up the wall, across where the ceiling was.
  for (let i = 0; i < 16; i++) {
    const a = rand() * 1.4, r = 0.5 + rand() * 2.4, y = 0.3 + rand() * (H + 0.6);
    chunk(tri, [wx + 0.4 + Math.cos(a) * r * (1 - y / (H + 2)), y, nz + 0.4 + Math.sin(a) * r * (1 - y / (H + 2))], [0.7 + rand() * 1.1, 0.5 + rand() * 0.9, 0.7 + rand() * 1.1], rand() * 6.28, (rand() - 0.5) * 0.9, [flesh, 0x2a0a10, wet, 0x1c0a0e][Math.floor(rand() * 4)]);
  }
  // Teeth, or the drawer handles of every desk he ever sat behind. Pale: a flash finds them.
  for (let i = 0; i < 11; i++) { const a = -0.2 + i * 0.17; chunk(tri, [wx + 0.6 + Math.cos(a) * 2.5, 0.22, nz + 0.6 + Math.sin(a) * 2.5], [0.14, 0.44 + rand() * 0.3, 0.14], a, (rand() - 0.5) * 0.5, pale); }
  // The stalk. It comes out of the corner, goes up, and ends in the strip light. The light is the end of it.
  const from = [wx + 1.2, 2.6, nz + 1.3], to = [0.7, H + 0.32, 0];
  for (let i = 0; i <= 8; i++) { const k = i / 8, y = from[1] + (to[1] - from[1]) * k + Math.sin(k * Math.PI) * 1.5; chunk(tri, [from[0] + (to[0] - from[0]) * k, y, from[2] + (to[2] - from[2]) * k], [0.34 - k * 0.14, 0.34 - k * 0.14, 0.5], 0.7, k * 1.2 - 0.4, i % 2 ? flesh : 0x2a0a10); }
  // The bin landed the right way up. It would.
  box(wx + 0.55, 0.2, 2.2, 0.5, 0.34, 0.6, 0x5c5a60); box(wx + 0.55, 0.38, 2.2, 0.54, 0.03, 0.64, 0x4a474e);
  // His nameplate, where it fell. Somebody has scratched a word off it.
  box(kx + 1.2, 0.08, kz + 2.2, 0.7, 0.1, 0.06, 0x2b2b30); glow(3); box(kx + 1.33, 0.08, kz + 2.235, 0.3, 0.05, 0.01, 0xd9c27a); glow(0);
  return true;
}

// Where a room's light switch is: beside its north door, or on the bare back wall.
export function switchAt(room, W, D) {
  const door = room.exits?.n;
  const x = door ? (door.offset - 0.5) * W + (door.offset > 0.6 ? -1.45 : 1.45) : W * 0.2;
  return [x, 1.75, -D / 2 + 0.1];
}

// A box at any angle, for rubble.
function chunk(tri, [cx, cy, cz], [w, h, d], yaw, roll, colour) {
  const cy_ = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  const v = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    let px = x * w / 2, py = y * h / 2, pz = z * d / 2;
    [px, py] = [px * cr - py * sr, px * sr + py * cr];
    [px, pz] = [px * cy_ + pz * sy, -px * sy + pz * cy_];
    v.push([cx + px, cy + py, cz + pz]);
  }
  const quads = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  for (const [a, b, c, d2] of quads) { tri(v[a], v[b], v[c], colour); tri(v[a], v[c], v[d2], colour); }
}

// ---------------------------------------------------------------- models
// Low-poly figures arrive from tools/glb2tape.py as an indexed mesh plus
// clips of posed vertex frames, with a small texture. They are un-indexed
// here so every facet shades flat, and animated by swapping whole frames.
const b64 = (s, Type) => new Type(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
const models = new Map();
function unpack(j, screen) {
  const index = b64(j.index, Uint16Array), uvs = b64(j.uv, Float32Array), n = index.length;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = uvs[index[i] * 2]; uv[i * 2 + 1] = uvs[index[i] * 2 + 1]; }
  const clips = {};
  let glow = null;
  for (const [name, clip] of Object.entries(j.clips)) {
    clips[name] = { fps: clip.fps, pingpong: clip.pingpong, frames: clip.frames.map((f) => {
      const q = b64(f, Int16Array), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = q[index[i] * 3 + k] * j.step;
      for (let t = 0; t < n; t += 3) {
        const a = t * 3, ux = pos[a + 3] - pos[a], uy = pos[a + 4] - pos[a + 1], uz = pos[a + 5] - pos[a + 2];
        const vx = pos[a + 6] - pos[a], vy = pos[a + 7] - pos[a + 1], vz = pos[a + 8] - pos[a + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        for (let k = 0; k < 3; k++) { nor[a + k * 3] = nx; nor[a + k * 3 + 1] = ny; nor[a + k * 3 + 2] = nz; }
      }
      if (!glow) {
        // A screen is whatever faces forward near the top of something that has one.
        glow = new Float32Array(n);
        if (screen) for (let t = 0; t < n; t += 3) {
          const a = t * 3, low = Math.min(pos[a + 1], pos[a + 4], pos[a + 7]);
          if (low > j.height * screen[0] && nor[a + 2] > screen[1]) glow[t] = glow[t + 1] = glow[t + 2] = 5;
        }
      }
      return { pos: new T.Float32BufferAttribute(pos, 3), nor: new T.Float32BufferAttribute(nor, 3) };
    }) };
  }
  return { clips, uv: new T.Float32BufferAttribute(uv, 2), glow: new T.Float32BufferAttribute(glow, 1), size: j.height };
}
// model(name, height, { screen: [from, facing] }) → a Group with userData.pose(clip, seconds).
export function model(name, height, opts = {}) {
  const group = new T.Group();
  group.userData.height = height;
  group.userData.pose = () => {};
  let data = models.get(name);
  if (!data) {
    data = fetch(asset('models/' + name + '.json')).then((r) => r.json()).then((j) => {
      const map = new T.TextureLoader().load(asset('models/' + name + '.webp'), () => repaint());
      map.magFilter = map.minFilter = NEAREST;
      map.generateMipmaps = false;
      map.colorSpace = T.SRGBColorSpace;
      map.flipY = false;
      return { ...unpack(j, opts.screen), map };
    }).catch(() => null);
    models.set(name, data);
  }
  data.then((d) => {
    if (!d) {
      // Not modelled yet: stand somebody else in, so the room is never empty.
      if (opts.fallback) { const sub = model(opts.fallback, height, { ...opts, fallback: null }); group.add(sub); group.userData.pose = (...a) => sub.userData.pose(...a); }
      return;
    }
    const geo = new T.BufferGeometry(), first = Object.values(d.clips)[0];
    geo.setAttribute('uv', d.uv);
    geo.setAttribute('glow', d.glow);
    geo.setAttribute('position', first.frames[0].pos);
    geo.setAttribute('normal', first.frames[0].nor);
    const mesh = new T.Mesh(geo, surface(new T.MeshLambertMaterial({ map: d.map }), false, !!opts.stark));
    mesh.frustumCulled = false;
    mesh.scale.setScalar(height / d.size);
    group.add(mesh);
    group.userData.pose = (clip, seconds) => {
      const c = d.clips[clip] ?? first, n = c.frames.length;
      let k = Math.floor(Math.max(0, seconds) * c.fps);
      if (c.pingpong && n > 1) { k %= 2 * n - 2; if (k >= n) k = 2 * n - 2 - k; } else k %= n;
      const f = c.frames[k];
      if (geo.attributes.position !== f.pos) { geo.setAttribute('position', f.pos); geo.setAttribute('normal', f.nor); }
    };
    repaint();
  });
  return group;
}

// ---------------------------------------------------------------- playback
const VERT = `#version 300 es
in vec2 p; out vec2 v; void main() { v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D uScene, uPrev, uSky;
uniform vec2 uRes, uOut, uPan;
uniform float uTime, uMind, uSkyOn, uAspect, uDanger, uBolt, uPale, uTruth, uTear, uSeed, uDay, uWave, uRain, uRew;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float bayer(vec2 p) { ivec2 i = ivec2(mod(p, 4.0));
  float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.); return (m[i.x + i.y * 4] + 0.5) / 16.0; }
vec3 toYIQ(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(0.596, -0.274, -0.322)), dot(c, vec3(0.211, -0.523, 0.312))); }
vec3 toRGB(vec3 c) { return vec3(c.x + 0.956 * c.y + 0.621 * c.z, c.x - 0.272 * c.y - 0.647 * c.z, c.x - 1.106 * c.y + 1.703 * c.z); }
vec3 ink(float l) { return l < 0.2 ? vec3(0.17, 0.06, 0.42) : l < 0.4 ? vec3(0.0, 0.62, 0.6) : l < 0.6 ? vec3(0.95, 0.09, 0.36) : l < 0.8 ? vec3(1.0, 0.5, 0.06) : vec3(1.0, 0.86, 0.12); }

// What is out there when there is no room in the way.
vec3 sky(vec2 uv) {
  vec2 q = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
  vec2 drift = uPan * 0.0035;
  // Before: grass, as far as the lens goes, and the haze of a warm evening at the top of the frame.
  if (uDay > 0.5) {
    float mow = step(0.5, fract((q.x + q.y * 1.7) * 3.0 + drift.x));
    vec3 lawn = mix(vec3(0.3, 0.5, 0.2), vec3(0.36, 0.56, 0.23), mow) * (0.92 + 0.16 * noise(q * 40.0));
    return mix(lawn, vec3(0.96, 0.82, 0.62), smoothstep(0.18, 0.62, q.y) * 0.75);
  }
  vec2 suv = uv * 0.84 + 0.08 + clamp(drift * 0.25, -0.07, 0.07);
  suv += 0.005 * vec2(sin(uv.y * 5.0 + uTime * 0.11), cos(uv.x * 4.0 + uTime * 0.09)) * (1.0 + uMind * 4.0);
  float f = fbm(q * 2.2 + vec2(uTime * 0.012, -uTime * 0.02) + drift);
  float g = fbm(q * 5.0 - vec2(uTime * 0.03, 0.0) + drift * 2.0 + f);
  // The painted plate breathes, and slides a little as the camera moves.
  vec3 plate = texture(uSky, suv).rgb;
  vec3 bare = mix(vec3(0.028, 0.012, 0.03), vec3(0.34, 0.035, 0.05), smoothstep(0.32, 0.86, f));
  vec3 c = mix(bare, plate * plate * 1.5 * (0.6 + 0.5 * f), uSkyOn);
  // Haze crossing in front of it.
  c += vec3(0.16, 0.012, 0.024) * smoothstep(0.55, 0.95, g) * 0.45;
  // Lightning turns the cloud over into the colours underneath.
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  // Banded like a poster sky, with the plate's own clouds deciding where the bands fall.
  c = mix(c, ink(fract(0.92 - lum * 2.4 + floor(f * 5.0) * 0.2)) * (0.45 + 0.6 * g), uBolt * 0.85);
  // Plain lightning lights the cloud from behind.
  c += vec3(0.5, 0.48, 0.72) * smoothstep(0.35, 0.9, f) * uPale * 0.55;
  // Something is standing in the weather, a long way off. Lightning puts
  // its outline on the cloud; the other light shows that it is there.
  vec2 b = q - vec2(0.27 * uAspect, -0.3) - drift * 0.04;
  float there = step(length(b * vec2(0.42, 1.0)), 0.25 + 0.025 * sin(atan(b.y, b.x) * 7.0));
  for (int i = 0; i < 7; i++) {
    float fi = float(i), up = q.y + 0.4, top = 0.42 + 0.46 * fract(fi * 0.37 + 0.2);
    float cx = b.x - (fi - 3.0) * 0.13 - (0.03 + up * 0.11) * sin(up * (4.0 + fi * 0.8) + fi * 1.9 + uTime * 0.35);
    there = max(there, step(abs(cx), 0.05 * clamp(1.0 - up / top, 0.0, 1.0)) * step(0.0, up));
  }
  c = mix(c, c * 0.3, there * uPale * 0.85);
  c = mix(c, vec3(0.012, 0.0, 0.022), there * uBolt * 0.96);
  // It rains household objects out there, a long way off and not very often.
  for (int i = 0; i < 9; i++) {
    float fi = float(i), sp = 0.035 + 0.03 * hash(vec2(fi, 2.0));
    vec2 at = vec2((hash(vec2(fi, 5.0)) - 0.5) * uAspect * 1.1 + 0.02 * sin(uTime * 0.3 + fi), 0.62 - fract(hash(vec2(fi, 9.0)) + uTime * sp) * 1.3);
    vec2 d = abs(q - at - drift * 0.05) - vec2(0.004 + 0.006 * hash(vec2(fi, 11.0)), 0.004 + 0.007 * hash(vec2(fi, 13.0)));
    float thing = step(max(d.x, d.y), 0.0) * step(fi, uRain * 9.0);
    c = mix(c, mix(vec3(0.02, 0.006, 0.014), vec3(1.0, 0.86, 0.12), uBolt), thing);
  }
  // The black sun, and the only clean light in the frame.
  vec2 s = q - vec2(-0.38 * uAspect, 0.13) - drift * 0.12;
  float r = length(s);
  float flare = 0.72 + 0.28 * sin(atan(s.y, s.x) * 7.0 + uTime * 0.25 + g * 5.0);
  c += vec3(1.0, 0.14, 0.09) * exp(-max(r - 0.062, 0.0) * 15.0) * flare * 0.9;
  c += vec3(1.0, 0.75, 0.6) * exp(-max(r - 0.062, 0.0) * 90.0) * 0.5;
  c *= smoothstep(0.058, 0.064, r);
  // In a flash it is a ringed sun, as it is underneath.
  float rings = floor(r * 38.0 - uTime * 4.0);
  vec3 ringed = ink(fract(rings * 0.2 + 0.5)) * step(r, 0.2);
  c = mix(c, ringed, uBolt * step(r, 0.2) * 0.95);
  // Under the horizon it is only depth.
  c = mix(c, vec3(0.07, 0.004, 0.014), smoothstep(0.0, -0.52, q.y) * 0.62 * (1.0 - uBolt * 0.5));
  return c;
}
vec3 picture(vec2 uv) {
  vec4 s = texture(uScene, uv);
  return s.rgb + sky(uv) * (1.0 - s.a);
}
void main() {
  vec2 uv = v;
  float line = floor(uv.y * uRes.y);
  float tick = floor(uTime * 15.0);
  // Held back on purpose: the picture should worry you, not stop you reading the room.
  float bad = uDanger * 0.6;
  // Before anything has happened the camera is only a cheap camera.
  float worn = 1.0 - uDay * 0.72;
  // The shockwave: a ring going out from the middle of the frame, bending the picture as it passes.
  vec2 fromc = (uv - 0.5) * vec2(uAspect, 1.0);
  float ring = uWave > 0.0 ? smoothstep(0.11, 0.0, abs(length(fromc) - uWave * 1.25)) * (1.0 - uWave * 0.6) : 0.0;
  uv += normalize(fromc + 0.0001) * ring * 0.045 / vec2(uAspect, 1.0);
  // Rewinding: the frame is pulled along itself in bars.
  uv.x += uRew * (0.03 * sin(uv.y * 90.0 + uTime * 70.0) + 0.05 * step(0.82, fract(uv.y * 6.0 - uTime * 3.0)));
  // The tape does not run straight, and runs worse near anything that means harm.
  uv.x += (hash(vec2(line, tick)) - 0.5) * 0.0016 * (1.0 + bad * 5.0) * worn;
  uv.x += sin(uv.y * 5.0 + uTime * 0.9) * 0.0009 * (1.0 + uMind * 7.0 + bad * 3.0);
  uv.y += sin(uv.x * 4.0 + uTime * 0.6) * 0.004 * uMind;
  // A tracking error climbs the frame every so often; in danger, more of them and faster.
  float pace = 0.07 + bad * 0.3;
  float band = fract(uTime * pace + 0.3);
  float tr = smoothstep(0.035 + bad * 0.03, 0.0, abs(uv.y - band)) * step(0.72 - bad * 0.7, hash(vec2(floor(uTime * pace + 0.3), 3.0)) + uMind * 0.4);
  float band2 = fract(uTime * pace * 1.7 + 0.71);
  tr += smoothstep(0.02, 0.0, abs(uv.y - band2)) * step(0.55, bad);
  tr *= worn; uv.x += tr * (0.014 + 0.02 * hash(vec2(line, tick)));
  // And the heads switch along the bottom edge.
  float foot = smoothstep(0.03 + bad * 0.03, 0.0, uv.y) * (1.0 - uDay * 0.5);
  uv.x += foot * (0.03 + 0.04 * hash(vec2(line, tick + 9.0)));
  // A tear: whole bands of the picture pulled sideways, some of them gone to snow.
  float blk = floor(uv.y * 13.0 + hash(vec2(uSeed, 1.0)) * 5.0);
  float pull = (hash(vec2(blk, uSeed)) - 0.5) * step(0.45, hash(vec2(blk, uSeed + 3.0)));
  uv.x += pull * 0.34 * uTear;
  float snowband = step(0.8, hash(vec2(blk, uSeed + 5.0))) * uTear;

  vec2 px = 1.0 / uRes;
  // Sharp luma, smeared and late chroma.
  vec3 here = toYIQ(picture(uv));
  vec2 chroma = vec2(0.0);
  float wsum = 0.0, smear = (1.4 + bad * 2.2 + uTear * 4.0) * (0.55 + 0.45 * worn) + uRew * 5.0;
  for (int i = -1; i <= 5; i++) {
    float w = 1.0 - abs(float(i) - 2.0) / 4.5;
    chroma += toYIQ(picture(uv - vec2(float(i) * px.x * smear, 0.0))).yz * w;
    wsum += w;
  }
  chroma /= wsum;
  // When the mind goes, the colours stop agreeing about where things are.
  vec2 pullc = (uv - 0.5) * uMind * 0.02;
  float yr = toYIQ(picture(uv + pullc)).x, yb = toYIQ(picture(uv - pullc)).x;
  vec3 c = toRGB(vec3(here.x, chroma * (1.12 + bad * 0.3)));
  c.r = mix(c.r, c.r + (yr - here.x) * 1.4, step(0.001, uMind));
  c.b = mix(c.b, c.b + (yb - here.x) * 1.4, step(0.001, uMind));

  // Whatever was on the tape before has not quite gone.
  vec3 prev = texture(uPrev, v).rgb;
  c = max(c, prev * (0.28 * worn + uMind * 0.52 + ring * 0.6) - 0.03);

  // Tape grain, dropouts, and the noise in the tracking band.
  vec2 cell = floor(uv * uRes);
  float n = hash(cell + tick * 7.13);
  c += (n - 0.5) * (0.075 * (0.5 + 0.5 * worn) + bad * 0.09 + uRew * 0.25);
  c += vec3(1.0, 0.5, 0.8) * ring * 0.55;
  float drop = step(0.9985 - bad * 0.03, hash(vec2(line, tick))) * step(hash(vec2(floor(uv.x * 70.0), line * 1.7 + tick)), 0.1 + bad * 0.25);
  c += drop * 0.55;
  c = mix(c, vec3(n * 0.75), clamp(tr * 0.75 + foot * 0.85 + snowband, 0.0, 1.0));

  // Fifteen-bit colour, ordered dither.
  c = floor(c * 30.0 + bayer(cell)) / 30.0;

  // Black is never quite black on tape; the edges fall away.
  c = max(c, 0.0);
  c = mix(c * vec3(0.97, 0.95, 1.0) + vec3(0.022, 0.012, 0.03), c * vec3(1.03, 1.0, 0.94) + vec3(0.02, 0.016, 0.012), uDay);
  c *= 0.88 + 0.12 * sin(v.y * uRes.y * 3.14159);
  vec2 e = v - 0.5;
  c *= 1.0 - dot(e, e) * (0.72 - 0.34 * uDay);
  o = vec4(c, 1.0);
}`;

class Playback {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false }));
    if (!gl) throw new Error('The tape needs WebGL 2.');
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = (this.prog = gl.createProgram());
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit, filter) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return t;
    };
    this.scene = tex(0, gl.NEAREST);
    this.prev = tex(1, gl.LINEAR);
    const names = ['uScene', 'uPrev', 'uSky', 'uRes', 'uOut', 'uPan', 'uTime', 'uMind', 'uSkyOn', 'uAspect', 'uDanger', 'uBolt', 'uPale', 'uTruth', 'uTear', 'uSeed', 'uDay', 'uWave', 'uRain', 'uRew'];
    this.loc = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.uniform1i(this.loc.uScene, 0);
    gl.uniform1i(this.loc.uPrev, 1);
    gl.uniform1i(this.loc.uSky, 2);
    Object.assign(this, { res: [320, 240], pan: [0, 0], mind: 0, skyOn: 0, danger: 0, bolt: 0, truth: 0, tear: 0, seed: 0, day: 0, wave: 0, rain: 0, rew: 0 });
    const plate = (unit, file, filter, done) => {
      const t = tex(unit, filter), img = new Image();
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        done?.();
      };
      img.src = asset(file);
    };
    plate(2, 'void.webp', gl.LINEAR, () => (this.skyOn = 1));
  }
  // Take the frame the room renderer has just drawn. Must be called in the
  // same task as the render, before the browser clears its buffer.
  capture(source) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.scene);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.res = [source.width, source.height];
  }
  size(w, h) {
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }
  draw(seconds) {
    const gl = this.gl, l = this.loc, { width, height } = this.canvas;
    gl.uniform2f(l.uRes, ...this.res);
    gl.uniform2f(l.uOut, width, height);
    gl.uniform2f(l.uPan, ...this.pan);
    gl.uniform1f(l.uTime, seconds);
    gl.uniform1f(l.uMind, this.mind);
    gl.uniform1f(l.uSkyOn, this.skyOn);
    gl.uniform1f(l.uAspect, width / height);
    gl.uniform1f(l.uDanger, this.danger);
    gl.uniform1f(l.uBolt, this.bolt);
    gl.uniform1f(l.uPale, this.pale ?? 0);
    gl.uniform1f(l.uTruth, this.truth);
    gl.uniform1f(l.uTear, this.tear);
    gl.uniform1f(l.uSeed, this.seed);
    gl.uniform1f(l.uDay, this.day);
    gl.uniform1f(l.uWave, this.wave);
    gl.uniform1f(l.uRain, this.rain);
    gl.uniform1f(l.uRew, this.rew);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Keep this frame to ghost under the next one.
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.prev);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, width, height, 0);
  }
}

// ---------------------------------------------------------------- tears
// When something lands a hit, the tape takes it: the whole picture, readout
// and all, jumps sideways under bands of snow and a slice of colour bars. A
// wound to the party is video loss: the frame rolls and goes blue.
const bars = ['#f6eed8', '#ffd91f', '#00b3a8', '#7ed321', '#f2175c', '#e0321c', '#2a2fb0'];
class Tears {
  constructor() {
    const c = (this.canvas = document.createElement('canvas'));
    c.id = 'tape-hit';
    c.width = 320;
    c.height = 200;
    document.body.append(c);
    this.x = c.getContext('2d');
    const snow = (this.snow = document.createElement('canvas'));
    snow.width = snow.height = 256;
    const sx = snow.getContext('2d'), img = sx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) { const g = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = g; img.data[i + 3] = 255; }
    sx.putImageData(img, 0, 0);
    this.shown = -1;
  }
  // frame k of a tear of this kind, or nothing once it is over
  draw(kind, k, seed) {
    const x = this.x, W = 320, H = 200, r = (n) => hash(seed * 13.7 + k * 3.1 + n);
    x.clearRect(0, 0, W, H);
    const targets = document.querySelectorAll('#battle, #game');
    const frames = kind === 'loss' ? 7 : 5;
    if (k < 0 || k >= frames) { for (const t of targets) t.style.transform = t.style.filter = ''; this.canvas.hidden = true; return false; }
    this.canvas.hidden = false;
    const force = 1 - k / frames;
    if (kind === 'loss') {
      // The picture rolls, then the deck gives up and shows blue.
      const roll = k < 3 ? (k + 1) * 0.22 : 0;
      for (const t of targets) { t.style.transform = roll ? 'translateY(' + (roll * 100).toFixed(1) + 'vh)' : ''; t.style.filter = k < 5 ? 'saturate(' + (2.5 - k * 0.3) + ') hue-rotate(' + (-25 * force).toFixed(0) + 'deg)' : ''; }
      if (roll) { x.fillStyle = '#050305'; x.fillRect(0, 0, W, roll * H); x.drawImage(this.snow, r(1) * 60, r(2) * 60, 160, 12, 0, roll * H - 5, W, 6); }
      if (k === 3 || k === 4) {
        x.fillStyle = '#1420c8'; x.fillRect(0, 0, W, H);
        x.fillStyle = '#f3efe6'; x.font = 'bold 15px ui-monospace, Menlo, monospace'; x.textAlign = 'center';
        x.fillText('VIDEO LOSS', W / 2, H / 2 + 2);
        x.font = 'bold 8px ui-monospace, Menlo, monospace'; x.fillText('AV CART 3  ·  CHECK CABLES', W / 2, H / 2 + 18);
      }
    } else {
      const dx = (r(0) - 0.5) * 70 * force, skew = (r(4) - 0.5) * 7 * force;
      for (const t of targets) { t.style.transform = 'translateX(' + dx.toFixed(1) + 'px) skewX(' + skew.toFixed(2) + 'deg)'; t.style.filter = k < 2 ? 'contrast(1.5) saturate(1.8)' : ''; }
      // One slice of colour bars, the way the AV cart shows them.
      if (k === 1) { const y = 20 + r(5) * 110, h = 26 + r(6) * 30; bars.forEach((b, i) => { x.fillStyle = b; x.fillRect((i * W) / 7, y, W / 7 + 1, h); }); x.fillStyle = '#050305'; x.fillRect(0, y + h * 0.72, W, h * 0.08); }
    }
    // Bands of snow across whatever is left.
    const n = Math.round((kind === 'loss' ? 5 : 9) * force);
    for (let i = 0; i < n; i++) {
      const y = r(10 + i) * H, h = 2 + r(30 + i) * (kind === 'loss' ? 9 : 16) * force;
      x.globalAlpha = 0.75 + r(50 + i) * 0.25;
      x.drawImage(this.snow, r(70 + i) * 90, r(90 + i) * 200, 160, Math.max(1, h / 2), 0, y, W, h);
    }
    x.globalAlpha = 1;
    return true;
  }
}

// ---------------------------------------------------------------- the deck
// One object the stage talks to: sizes the two canvases, moves the lights,
// and keeps the tape rolling when nothing else is happening.
export const lit = (room) => !!state.lights[room];
let play, tears, stageRef, heard = -9, placed = -1, wasSunny = false, restamp = () => {};
// The ordinary evening's clock: it starts at 7:52 and stops when the egg lights.
let early = 19 * 3600 + 52 * 60;
export const clock = (t = state.held) => { const h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60, sec = t % 60, two = (n) => String(n).padStart(2, '0'); return (((h + 11) % 12) + 1) + ':' + two(m) + ':' + two(sec) + (h < 12 ? ' AM' : ' PM'); };
export function mount(stage) {
  stageRef = stage;
  repaint = () => stage.invalidate();
  play = new Playback(document.querySelector('#tape'));
  tears = new Tears();
  let last = 0;
  const roll = (ms) => {
    requestAnimationFrame(roll);
    if (state.frozen || state.manual !== null || ms - last < 1000 / 30) return;
    last = ms;
    playback(now());
  };
  requestAnimationFrame(roll);
  // The room itself is re-shot at camcorder speed.
  setInterval(() => { if (!state.frozen && state.manual === null && stage.game && !document.hidden) stage.invalidate(); }, 1000 / 15);
  globalThis.__tape = { state, u, play, stage, strike: lightning, glimpse: look, tear, film, begin, turn, settle, wave, pose, sun, model };
  keys();
  readout();
}
function playback(t) {
  play.mind = state.mind;
  play.danger = state.danger;
  play.bolt = u.tBolt.value;
  play.pale = u.tPale.value;
  play.truth = u.tTruth.value;
  play.day = u.tDay.value;
  const w = (t - state.waveAt) / 1.1;
  play.wave = w > 0 && w < 1 ? w : 0;
  play.rain = state.rain;
  play.rew = t - state.rewAt < 1.1 && t >= state.rewAt ? 1 : 0;
  const k = Math.floor((t - state.tearAt) / FRAME);
  const tearing = tears.draw(state.tearKind, k, Math.floor(state.tearAt * 15));
  play.tear = tearing ? Math.max(0, 1 - k / 5) : 0;
  play.seed = Math.floor(t * 15);
  play.draw(t);
  fight(t);
}
export const lightning = () => { state.boltAt = now(); };
// The evening before, and the moment it stops being one.
const html = globalThis.document?.documentElement;
export function begin(room) { state.dayRoom = room; state.turnAt = 1e9; state.egg = 0; html?.classList.add('day'); }
export function turn() { state.turnAt = now(); state.held = early; return turning.length * FRAME; }
export function settle() { state.dayRoom = null; state.turnAt = 1e9; state.twin = null; html?.classList.remove('day'); }
export const wave = () => { state.waveAt = now(); };
export const rewind = () => { state.rewAt = now(); };
export const egg = (level) => { state.egg = level; };
// How somebody is holding themselves, for a while or until told otherwise.
export function pose(id, clip, seconds) { if (clip) state.poses[id] = { clip, until: seconds ? now() + seconds : null }; else delete state.poses[id]; repaint(); }
export function twin(room, model, make, world) {
  model.userData.tapeRoom = room.id;
  if (state.dayRoom !== room.id && !(stageRef?.game?.current === room.id && state.night?.sunny?.(room.id))) return;
  state.build.day = true;
  let d;
  try { d = make(); } finally { state.build.day = false; }
  d.position.copy(model.position);
  world.add(d);
  state.twin = { night: model, day: d };
}
export const reveal = (why = 'asked') => { state.revealAt = now(); state.onReveal?.(why); };
export const look = () => { state.glimpseAt = now(); };
export function tear(kind = 'hit') { state.tearKind = kind; state.tearAt = now(); sound.sfx(kind === 'loss' ? 'hurt' : 'hit'); }
// Step the whole picture to a given second, for filming.
export function film(seconds) {
  state.manual = seconds;
  stageRef.paint(seconds * 1000);
  playback(seconds);
}
export function size(renderer) {
  const h = state.lines, w = Math.round((h * innerWidth) / innerHeight / 2) * 2;
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  u.tGrid.value.set([w / 2.4, h / 2.4]);
  u.tRes.value.set([w, h]);
  const k = Math.max(2, Math.min(4, Math.round((innerHeight * Math.min(devicePixelRatio, 2)) / h)));
  play?.size(w * k, h * k);
}

// The camcorder's own display: sharp, because it is drawn by the camera and
// not by whatever the camera is pointed at.
function readout() {
  const osd = document.querySelector('#osd');
  if (!osd) return;
  osd.innerHTML = '<span class="rec"><b></b>REC</span><span class="track" hidden>TRACKING</span><span class="stamp"></span><span class="mode"></span>';
  // A test bench, for trying the effects on purpose. Not part of the game.
  const bench = document.createElement('div');
  bench.id = 'bench';
  bench.hidden = !state.bench;
  bench.innerHTML = '<button data-bench="bolt">Lightning</button><button data-bench="reveal">Reveal</button><button data-bench="look">Flicker</button>' +
    '<button data-bench="less">Mind −</button><b data-mind></b><button data-bench="more">Mind +</button><button data-bench="fight">Fight</button>';
  document.body.append(bench);
  const stamp = osd.querySelector('.stamp'), mode = osd.querySelector('.mode'), track = osd.querySelector('.track'), mind = bench.querySelector('[data-mind]');
  bench.addEventListener('click', (e) => {
    const op = e.target.closest('[data-bench]')?.dataset.bench;
    if (op === 'bolt') lightning();
    if (op === 'look') look();
    if (op === 'reveal') reveal('bench');
    if (op === 'less') state.mind = Math.max(0, Math.round((state.mind - 0.2) * 10) / 10);
    if (op === 'more') state.mind = Math.min(1, Math.round((state.mind + 0.2) * 10) / 10);
    if (op === 'fight') bout();
  });
  // Prom night. The clock runs, but it does not always run forwards.
  let late = 21 * 3600 + 47 * 60;
  const two = (n) => String(n).padStart(2, '0');
  const tick = () => {
    // Before, the clock is a clock.
    if (state.dayRoom && now() < state.turnAt) early += 1;
    else late += Math.random() < 0.035 + state.mind * 0.3 ? -Math.ceil(Math.random() * 40) : 1;
    // In a glance of the ordinary evening the clock reads the second it all stopped at, and does not move.
    const glance = !state.dayRoom && !!day(now());
    const t = glance ? state.held : state.dayRoom && now() < state.turnAt ? early : late;
    const h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60, s = t % 60;
    stamp.textContent = 'MAY. 22 2004  ' + two(((h + 11) % 12) + 1) + ':' + two(m) + ':' + two(s) + (h < 12 ? ' AM' : ' PM');
    const g = stageRef.game;
    mode.textContent = !g ? '' : state.dayRoom || glance ? 'AUTO  ·  SP' : (state.lamp ? 'LAMP ON' : 'LAMP OFF') + '  ·  ' + (state.lights[g.current] ? 'POWER ON' : 'NO POWER');
  };
  tick();
  setInterval(tick, 1000);
  restamp = () => { const was = late; tick(); late = was; };
  setInterval(() => {
    track.hidden = state.danger < 0.4;
    track.textContent = 'TRACKING ' + '▮'.repeat(1 + Math.round(state.danger * 5)) + '▯'.repeat(5 - Math.round(state.danger * 5));
    if (mind) mind.textContent = 'MIND ' + (1 - state.mind).toFixed(1);
  }, 200);
}

// Called just before the room is drawn.
export function light(stage, seconds) {
  const t = state.manual ?? seconds;
  u.tTime.value = t;
  const g = stage.game;
  if (!g) return;
  // One room on the third night is the ordinary evening for as long as its light is on.
  state.sunHold = !state.dayRoom && !!state.twin && !!state.night?.sunHeld?.(g.current);
  const sunny = day(t);
  u.tDay.value = sunny;
  if (state.twin) { state.twin.day.visible = !!sunny; state.twin.night.visible = !sunny; }
  // In a glance of the ordinary evening there is only the room you are in, and a lawn.
  if (state.twin && !state.dayRoom) for (const c of stage.world.children) if (c.userData.tapeRoom && c !== state.twin.night) c.visible = !sunny;
  if (!!sunny !== wasSunny) { wasSunny = !!sunny; if (!state.dayRoom) { html?.classList.toggle('sunny', wasSunny); restamp(); if (state.manual === null) sound.sun?.(wasSunny); } }
  u.tMelt.value = state.dayRoom ? Math.max(0, Math.min(1, (t - state.turnAt) / 3.2)) : sunny ? 0 : 1;
  walk(stage, g, t);
  const walker = stage.party?.[Math.min(1, (stage.party?.length ?? 1) - 1)];
  const lead = state.spots?.[0] && !state.dayRoom ? { position: { x: state.spots[0].x, z: state.spots[0].z } } : walker;
  // The lamp is held out in front and a little high, so it lights faces and not the top of a head.
  if (lead) u.tLamp.value.set(lead.position.x + 0.75, 2.0, lead.position.z + 0.75);
  // The carried light gutters a little; a strip light gutters a lot.
  u.tLampOn.value = state.lamp && !sunny ? 0.93 + 0.07 * Math.sin(t * 9.1) * Math.sin(t * 2.7) : 0;
  const [ex, ez] = state.eggAt ?? [0, 0];
  u.tEgg.value.set([ex, 1.55, ez, state.eggAt ? state.egg : 0]);
  const bulbs = u.tBulbs.value.fill(0);
  let n = 0;
  for (const id of Object.keys(g.school)) {
    if (n === 4 || !g.known(id) || !state.lights[id]) continue;
    const [x, z, w, d] = g.school[id].rect;
    // A strip light shimmers, and now and then dips. It does not blink out: seen from far off that read as a fault in the picture.
    const buzz = (0.97 + 0.03 * Math.sin(t * 23 + x)) * (Math.sin(t * 0.37 + x * 1.7) > 0.994 ? 0.72 : 1);
    bulbs.set([(x + w / 2) * 8 + 0.7, 2.75, (z + d / 2) * 8, 1.05 * buzz], n++ * 4);
  }
  const here = !!state.lights[g.current];
  u.tPower.value = sunny ? 1 : here ? 0.97 + 0.03 * Math.sin(t * 23) : 0;
  u.tDark.value += ((here || sunny ? 0 : 1) - u.tDark.value) * 0.35;
  if (sunny) u.tDark.value = 0;
  const dark = u.tDark.value > 0.6;

  // Where the current room is, and where its windows are, for the lightning.
  const [rx, rz, rw, rd] = g.school[g.current].rect;
  u.tRoom.value.set([(rx + rw / 2) * 8, (rz + rd / 2) * 8, rw * 8, rd * 8]);
  const panes = windows(g.school[g.current], rd * 8);
  u.tWin.value.set([panes[0] ?? 99, panes[1] ?? 99]);
  const wasBolt = u.tBolt.value, wasPale = u.tPale.value;
  u.tBolt.value = sunny ? 0 : bolt(t);
  u.tPale.value = u.tBolt.value || sunny ? 0 : pale(t);
  if (state.manual === null) {
    if (u.tBolt.value > 0.9 && wasBolt < 0.5 && t - heard > 1.5) { heard = t; sound.sfx('reveal'); }
    else if (u.tPale.value > 0.9 && wasPale === 0 && t - heard > 1.5) { heard = t; sound.sfx('thunder'); }
    if (Math.floor(t * 2) !== placed) { placed = Math.floor(t * 2); sound.place({ day: (!!state.dayRoom && t < state.turnAt) || (!state.dayRoom && !!sunny), lit: here || !!sunny, danger: state.danger }); }
  }
  const truth = u.tBolt.value > 0.5;
  const showing = (u.tFlash.value = flash(t));
  const hue = [[1.0, 0.25, 0.55], [1.0, 0.8, 0.15], [0.1, 0.95, 0.85]][Math.floor(hash(Math.floor(t / 2.6) + 9) * 3)];
  u.tSmall.value.set(...(showing || truth ? hue : [0.55, 0.78, 1.0]));

  // Everybody who is a model: who walks, who waits, who is only sometimes there.
  let risk = 0;
  for (const f of state.figures) {
    const m = f.model;
    const face = () => { if (lead) m.rotation.y = Math.atan2(lead.position.x - m.position.x, lead.position.z - m.position.z); };
    const held = state.poses[f.id], posed = held && (held.until === null || t < held.until) ? held.clip : null;
    if (f.follow) {
      const b = state.spots?.[f.index] ? { position: state.spots[f.index] } : f.follow, dx = b.position.x - m.position.x, dz = b.position.z - m.position.z;
      if (Math.hypot(dx, dz) > 0.004) { f.turn = Math.atan2(dx, dz); f.walked = t; }
      m.position.set(b.position.x, 0, b.position.z);
      const walking = t - (f.walked ?? -9) < 0.2;
      const want = walking ? f.turn : f.rest ?? Math.PI / 4;
      if (!walking && f.turn !== undefined) f.rest = f.turn;
      m.rotation.y += Math.atan2(Math.sin(want - m.rotation.y), Math.cos(want - m.rotation.y)) * 0.5;
      m.userData.pose(walking ? 'walk' : posed ?? 'idle', t + (f.offset ?? 0));
    } else {
      m.userData.pose(posed ?? f.clip ?? 'idle', t + (f.offset ?? 0));
      // Fear is a pose and a tremor.
      if (f.home) { const shake = posed === 'cower' ? 0.012 : 0, o = f.offset ?? 0; m.position.set(f.home.x + Math.sin(t * 47 + o) * shake, f.home.y, f.home.z + Math.cos(t * 39 + o) * shake); }
    }
    // Some things in here are not a fixed size.
    if (f.grow) { f.size = (f.size ?? 1) + ((1 + (state.growth ?? 0) * f.grow) * (1 + 0.02 * Math.sin(t * 1.7)) - (f.size ?? 1)) * 0.2; m.scale.setScalar(f.size); }
    // Whatever is waiting in this room keeps its front to whoever holds the light.
    if (f.role === 'foe') { face(); if (f.here) risk = Math.max(risk, 0.8); }
    if (f.role === 'watcher') {
      m.visible = dark;
      face();
      if (dark) risk = Math.max(risk, 0.45);
      // Its screen lights the corner it stands in.
      if (dark && n < 4) bulbs.set([m.position.x + Math.sin(m.rotation.y) * 0.5, 2.25, m.position.z + Math.cos(m.rotation.y) * 0.5, (showing ? 0.34 : 0.2) + 0.05 * Math.sin(t * 23)], n++ * 4);
    }
    // Somebody standing behind you who is not there.
    if (f.role === 'phantom') {
      m.visible = truth && state.mind >= 0.4 && hash(Math.floor(t / 1.6) + 77) < 0.6;
      if (lead) { m.position.set(lead.position.x + 0.9, 0, lead.position.z + 1.1); m.rotation.y = Math.atan2(-0.9, -1.1); }
    }
    if (f.role === 'cast' && f.looks && !posed && !f.seated) face();
  }
  // What belongs to one evening is not in the other.
  if (state.twin && !state.dayRoom) for (const f of state.figures) {
    if (f.sun === 'day') f.model.visible = !!sunny;
    else if (f.sun === 'night') f.model.visible = !sunny && !(f.meal && (state.growth ?? 0) > 0.12);
    else if (f.sun === 'both') f.model.visible = true;
    else if (sunny && ['foe', 'watcher', 'phantom'].includes(f.role)) f.model.visible = false;
    else if (!sunny && f.role === 'foe') f.model.visible = true;
  }
  // The tape runs worse near anything that means harm.
  state.danger += (Math.max(risk, state.dangerBase) - state.danger) * 0.12;
  // The ordinary evening is a clean picture. That is the worst thing about it.
  if (sunny && !state.dayRoom) state.danger = 0;
  if (play && stage.pose) play.pan = [stage.pose.target.x - stage.pose.target.z, stage.pose.target.x + stage.pose.target.z];
}
// Called straight after the room is drawn.
export const capture = (canvas) => play?.capture(canvas);

// ---------------------------------------------------------------- who and what is in the rooms
export const face = () => 'isometric/tape/cast/talia';
export const foe = () => 'isometric/tape/foes/stuffhead-tv';
const centre = (room) => { const [x, z, w, d] = room.rect; return new T.Vector3((x + w / 2) * 8, 0, (z + d / 2) * 8); };
export function dress(stage, g, pending) {
  state.figures = [];
  // A twin built for this drawing of the school is kept; one left over from the last is not.
  if (!state.dayRoom && !state.twin?.night?.parent) state.twin = null;
  html?.classList.toggle('day', !!state.dayRoom);
  const add = (m, at, extra) => { m.position.copy(at); stage.world.add(m); state.figures.push({ model: m, home: at.clone(), ...extra }); return m; };
  const night = state.night, live = !pending && g.run.status === 'playing' && !g.fighting;
  for (const id of Object.keys(g.school)) {
    const room = g.school[id];
    if (!g.known(id) || !(g.w.cleared.includes(id) || id === g.current)) continue;
    const W = room.rect[2] * 8, D = room.rect[3] * 8, c = centre(room);
    if (live) {
      const pin = c.clone().add(new T.Vector3(...switchAt(room, W, D)));
      stage.mark(pin, 'light-pin' + (state.lights[id] ? ' live' : ''), id, 'Light switch · ' + (night?.roomName(id, room.name) ?? room.name), '<i></i>');
    }
    if (id !== g.current) continue;
    // The people the night has put in this room, and the things worth a look.
    for (const f of night?.figures(id) ?? []) {
      const at = c.clone().add(new T.Vector3((f.at[0] * W) / 2, 0, (f.at[1] * D) / 2)), tall = f.height ?? 2.04;
      at.y = f.lift ?? 0;
      const m = add(model(f.model, tall, { fallback: f.fallback ?? 'talia', screen: f.screen }), at, { id: f.id, role: f.role ?? 'cast', clip: f.clip ?? 'idle', looks: f.looks, seated: f.seated, sun: f.sun, grow: f.grow, meal: f.meal, offset: f.at[0] * 7 });
      m.rotation.y = f.turn ?? Math.PI / 4;
      if (f.egg) state.eggAt = [at.x + f.egg[0], at.z + f.egg[1]];
      if (live && f.pin && !state.dayRoom) { const pin = at.clone(); pin.y = tall + 0.3; stage.mark(pin, f.pin, f.id, f.label, f.html ?? '…'); }
    }
    // With the mind going, the door that somebody outlined on the wall is simply a door.
    if (live && night?.fakeDoor && state.mind >= 0.38 && !state.dayRoom) {
      const [fx, fy, fz] = fakeDoorAt(room, W, D);
      stage.mark(c.clone().add(new T.Vector3(fx + 0.1, fy, fz)), 'beat-pin fake-door', 'fake-door', 'A door', '<i></i>');
    }
    if (live && !state.dayRoom) for (const b of night?.beats(id) ?? []) {
      stage.mark(c.clone().add(new T.Vector3((b.at[0] * W) / 2, b.at[2] ?? 1.1, (b.at[1] * D) / 2)), 'beat-pin' + (b.dark ? ' dark-only' : ''), b.id, b.label, '<i></i>');
    }
    // Something stands in the far corner of some rooms whenever nobody can see the corner.
    if (!night || night.watcher(id)) {
      const corner = c.clone().add(new T.Vector3(W / 2 - 1.5, 0, -D / 2 + 1.6));
      add(model('stuffhead-tv', 2.75, { screen: [0.8, 0.5] }), corner, { role: 'watcher', clip: 'still' });
      add(model('stuffhead-tv', 2.75, { screen: [0.8, 0.5] }), corner, { role: 'phantom', clip: 'still' }).visible = false;
    }
  }
  // Whatever is waiting in a room is a model too, standing where the game put it.
  for (const a of stage.actors) {
    if (a.body.name !== 'enemy') continue;
    a.body.visible = a.disc.visible = false;
    const spec = night?.foeModel(a.body.userData.room) ?? { model: 'stuffhead-tv', height: 2.75, screen: [0.8, 0.5] };
    if (spec.hide) continue;
    add(model(spec.model, spec.height ?? 2.6, { fallback: 'stuffhead-tv', screen: spec.screen }), a.body.position, { id: 'foe', role: 'foe', clip: 'idle', here: a.body.userData.room === g.current, grow: spec.grow });
  }
  // The party are models that follow the game's own walkers, which stay hidden.
  const names = night?.party?.() ?? ['talia'];
  (stage.party ?? []).forEach((b, i) => {
    b.visible = false;
    // During the ordinary evening everybody is at a desk, and the desks are figures of their own.
    if (state.dayRoom === g.current || night?.hideParty?.()) return;
    add(model(names[i] ?? names[0], 2.04, { fallback: 'talia' }), b.position, { id: names[i], follow: b, index: i, offset: i * 0.37 }).rotation.y = Math.PI / 4;
  });
}

// ---------------------------------------------------------------- walking with the keyboard
// WASD or the arrows move whoever is in front, on the screen's own axes; the
// other two fall in behind. Walk into a door to go through it. E, Enter or
// Space uses whatever is nearest.
const moves = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const idle = () => !html.classList.contains('talking') && !html.classList.contains('dicing') && (document.querySelector('#battle')?.hidden ?? true) && !document.querySelector('dialog[open]') && !state.dayRoom;
function keys() {
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName ?? '')) return;
    if (moves[e.code]) { if (idle()) { state.keys[e.code] = true; e.preventDefault(); repaint(); } return; }
    if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && idle() && state.near && !stageRef.busy && !e.repeat) { e.preventDefault(); state.near.click(); }
  });
  addEventListener('keyup', (e) => { delete state.keys[e.code]; });
  addEventListener('blur', () => { state.keys = {}; });
}
let walkedAt = 0, stepAt = 0;
function walk(stage, g, t) {
  const party = stage.party ?? [];
  const dt = Math.min(0.2, Math.max(0, t - walkedAt));
  walkedAt = t;
  // Whenever the game itself moves them (a walk through a door, or putting them straight into a room), they are where it says.
  const put = party.map((b) => b.position.x.toFixed(2) + ',' + b.position.z.toFixed(2)).join(' ');
  if (stage.walk || put !== state.put || !state.spots || state.spotsRoom !== g.current || state.spots.length !== party.length) {
    state.spots = party.map((b) => ({ x: b.position.x, z: b.position.z }));
    state.spotsRoom = g.current;
  }
  state.put = put;
  if (!state.spots.length || !globalThis.document) return;
  // For tests: how far each door's mark is from the nearest place the lead can stand.
  if (globalThis.__gaps) { const [rx, rz, rw, rd] = g.school[g.current].rect; globalThis.__gaps = stage.marks.filter((m) => m.el.classList.contains('map-door')).map((m) => [m.el.dataset.value, +Math.hypot(m.p.x - Math.max(rx * 8 + 0.5, Math.min((rx + rw) * 8 - 0.5, m.p.x)), m.p.z - Math.max(rz * 8 + 0.5, Math.min((rz + rd) * 8 - 0.5, m.p.z))).toFixed(2)]); }
  let mx = 0, mz = 0;
  if (idle() && !stage.busy && !g.fighting && g.run.status === 'playing') for (const [code, [r, f]] of Object.entries(moves)) if (state.keys[code]) { mx += r; mz += f; }
  const lead = state.spots[0];
  if (mx || mz) {
    const dir = new T.Vector3();
    stage.camera.getWorldDirection(dir);
    const fl = Math.hypot(dir.x, dir.z) || 1, fx = dir.x / fl, fz = dir.z / fl, n = Math.hypot(mx, mz), speed = 3.3 * dt;
    const vx = ((-fz * mx + fx * mz) / n), vz = ((fx * mx + fz * mz) / n);
    const [rx, rz, rw, rd] = g.school[g.current].rect, pad = 0.5;
    const x0 = rx * 8 + pad, x1 = (rx + rw) * 8 - pad, z0 = rz * 8 + pad, z1 = (rz + rd) * 8 - pad;
    let nx = lead.x + vx * speed, nz = lead.z + vz * speed;
    // People are solid. Furniture, for now, is not.
    for (const f of state.figures) {
      if (f.follow || !f.model.visible || f.role === 'phantom') continue;
      const dx = nx - f.model.position.x, dz = nz - f.model.position.z, d = Math.hypot(dx, dz);
      if (d < 0.6 && d > 0.001) { nx = f.model.position.x + (dx / d) * 0.6; nz = f.model.position.z + (dz / d) * 0.6; }
    }
    lead.x = Math.max(x0, Math.min(x1, nx));
    lead.z = Math.max(z0, Math.min(z1, nz));
    if (t - stepAt > 0.3) { stepAt = t; sound.sfx('step'); }
    // Walking into a door is asking to go through it.
    if (t - state.lastDoor > 0.9) for (const mark of stage.marks) {
      if (!mark.el.classList.contains('map-door') || mark.el.disabled) continue;
      const dx = mark.p.x - lead.x, dz = mark.p.z - lead.z;
      if (Math.hypot(dx, dz) < 1.0 && dx * vx + dz * vz > 0.2) { state.lastDoor = t; state.keys = {}; mark.el.click(); break; }
    }
    for (let i = 1; i < state.spots.length; i++) {
      const a = state.spots[i - 1], b = state.spots[i], dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), gap = 0.82;
      if (d > gap) { b.x = a.x - (dx / d) * gap; b.z = a.z - (dz / d) * gap; }
    }
  }
  // Whatever is nearest and worth using gets a bracket round it.
  let best = null, near = 2.0;
  if (idle()) for (const mark of stage.marks) {
    if (mark.el.classList.contains('map-door') || mark.el.disabled || !/pin/.test(mark.el.className)) continue;
    const d = Math.hypot(mark.p.x - lead.x, mark.p.z - lead.z);
    if (d < near) { near = d; best = mark.el; }
  }
  if (best !== state.near) { state.near?.classList.remove('near'); best?.classList.add('near'); state.near = best; }
}
export function flip(id) {
  state.lights[id] = !state.lights[id];
  sound.sfx('switch');
  document.querySelector('#markers .light-pin[data-value="' + id + '"]')?.classList.toggle('live', state.lights[id]);
  document.documentElement.dataset.power = Object.values(state.lights).some(Boolean) ? 'on' : 'off';
  repaint();
  state.onFlip?.(id, state.lights[id]);
}

// ---------------------------------------------------------------- fights
// The dice fight is Experiment 1's, unchanged underneath. The tape adds what
// it does to the picture: tears on a hit, video loss on a wound, and at low
// sanity the thing in front of you is briefly what it really is, and what it
// says it will do next cannot quite be read.
const outside = (html, fn) => html.split(/(<[^>]+>)/).map((x, k) => (k % 2 ? x : fn(x))).join('');
const scramble = (html) => outside(html, (s) => s.replace(/\d+/g, () => (Math.random() < 0.6 ? '?' : String(1 + Math.floor(Math.random() * 9)))).replace(/[a-z]{5,}/gi, (w) => (Math.random() < 0.3 ? w.split('').sort(() => Math.random() - 0.5).join('') : w)));
let seenClass = '', garbled = null, watched = null;
function fight(t) {
  const root = document.querySelector('#battle');
  if (!root || root.hidden) { seenClass = ''; garbled = null; return; }
  // Hits and wounds, read off the classes the fight screen already sets. The
  // classes last a tenth of a second, so they are watched, not polled.
  if (watched !== root) {
    watched = root;
    new MutationObserver(() => {
      const cls = root.className;
      if (/\bimpact-a\b/.test(cls) && !/\bimpact-a\b/.test(seenClass) && now() - state.tearAt > 0.25) tear('hit');
      if (/\bouch\b/.test(cls) && !/\bouch\b/.test(seenClass)) tear('loss');
      if (/\bclang\b/.test(cls) && !/\bclang\b/.test(seenClass)) sound.sfx('guard');
      if (/\bsinge\b/.test(cls) && !/\bsinge\b/.test(seenClass)) sound.sfx('burn');
      seenClass = cls;
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
    // The dice themselves: a rattle when they go, a knock when they land, a tick when one is held.
    let rolledAt = 0;
    new MutationObserver((list) => {
      for (const m of list) {
        const c = m.target.classList;
        if (!c?.contains('die')) continue;
        if (c.contains('rolling') && now() - rolledAt > 0.25) { rolledAt = now(); sound.sfx('roll'); }
        else if (c.contains('landed') && !/landed/.test(m.oldValue ?? '')) sound.sfx('land');
        else if (c.contains('locked') !== /locked/.test(m.oldValue ?? '')) sound.sfx('keep');
      }
    }).observe(root, { attributes: true, attributeFilter: ['class'], attributeOldValue: true, subtree: true });
  }
  // In a flicker, the thing you are fighting is all the wrong colours.
  root.classList.toggle('glimpse', u.tBolt.value > 0.5);
  // A mind that is going cannot always read what is coming next.
  const intent = root.querySelector('.foe-intent');
  const blind = state.mind >= 0.5 && hash(Math.floor(t / 3.2) + 300) < state.mind - 0.3;
  if (intent && root.dataset.mode !== 'infinite') {
    if (garbled && intent.innerHTML !== garbled[1]) garbled = null;
    if (blind && !garbled && /\d/.test(intent.textContent)) garbled = [intent.innerHTML, (intent.innerHTML = scramble(intent.innerHTML))];
    else if (!blind && garbled) { intent.innerHTML = garbled[0]; garbled = null; }
  }
}
export async function bout() {
  const [{ fight: open }, { starterDice }] = await Promise.all([import('./riso-battle.mjs'), import('./riso-dice.mjs')]);
  const m = (name, dmg = 0, extra = {}) => ({ name, dmg, ...extra });
  const g = stageRef.game;
  return open({
    foe: { name: 'Stuffhead · Channel 3', kind: 'fight', hp: 15,
      blurb: 'A good suit with a television where the head goes. The set is not plugged into anything.',
      moves: [m('Adjusts the aerial', 3), m('Please stand by', 0, { guard: 4 }), m('Test pattern', 5, { tell: 'swing' }), m('Snow', 2, { veil: 4 })] },
    art: './assets/isometric/tape/foes/stuffhead-tv.webp', hp: g.run.hp, maxHP: g.maxHP, dice: starterDice(), perks: [], act: 0, helpers: [],
  });
}
globalThis.__bout = bout;
