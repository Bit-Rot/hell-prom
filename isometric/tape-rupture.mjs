// A card is destroyed. For about half a second the fight screen comes apart the way it does in front of
// THE END: its five inks come off a black disc in rays and rings, the interface is thrown out of place,
// the words stop being words. Then everything is back where it was, less one card.
//
// The picture is drawn small and scaled up without smoothing, like everything else on the tape.
const inks = ['#3a1a8c', '#00a8a0', '#f2175c', '#ff800f', '#ffdb1f'];
const W = 320, H = 180;
// A thunderclap's worth of light, frame by frame (the same shape tape-infinite.mjs uses).
const clap = [1, 0.15, 0.95, 0.8, 0.6, 0.42, 0.28, 0.16, 0.08];
const snow = '▓░▒#%?/0x▚▞';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const corrupt = (text, r) => text.replace(/[^\s]/g, (ch) => (Math.random() < r ? snow[Math.floor(Math.random() * snow.length)] : ch));
// What gets thrown about, and how far (in hundredths of the screen's height).
const parts = [['.hand .tcard', 7, 16], ['.row .tcard', 4.5, 10], ['.foe-card', 3, 5], ['.you-top', 1.6, 2], ['.seat', 2.4, 9], ['.piles', 3, 8], ['.commit', 3, 8], ['.reroll', 3, 8], ['.nerve', 2, 12], ['.battle-log', 1.6, 2]];
let live = null;

function paint(g, p, cx, cy, strength, seed) {
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  const f = clap[Math.min(clap.length - 1, Math.floor(p * clap.length))] * strength, t = p * 0.62 + seed;
  // The whole picture goes violet for a frame, as it does under thunder.
  g.fillStyle = 'rgba(190,170,255,' + (f * 0.2).toFixed(3) + ')';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  // Colour coming off it in rays…
  const N = 40, spin = t * 9, R = (5 + 13 * Math.sin(Math.min(1, p * 1.25) * Math.PI)) * (0.6 + 0.4 * strength), far = 250;
  for (let i = 0; i < N; i++) {
    const a0 = spin + (i / N) * Math.PI * 2, a1 = a0 + ((Math.PI * 2) / N) * 0.56;
    const fall = g.createRadialGradient(cx, cy, R, cx, cy, far);
    fall.addColorStop(0, inks[(i + Math.floor(t * 30)) % 5]); fall.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = Math.max(0, (0.22 + 0.5 * f) * (0.55 + 0.45 * Math.sin(t * 40 + i * 1.7)) * (1 - p * 0.7));
    g.fillStyle = fall;
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, far + 10, a0, a1); g.closePath(); g.fill();
  }
  // …and in rings.
  for (let k = 0; k < 3; k++) {
    const age = p - k * 0.14;
    if (age <= 0) continue;
    g.globalAlpha = Math.max(0, 1 - age * 1.5) * 0.85 * strength;
    g.strokeStyle = inks[(k + Math.floor(seed * 5)) % 5]; g.lineWidth = 1.5 + age * 5;
    g.beginPath(); g.arc(cx, cy, R + 4 + age * 210, 0, 7); g.stroke();
  }
  // Bands where the tape has let go.
  g.globalAlpha = 0.5 * f;
  for (let k = 0; k < 5; k++) { const y = Math.floor(Math.random() * H), h = 1 + Math.floor(Math.random() * 6); g.fillStyle = inks[Math.floor(Math.random() * 5)]; g.fillRect(Math.floor((Math.random() - 0.5) * 60), y, W + 60, h); }
  // The corona, and the disc.
  g.globalAlpha = Math.min(1, 0.35 + f) * (1 - p * p);
  const cor = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 2.3);
  cor.addColorStop(0, 'rgba(255,240,222,0.95)'); cor.addColorStop(0.1, 'rgba(255,96,60,0.75)'); cor.addColorStop(0.45, 'rgba(190,20,34,0.28)'); cor.addColorStop(1, 'rgba(120,0,20,0)');
  g.fillStyle = cor; g.beginPath(); g.arc(cx, cy, R * 2.3, 0, 7); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = Math.min(1, 1.6 * (1 - p));
  g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.globalAlpha = 1;
}

