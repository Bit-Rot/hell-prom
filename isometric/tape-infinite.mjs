// Chris Aesthetic Experiment 2: the confrontation at the bottom of MIND.
//
// Staging for one fight only. An eclipse in the middle of the screen, colour
// coming off it in rings and rays, and behind it, seen only when the thunder
// lights it, a steeple that could not have been built, wearing the eclipse like
// a clock face. The eclipse becomes an eye as the fight goes on.
//
// The panel that describes it does not describe it: broken verse, corrupted
// and re-corrupted several times a second, worse the longer you last. The
// dice and buttons drift out of their frame and jump about, but every one of
// them can still be clicked, and 1 2 3 R Enter still work.
import { intent } from './riso-dice.mjs';
import { sound } from './tape-sound.mjs';
import { names, verse, said, corrupt, snow, rng } from './tape-infinite-data.mjs';

const W = 384, H = 240, CX = W / 2, CY = Math.round(H * 0.4), R = 34;
const inks = ['#3a1a8c', '#00a8a0', '#f2175c', '#ff800f', '#ffdb1f'];
const band = (y) => inks[((Math.floor((y / H) * 9) % 5) + 5) % 5];
let st = null;

// ---------------------------------------------------------------- the steeple
// Drawn once per meeting, twice: as it is in the dark (barely there) and as the thunder shows it.
function steeple(seed, lit) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), rand = rng(seed);
  const body = lit ? '#1b0b3f' : '#08040a', side = lit ? '#3d1f86' : '#0b060d', dark = lit ? '#0c0420' : '#050207';
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const trim = (y) => (lit ? band(y) : '#12080f');
  const windows = (x0, x1, y0, y1, step = 9) => {
    for (let y = y0; y < y1; y += step) for (let x = x0 + ((y / step) % 2) * 3; x < x1 - 2; x += 7) {
      if (rand() < 0.3) continue;
      g.fillStyle = lit ? (rand() < 0.12 ? '#ffffff' : band(y + x * 0.3)) : rand() < 0.04 ? '#3a0a10' : '#0e070c';
      g.fillRect(Math.round(x), Math.round(y), 2, 4);
    }
  };
  // One tower: a shaft, a spire, some windows. flip hangs it from the top of the picture instead.
  const tower = (x, w, h, tilt, flip) => {
    g.save();
    g.translate(x, flip ? -6 : H + 6);
    g.rotate(tilt);
    g.scale(1, flip ? -1 : 1);
    poly([[-w / 2, 0], [-w / 2, -h], [0, -h - w * 2.2], [w / 2, -h], [w / 2, 0]], body);
    poly([[-w / 2, 0], [-w / 2, -h], [0, -h - w * 2.2], [0, 0]], side);
    for (let y = -h + 4; y < -4; y += 8) for (let k = -1; k <= 1; k += 2) { if (rand() < 0.35) continue; g.fillStyle = lit ? band(H + y + x) : '#0e070c'; g.fillRect(Math.round(k * w * 0.22) - 1, y, 2, 4); }
    g.fillStyle = trim(H - h + x);
    g.fillRect(-w / 2 - 1, -h - 1, w + 2, 2);
    g.restore();
  };
  // Far towers, some leaning, some hanging down from where the sky should be.
  const spots = [-70, 74, -112, 116, -152, 156, -34, 40];
  spots.forEach((dx, i) => tower(CX + dx + (rand() - 0.5) * 14, 12 + rand() * 16, 90 + rand() * 110, (rand() - 0.5) * 0.24, i > 5 || rand() < 0.22));
  // Things that join them: buttresses that arrive at nothing, stairs that turn back on themselves.
  g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x0 = CX + (rand() - 0.5) * 300, y0 = 40 + rand() * 150, x1 = CX + (rand() - 0.5) * 120, y1 = 30 + rand() * 160;
    g.strokeStyle = lit ? band(y0) : '#0c060b';
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 30 - rand() * 30, x1, y1); g.stroke();
  }
  for (let i = 0; i < 7; i++) {
    let x = CX + (rand() - 0.5) * 280, y = 60 + rand() * 150, dir = rand() < 0.5 ? -1 : 1;
    g.strokeStyle = lit ? band(y + 40) : '#0d070c';
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0, n = 6 + Math.floor(rand() * 9); k < n; k++) { x += 4 * dir; g.lineTo(x, y); y -= 4; g.lineTo(x, y); if (k === Math.floor(n / 2) && rand() < 0.6) dir = -dir; }
    g.stroke();
  }
  // The main body, wide at the bottom of the picture and still going when it leaves the top.
  const neck = CY + R + 14;
  poly([[CX - 104, H], [CX - 46, neck], [CX + 46, neck], [CX + 104, H]], body);
  poly([[CX - 104, H], [CX - 46, neck], [CX - 6, neck], [CX - 12, H]], side);
  for (let k = -3; k <= 3; k++) { g.fillStyle = dark; g.fillRect(CX + k * 13 - 1 + (neck < H ? 0 : 0), neck, 2, H - neck); }
  windows(CX - 80, CX + 80, neck + 6, H - 34);
  for (let y = neck + 2; y < H; y += 22) { g.fillStyle = trim(y); g.fillRect(CX - 46 - ((y - neck) / (H - neck)) * 58, y, 92 + ((y - neck) / (H - neck)) * 116, 1); }
  // A door at the foot of it with the same steeple inside, and inside that one, presumably, another.
  g.fillStyle = dark; g.fillRect(CX - 15, H - 34, 30, 34); g.beginPath(); g.arc(CX, H - 34, 15, Math.PI, 0); g.fill();
  for (let d = 0, s = 1; d < 3; d++) {
    s *= 0.42;
    const by = H - 2, w = 46 * s, top = by - 70 * s;
    poly([[CX - w, by], [CX - w * 0.45, top], [CX, top - 46 * s], [CX + w * 0.45, top], [CX + w, by]], lit ? inks[(d + 1) % 5] : '#0a050a');
    g.fillStyle = '#000'; g.beginPath(); g.arc(CX, top + 6 * s, 9 * s, 0, 7); g.fill();
    if (lit) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.arc(CX, top + 6 * s, 9 * s, 0, 7); g.stroke(); }
  }
  // The frame the eclipse sits in: a rose window with nothing in it.
  g.lineWidth = 7; g.strokeStyle = body; g.beginPath(); g.arc(CX, CY, R + 9, 0, 7); g.stroke();
  g.lineWidth = 1; g.strokeStyle = trim(CY - 30); g.beginPath(); g.arc(CX, CY, R + 13, 0, 7); g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, x0 = CX + Math.cos(a) * (R + 13), y0 = CY + Math.sin(a) * (R + 13), x1 = CX + Math.cos(a) * (R + 22 + (i % 2) * 7), y1 = CY + Math.sin(a) * (R + 22 + (i % 2) * 7);
    g.strokeStyle = i % 2 ? body : trim(y1 + i * 9); g.lineWidth = i % 2 ? 4 : 2;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  // And above it the spire, which does not stop.
  poly([[CX - 42, CY - R - 4], [CX, -90], [CX + 42, CY - R - 4]], body);
  poly([[CX - 42, CY - R - 4], [CX, -90], [CX - 4, CY - R - 4]], side);
  for (let y = CY - R - 12, k = 0; y > 0; y -= 9, k++) { const w = 42 * ((y + 90) / (CY - R - 4 + 90)); g.fillStyle = trim(y); g.fillRect(CX - w - 2, y, 3, 2); g.fillRect(CX + w - 1, y, 3, 2); }
  windows(CX - 16, CX + 16, 8, CY - R - 14, 11);
  for (const s of [-1, 1]) { poly([[CX + s * 46, neck], [CX + s * 52, CY - 26], [CX + s * 58, neck]], side); poly([[CX + s * 60, CY + 60], [CX + s * 66, CY - 4], [CX + s * 72, CY + 60]], body); }
  return c;
}

// ---------------------------------------------------------------- the picture
function paint(t) {
  const g = st.ctx, rot = st.rot;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = '#030203';
  g.fillRect(0, 0, W, H);
  for (const [x, y, r] of [[60, 50, 130], [330, 170, 150], [300, 30, 90]]) {
    const neb = g.createRadialGradient(x, y, 0, x, y, r);
    neb.addColorStop(0, 'rgba(150,12,24,' + (0.16 + 0.05 * Math.sin(t * 0.4 + x)) + ')'); neb.addColorStop(1, 'rgba(150,12,24,0)');
    g.fillStyle = neb; g.fillRect(0, 0, W, H);
  }
  g.drawImage(st.dark, 0, 0);
  // Thunder: for a few frames it is all there.
  const f = st.flash.length ? st.flash.shift() : 0;
  if (f > 0) {
    g.globalAlpha = f; g.drawImage(st.lit, 0, 0); g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(190,170,255,' + f * 0.16 + ')'; g.fillRect(0, 0, W, H);
  }
  // Colour coming off it in rays…
  g.globalCompositeOperation = 'lighter';
  const N = 40, spin = t * 0.07, base = 0.07 + 0.2 * rot + f * 0.1;
  for (let i = 0; i < N; i++) {
    const a0 = spin + (i / N) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / N * 0.56;
    const ink = inks[(i + Math.floor(t * 1.4)) % 5];
    const fall = g.createRadialGradient(CX, CY, R, CX, CY, 250);
    fall.addColorStop(0, ink); fall.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = base * (0.55 + 0.45 * Math.sin(t * 2.1 + i * 1.7));
    g.fillStyle = fall;
    g.beginPath(); g.moveTo(CX, CY); g.arc(CX, CY, 260, a0, a1); g.closePath(); g.fill();
  }
  // …and in rings.
  if (t > st.ringAt) { st.rings.push({ born: t, ink: inks[st.ringN++ % 5] }); st.ringAt = t + 1.1 - 0.6 * rot; }
  st.rings = st.rings.filter((r) => t - r.born < 3.2);
  for (const r of st.rings) {
    const age = t - r.born;
    g.globalAlpha = Math.max(0, 1 - age / 3.2) * (0.35 + 0.4 * rot);
    g.strokeStyle = r.ink; g.lineWidth = 1.5 + age * 1.6;
    g.beginPath(); g.arc(CX, CY, R + 4 + age * 62, 0, 7); g.stroke();
  }
  // The corona.
  g.globalAlpha = 1;
  const k = 1 + 0.04 * Math.sin(t * 3.3) + f * 0.15, cor = g.createRadialGradient(CX, CY, R * 0.9, CX, CY, R * 2.2 * k);
  cor.addColorStop(0, 'rgba(255,240,222,0.95)'); cor.addColorStop(0.1, 'rgba(255,96,60,0.75)'); cor.addColorStop(0.45, 'rgba(190,20,34,0.28)'); cor.addColorStop(1, 'rgba(120,0,20,0)');
  g.fillStyle = cor; g.beginPath(); g.arc(CX, CY, R * 2.2 * k, 0, 7); g.fill();
  // The disc, and what is opening in it.
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000'; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.fill();
  const open = Math.max(0, Math.min(1, (rot - 0.18) * 2.4)), blink = Math.sin(t * 1.3) > 0.985 || Math.sin(t * 0.71 + 2) > 0.992;
  if (open > 0 && !blink) {
    const lx = st.look[0] * R * 0.22, ly = st.look[1] * R * 0.16 + Math.sin(t * 0.9) * 1.5;
    for (let i = 0; i < 28; i++) {
      const a0 = (i / 28) * Math.PI * 2 + t * 0.3, a1 = a0 + (Math.PI * 2) / 28;
      g.globalAlpha = open * (0.75 + 0.25 * Math.sin(t * 4 + i));
      g.fillStyle = inks[(i + Math.floor(t * 2)) % 5];
      g.beginPath(); g.arc(CX + lx * 0.5, CY + ly * 0.5, R * 0.68, a0, a1); g.arc(CX + lx * 0.5, CY + ly * 0.5, R * 0.28, a1, a0, true); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#000';
    g.beginPath(); g.ellipse(CX + lx, CY + ly, R * (0.1 + 0.07 * Math.sin(t * 1.7) + 0.1 * rot), R * 0.52, 0, 0, 7); g.fill();
    // Far enough in, there is another eclipse inside the eye.
    if (rot > 0.72) {
      g.strokeStyle = '#fff'; g.lineWidth = 1;
      for (let d = 0, s = 0.3; d < 3; d++, s *= 0.5) { g.globalAlpha = 0.9 - d * 0.25; g.beginPath(); g.arc(CX + lx, CY + ly, R * s * (0.5 + 0.08 * Math.sin(t * 5 + d)), 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  // Late on, the windows of the frame are looking as well.
  if (rot > 0.55) for (let i = 0; i < 16; i += 2) {
    const a = (i / 16) * Math.PI * 2, x = CX + Math.cos(a) * (R + 26), y = CY + Math.sin(a) * (R + 26), on = Math.sin(t * 1.9 + i * 2.3) > 0.2 - rot;
    if (!on) continue;
    g.fillStyle = inks[(i / 2 + Math.floor(t)) % 5]; g.beginPath(); g.ellipse(x, y, 3.4, 2.2, 0, 0, 7); g.fill();
    g.fillStyle = '#000'; g.fillRect(Math.round(x + st.look[0] * 1.2) - 0.5, y - 2, 1, 4);
  }
}

// ---------------------------------------------------------------- the panel
function text() {
  if (!st) return;
  const { root, s } = st, $ = (q) => root.querySelector(q);
  const tick = st.tick, rot = st.rot;
  // A burst every few seconds where nearly all of it goes.
  const burst = (tick % 34 < 3 ? 0.45 : 0) + (tick % 53 === 0 ? 0.3 : 0), r = Math.min(1, rot + burst), rand = rng(tick * 7919 + 13);
  const wrong = rot > 0.35 && rand() < 0.05 + 0.2 * rot;
  $('h2').textContent = corrupt(wrong ? names[Math.floor(rand() * names.length)] : st.name, Math.min(1, r * 0.55), rand);
  if (tick - st.stanzaAt > 58 - 30 * rot) { st.stanza = (st.stanza + 1 + Math.floor(rand() * 3)) % verse.length; st.stanzaAt = tick; }
  $('.foe-blurb').textContent = verse[st.stanza].map((line) => (rand() < r * 0.22 ? snow(line.length, rand) : corrupt(line, r, rand))).join('\n');
  // What it does next. The number comes and goes; it is never wrong when it is there.
  const move = intent(s), box = $('.foe-intent');
  const k = (s.turn + move.name.length) % 4, gone = rand() < Math.max(0, rot - 0.3) * 0.75;
  const num = (n) => '<b class="n">' + (gone ? '?' : n) + '</b>';
  const bits = [];
  if (move.dmg) bits.push(corrupt(said.dmg[k % said.dmg.length], r * 0.7, rand) + ' ' + num(move.dmg));
  if (move.guard) bits.push(corrupt(said.guard[k % said.guard.length], r * 0.7, rand) + ' ' + num(move.guard));
  if (move.jam) bits.push(corrupt(said.jam[0], r * 0.7, rand));
  if (move.dot) bits.push(corrupt(said.dot[0], r * 0.7, rand) + ' ' + num(move.dot));
  if (move.snag) bits.push(corrupt(said.snag[0], r * 0.7, rand));
  box.innerHTML = '<b>' + esc(corrupt(move.name, r * 0.8, rand)) + '</b><br>' + bits.join(' · ') + (move.tell || move.big ? '<small class="tell">' + esc(corrupt('it is opening. it is opening.', r, rand)) + '</small>' : '');
  box.classList.toggle('telling', !!(move.tell || move.big));
  box.dataset.tip = '';
  $('.foe-then').textContent = rand() < 0.5 ? snow(10 + Math.floor(rand() * 16), rand) : corrupt('and then and then and then', Math.min(1, r + 0.3), rand);
  if (rot > 0.5 && rand() < (rot - 0.4) * 0.5) $('.foe-bar span').textContent = corrupt('?? / ??', 0.3, rand);
  else $('.foe-bar span').textContent = s.foeHP + ' / ' + s.foeMax;
  // The log underneath stays readable, with the odd letter out of place.
  const log = $('.battle-log');
  if (log.textContent !== st.logShown) st.logClean = log.textContent;
  st.logShown = corrupt(st.logClean ?? '', Math.min(0.22, rot * 0.25), rand);
  log.textContent = st.logShown;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------------------------------------------------------------- the interface, coming apart
function scatter(jump) {
  if (!st) return;
  const { root } = st, rot = st.rot, vh = innerHeight / 100, rand = Math.random;
  const parts = [...root.querySelectorAll('.die, .hand .tcard'), root.querySelector('.reroll'), root.querySelector('.commit'), root.querySelector('.you-top'), root.querySelector('.foe-card')].filter(Boolean);
  // Each die has a way it wants to go: left, down, right.
  const drift = [[-1, 0.15], [0, 0.55], [1, 0.15]];
  parts.forEach((el, i) => {
    const o = (st.off[i] ??= { x: 0, y: 0, r: 0 });
    const die = el.classList.contains('die') || el.classList.contains('tcard'), card = el.classList.contains('foe-card'), bar = el.classList.contains('you-top');
    if (jump && !el.matches(':hover') && !el.matches(':focus-visible')) {
      const reach = (die ? 7 : card ? 3 : bar ? 1.5 : 4) * vh * rot * rot, lean = die ? 5 * vh * rot : 0;
      o.x = (die ? drift[+el.dataset.i]?.[0] ?? 0 : 0) * lean + (rand() - 0.5) * 2 * reach;
      o.y = (die ? drift[+el.dataset.i]?.[1] ?? 0 : 0) * lean + (rand() - 0.5) * 2 * reach * 0.7;
      o.r = (rand() - 0.5) * (die ? 16 : 6) * rot;
      // Now and then a die is somewhere else entirely for a moment. It can still be clicked there.
      if (die && rot > 0.35 && rand() < (rot - 0.25) * 0.4) { o.x += (rand() - 0.5) * 44 * vh * rot; o.y += (rand() - 0.6) * 20 * vh * rot; o.r += (rand() - 0.5) * 30; }
      // Nothing is allowed off the edge of the picture.
      const box = el.getBoundingClientRect(), cx = box.left + box.width / 2 - (o.px ?? 0), cy = box.top + box.height / 2 - (o.py ?? 0);
      o.x = Math.max(70 - cx, Math.min(innerWidth - 70 - cx, o.x));
      o.y = Math.max(80 - cy, Math.min(innerHeight - 90 - cy, o.y));
    }
    const tremble = rot * 1.6;
    el.style.setProperty('--jx', (o.x + (rand() - 0.5) * tremble).toFixed(1) + 'px');
    el.style.setProperty('--jy', (o.y + (rand() - 0.5) * tremble).toFixed(1) + 'px');
    el.style.setProperty('--jr', o.r.toFixed(1) + 'deg');
    o.px = o.x; o.py = o.y;
  });
}

function frame() {
  if (!st) return;
  const now = performance.now(), t = (now - st.t0) / 1000, { s, root } = st;
  st.tick++;
  st.rot = Math.max(0, Math.min(1, Math.max(1 - s.foeHP / s.foeMax, s.turn / 13)));
  root.style.setProperty('--rot', st.rot.toFixed(3));
  root.dataset.phase = st.rot < 0.25 ? 0 : st.rot < 0.5 ? 1 : st.rot < 0.75 ? 2 : 3;
  // Thunder comes when it likes, and more often as it wakes up.
  if (t > st.clapAt) { clap(1); st.clapAt = t + (3.5 + Math.random() * 5) * (1 - 0.55 * st.rot); }
  paint(t);
  if (st.tick % 3 === 0) text();
  if (st.tick % 2 === 0) scatter(now > st.jumpAt);
  if (now > st.jumpAt) st.jumpAt = now + 1500 - 800 * st.rot + Math.random() * 500;
}

// A thunderclap: the steeple is there, then it is not.
export function clap(strength = 1) {
  if (!st) return;
  st.flash = [1, 0.15, 0.95, 0.8, 0.6, 0.42, 0.28, 0.16, 0.08].map((v) => v * strength);
  sound.sfx('thunder');
  st.root.classList.remove('clap');
  void st.root.offsetWidth;
  st.root.classList.add('clap');
}

// spec hooks ------------------------------------------------------------
export function open(root, s, met = 0) {
  close();
  const canvas = document.createElement('canvas');
  canvas.id = 'infinite-sky';
  canvas.width = W; canvas.height = H;
  root.prepend(canvas);
  st = {
    root, s, canvas, ctx: canvas.getContext('2d'), t0: performance.now(), tick: 0, rot: 0, name: names[met % names.length],
    dark: steeple(911 + met * 37, false), lit: steeple(911 + met * 37, true), flash: [], rings: [], ringAt: 0, ringN: met, clapAt: 0.9,
    stanza: met % verse.length, stanzaAt: 0, off: [], jumpAt: 0, look: [0, 0], logClean: null, logShown: null,
  };
  st.move = (e) => { st.look = [Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2)), Math.max(-1, Math.min(1, (e.clientY / innerHeight - 0.4) * 2))]; };
  addEventListener('pointermove', st.move);
  paint(0);
  st.timer = setInterval(frame, 66);
}
// Called after every redraw of the fight, so the engine's plain words never show.
export function draw() { if (!st) return; text(); scatter(false); }
export function close() {
  if (!st) return;
  clearInterval(st.timer);
  removeEventListener('pointermove', st.move);
  st.canvas.remove();
  st.root.classList.remove('clap');
  st.root.style.removeProperty('--rot');
  delete st.root.dataset.phase;
  for (const el of st.root.querySelectorAll('.die, .reroll, .commit, .you-top, .foe-card')) for (const v of ['--jx', '--jy', '--jr']) el.style.removeProperty(v);
  st = null;
}
export const showing = () => !!st;
globalThis.__inf = () => st;