function throwAbout(root, strength, settle) {
  const vh = innerHeight / 100;
  for (const [q, reach, turn] of parts) for (const el of root.querySelectorAll(q)) {
    if (settle) { for (const v of ['--rx', '--ry', '--rr']) el.style.removeProperty(v); continue; }
    const box = el.getBoundingClientRect();
    if (!box.width) continue;
    let x = (Math.random() - 0.5) * 2 * reach * vh * strength, y = (Math.random() - 0.5) * 2 * reach * vh * strength * 0.7;
    // Now and then one of them is somewhere else entirely for a moment.
    if (reach > 4 && Math.random() < 0.18 * strength) { x += (Math.random() - 0.5) * 30 * vh; y += (Math.random() - 0.6) * 14 * vh; }
    // Nothing is allowed off the edge of the picture.
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    x = Math.max(40 - cx, Math.min(innerWidth - 40 - cx, x)); y = Math.max(40 - cy, Math.min(innerHeight - 40 - cy, y));
    el.style.setProperty('--rx', x.toFixed(1) + 'px'); el.style.setProperty('--ry', y.toFixed(1) + 'px');
    el.style.setProperty('--rr', ((Math.random() - 0.5) * turn * strength).toFixed(1) + 'deg');
  }
}

// rupture(root, { strength: 0.35 to 1, at: an element or [x, y] in the window, sfx })
// Resolves when the screen is whole again. Safe to call while one is running: the new one takes over.
export function rupture(root, opts = {}) {
  const strength = Math.max(0.2, Math.min(1, opts.strength ?? 1));
  if (globalThis.__fast || !root?.isConnected) return Promise.resolve();
  opts.sfx?.(strength > 0.6 ? 'rupture' : 'rupture-small');
  // For anybody who has asked for less motion: one dim breath of colour, nothing thrown, nothing flashing.
  if (still()) {
    root.classList.add('rupture-still');
    return new Promise((done) => setTimeout(() => { root.classList.remove('rupture-still'); done(); }, 420));
  }
  if (live) live.stop();
  let canvas = root.querySelector('.battle-rupture');
  if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'battle-rupture'; canvas.width = W; canvas.height = H; canvas.setAttribute('aria-hidden', 'true'); root.append(canvas); }
  const g = canvas.getContext('2d'), dur = (360 + 340 * strength) * (opts.slow ?? globalThis.__ruptureSlow ?? 1), t0 = performance.now(), seed = Math.random();
  const frame = root.getBoundingClientRect();
  let at = opts.at;
  if (at && !Array.isArray(at)) { const b = at.getBoundingClientRect(); at = b.width ? [b.left + b.width / 2, b.top + b.height / 2] : null; }
  const cx = at ? ((at[0] - frame.left) / frame.width) * W : W / 2, cy = at ? ((at[1] - frame.top) / frame.height) * H : H * 0.42;
  // The words stop being words for as long as it lasts.
  const words = [...root.querySelectorAll('h2, .foe-then, .row-head b')].map((el) => ({ el, was: el.textContent, set: null }));
  // Only ever put back what this put there: if the fight has written something new in the meantime, that stands.
  const scramble = (r) => { for (const w of words) { if (w.set != null && w.el.textContent !== w.set) continue; if (r > 0) { w.set = corrupt(w.was, r); w.el.textContent = w.set; } else if (w.set != null) { w.el.textContent = w.was; w.set = null; } } };
  root.style.setProperty('--rup', dur + 'ms');
  root.classList.remove('rupture'); void root.offsetWidth;
  root.classList.add('rupture');
  root.dataset.rupture = strength > 0.6 ? 'full' : 'small';
  return new Promise((done) => {
    let raf = 0, jumps = 0, over = false, settled = false;
    const stop = () => {
      if (over) return; over = true;
      cancelAnimationFrame(raf); clearTimeout(guard);
      g.clearRect(0, 0, W, H);
      throwAbout(root, 0, true); scramble(0);
      root.classList.remove('rupture'); delete root.dataset.rupture;
      if (live?.stop === stop) live = null;
      done();
    };
    // A hidden tab stops drawing frames. The screen is put back regardless.
    const guard = setTimeout(stop, dur + 250);
    live = { stop };
    const tick = () => {
      if (over) return;
      const p = (performance.now() - t0) / dur;
      if (p >= 1 || !root.isConnected) return stop();
      paint(g, p, cx, cy, strength, seed);
      // Thrown three times, then let go a little before the colour has finished.
      const want = p < 0.66 ? 1 + Math.floor(p / 0.22) : 0;
      if (want > jumps) { jumps = want; throwAbout(root, strength, false); scramble(0.5 * strength); }
      if (!want && !settled) { settled = true; throwAbout(root, 0, true); scramble(0); }
      raf = requestAnimationFrame(tick);
    };
    tick();
  });
}
