// Chris Aesthetic Experiment 2: everything you hear. The VHS player uses
// a recording of an untuned TV. The other effects are built from oscillators
// and noise. Everything runs through the same camcorder processing.
//
//   sound.sfx('door')            one-shot effects, by name
//   sound.talk('sofia', text)    the mumble: a voice with the cadence of the line
//   sound.music('night')         'day' · 'night' · 'camp' · 'fight' · 'boss' · null
//   sound.cry('tv') / strike()   what a creature sounds like arriving, and hitting
//   sound.danger(0..1)           the radio static that comes up near anything bad
//
// A Sound can be built on an OfflineAudioContext, which is how it is tested.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Who sounds like what. pitch is the speaking fundamental in Hz; kind picks the
// source: 'voice' is a buzz through two formants, 'whisper' is breath through
// the same formants (the voices in your head), 'horn' and 'box' are creatures.
export const voices = {
  sofia: { pitch: 232, kind: 'voice', pace: 1.0, bright: 1.1 },
  mirlande: { pitch: 208, kind: 'voice', pace: 1.12, bright: 1.0 },
  charity: { pitch: 262, kind: 'voice', pace: 1.05, bright: 1.25 },
  wendy: { pitch: 285, kind: 'voice', pace: 1.2, bright: 1.3 },
  talia: { pitch: 196, kind: 'voice', pace: 0.86, bright: 0.85 },
  nidal: { pitch: 176, kind: 'voice', pace: 1.0, bright: 0.95 },
  hunter: { pitch: 104, kind: 'voice', pace: 0.8, bright: 0.8 },
  shaun: { pitch: 122, kind: 'voice', pace: 0.95, bright: 0.95 },
  ryan: { pitch: 138, kind: 'voice', pace: 1.1, bright: 1.05 },
  caleb: { pitch: 150, kind: 'voice', pace: 0.7, bright: 0.7, flat: true },
  katz: { pitch: 116, kind: 'voice', pace: 1.0, bright: 1.15, nasal: true },
  goescia: { pitch: 330, kind: 'box', pace: 1.5, bright: 1.4 },
  guts: { pitch: 92, kind: 'whisper', pace: 0.9, bright: 0.7 },
  smarts: { pitch: 170, kind: 'whisper', pace: 1.15, bright: 1.2 },
  charm: { pitch: 240, kind: 'whisper', pace: 1.0, bright: 1.0 },
  weird: { pitch: 60, kind: 'whisper', pace: 0.6, bright: 0.5, flat: true },
  usher: { pitch: 70, kind: 'horn', pace: 0.6, bright: 0.6, flat: true },
};
const vowels = { a: [800, 1250], e: [520, 1900], i: [320, 2300], o: [480, 900], u: [350, 800], y: [300, 2100] };

// The line, broken into syllables and rests the way it would be said.
export function cadence(text, max = 16) {
  const plain = String(text).replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
  const out = [];
  for (const word of plain.split(/\s+/)) {
    if (!word) continue;
    const groups = word.toLowerCase().match(/[aeiouy]+/g) ?? [];
    const shout = word.length > 2 && word === word.toUpperCase() && /[A-Z]/.test(word);
    for (const g of groups.slice(0, 4)) out.push({ v: g[0], shout, long: g.length > 1 });
    if (!groups.length && /[a-z]/i.test(word)) out.push({ v: 'u', shout });
    const end = word.match(/[.,;:!?…]+$/);
    if (end) out.push({ rest: /[.!?…]/.test(end[0]) ? 0.2 : 0.11, ask: end[0].includes('?'), bang: end[0].includes('!') });
    if (out.filter((s) => !s.rest).length >= max) break;
  }
  return out;
}

// Glass Choir. Four stereo pairs narrow in pitch as they spread around a center saw.
const choirPairs = [[.08, .21], [-.29, .49], [.58, .74], [-1, 1]];
const choirCurve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(3.1 * (i / 1024 - 1)));

function choirNote(out, t, key, seconds, gain, {
  from = key, glide = .055, spread = 92, hold = 14, pan = 0,
  attack = .015, sustain = .64, release = .49, peak = 3400, cutoff = 740,
} = {}) {
  const c = out.context, stop = t + seconds, lock = t + Math.min(glide, seconds * .9);
  const bus = c.createWaveShaper(), tone = c.createBiquadFilter(), amp = c.createGain();
  bus.curve = choirCurve;
  tone.type = 'lowpass';
  tone.Q.value = .6;
  tone.frequency.setValueAtTime(Math.max(180, peak * .25), t);
  tone.frequency.exponentialRampToValueAtTime(peak, t + attack);
  tone.frequency.exponentialRampToValueAtTime(cutoff, stop);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(gain * sustain, t + Math.max(attack + .001, seconds * (1 - release)));
  amp.gain.exponentialRampToValueAtTime(.0001, stop);
  bus.connect(tone).connect(amp).connect(out);

  function voice(deviation, position) {
    const osc = c.createOscillator(), mix = c.createGain(), field = c.createStereoPanner();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midi(from + deviation * spread / 100), t);
    osc.frequency.exponentialRampToValueAtTime(midi(key + deviation * hold / 100), lock);
    const edge = (1 - Math.abs(pan)) * position;
    field.pan.setValueAtTime(pan + edge * .08, t);
    field.pan.linearRampToValueAtTime(pan + edge, lock);
    mix.gain.value = deviation ? .19 : .29;
    osc.connect(mix).connect(field).connect(bus);
    osc.start(t); osc.stop(stop);
  }
  voice(0, 0);
  for (const [d, p] of choirPairs) { voice(d, p); voice(-d, -p); }
}

export const staticSeconds = 5 / 3;

export class Sound {
  constructor(ctx, { tape = true } = {}) {
    const c = (this.ctx = ctx);
    this.on = true;
    this.out = c.createGain();
    this.out.gain.value = 1.0;
    // The deck: band-limited, slightly saturated, and never quite at speed.
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    if (tape) {
      const wow = c.createDelay(0.05), lfo = c.createOscillator(), depth = c.createGain(), flut = c.createOscillator(), fdepth = c.createGain();
      wow.delayTime.value = 0.012;
      lfo.frequency.value = 0.57; depth.gain.value = 0.0011; flut.frequency.value = 6.3; fdepth.gain.value = 0.00016;
      lfo.connect(depth).connect(wow.delayTime); flut.connect(fdepth).connect(wow.delayTime);
      lfo.start(); flut.start();
      this.wow = depth;
      const top = c.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 6800; top.Q.value = 0.5;
      const low = c.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 55;
      const sat = c.createWaveShaper(), curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); }
      sat.curve = curve;
      this.out.connect(wow).connect(low).connect(top).connect(sat).connect(comp);
    } else this.out.connect(comp);
    comp.connect(c.destination);
    // Buses, so music can duck under speech and everything can be turned down at once.
    const bus = (g) => { const n = c.createGain(); n.gain.value = g; n.connect(this.out); return n; };
    this.fx = bus(1.0); this.voice = bus(1.0); this.mus = bus(0.9); this.amb = bus(0.5);
    // Two seconds of noise, reused for everything that hisses, pops or rumbles.
    const len = Math.floor(c.sampleRate * 2);
    this.white = c.createBuffer(1, len, c.sampleRate);
    const w = this.white.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; w[i] = (seed / 1073741823.5) - 1; }
    this.theme = null; this.step = 0; this.next = 0; this.talking = null; this.beds = {};
    this.rand = (() => { let s = 4711; return () => ((s = (s * 48271) % 2147483647) / 2147483647); })();
  }
  get t() { return this.ctx.currentTime; }
  volume(v) { this.out.gain.setTargetAtTime(this.on ? v : 0, this.t, 0.05); this.level = v; }
  mute(off) { this.on = !off; this.out.gain.setTargetAtTime(this.on ? (this.level ?? 1) : 0, this.t, 0.05); }

  // ------------------------------------------------------------ primitives
  env(node, t, a, d, peak = 1, floor = 0.0001) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(floor, t);
    node.gain.exponentialRampToValueAtTime(Math.max(peak, floor * 2), t + a);
    node.gain.exponentialRampToValueAtTime(floor, t + a + d);
  }
  tone(freq, t, dur, { type = 'sine', to = null, gain = 0.3, attack = 0.005, out = this.fx, detune = 0, vib = 0, vibRate = 6 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vibRate; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    this.env(g, t, attack, Math.max(0.01, dur - attack), gain);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur + 0.05);
    return g;
  }
  noise(t, dur, { type = 'bandpass', freq = 1000, to = null, q = 1, gain = 0.3, attack = 0.003, out = this.fx, rate = 1 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.white; s.loop = true; s.playbackRate.value = rate;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    this.env(g, t, attack, Math.max(0.01, dur - attack), gain);
    s.connect(f).connect(g).connect(out);
    s.start(t, this.rand() * 1.5); s.stop(t + dur + 0.05);
    return g;
  }
  // Two operators: enough for bells, shrieks and anything with a 2003 sound card in it.
  fm(freq, t, dur, { ratio = 2, index = 200, to = null, gain = 0.25, attack = 0.004, out = this.fx, indexTo = null } = {}) {
    const c = this.ctx, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
    car.frequency.setValueAtTime(freq, t); mod.frequency.setValueAtTime(freq * ratio, t);
    if (to) { car.frequency.exponentialRampToValueAtTime(to, t + dur); mod.frequency.exponentialRampToValueAtTime(to * ratio, t + dur); }
    mg.gain.setValueAtTime(index, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(0.01, indexTo ?? index * 0.1), t + dur);
    this.env(g, t, attack, Math.max(0.01, dur - attack), gain);
    mod.connect(mg).connect(car.frequency); car.connect(g).connect(out);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
    return g;
  }

  // ------------------------------------------------------------ effects
  sfx(name, o = {}) {
    if (!this.on) return;
    const t = this.t + (o.delay ?? 0), r = this.rand;
    switch (name) {
      case 'pickup': {
        // Fade the previous choir on repeat pickups, including its scheduled echoes.
        if (this.pickupOut) {
          const level = this.pickupOut.gain;
          level.setValueAtTime(level.value, this.t);
          level.linearRampToValueAtTime(0, this.t + .008);
        }
        const out = this.pickupOut = this.ctx.createGain();
        out.gain.value = 1.1254;
        out.connect(this.fx);
        // A soft held pedal, a canon across the speakers and a luminous ninth.
        choirNote(out, t, 50, 5.64, .105, { from: 38, glide: 1.14, spread: 510, attack: .67, sustain: .72, peak: 950, cutoff: 330 });
        [69, 77, 76, 81, 88].forEach((key, i) => {
          const at = t + [0, .62, 1.36, 1.94, 2.85][i], pan = i % 2 ? -.48 : .48;
          choirNote(out, at, key, 2.82, .086, { pan, attack: .42, release: .73, from: key - .55,
            glide: .61, spread: 145, hold: 13, peak: 3200, cutoff: 930 });
          choirNote(out, at + .316, key - 12, 2.12, .047, { pan: -pan, attack: .3, peak: 1710, cutoff: 650 });
          this.fm(midi(key), at + .38, 1.62, { out, ratio: 3.015, index: 184, gain: .047, attack: .024 });
        });
        break;
      }
      case 'blip': this.tone(880, t, 0.05, { type: 'square', gain: 0.07 }); break;
      case 'next': this.tone(620, t, 0.035, { type: 'square', gain: 0.05 }); break;
      case 'choose': this.tone(660, t, 0.05, { type: 'square', gain: 0.07 }); this.tone(990, t + 0.05, 0.07, { type: 'square', gain: 0.07 }); break;
      case 'step': this.tone(r() > 0.5 ? 170 : 140, t, 0.08, { to: 62, gain: 0.1 }); this.noise(t, 0.07, { freq: 900, gain: 0.05 }); break;
      case 'door': this.tone(96, t, 0.22, { to: 48, gain: 0.4 }); this.noise(t, 0.12, { freq: 400, q: 0.6, gain: 0.25 }); this.tone(310, t + 0.05, 0.5, { type: 'sawtooth', to: 240, gain: 0.035, vib: 14, vibRate: 11 }); break;
      case 'switch': this.noise(t, 0.02, { type: 'highpass', freq: 2500, gain: 0.3 }); this.tone(120, t + 0.02, 0.5, { type: 'sawtooth', gain: 0.05 }); this.noise(t + 0.05, 0.25, { freq: 3800, q: 6, gain: 0.05 }); break;
      case 'roll': for (let i = 0; i < 9; i++) this.noise(t + i * 0.045 + r() * 0.02, 0.03, { freq: 1400 + r() * 2400, q: 3, gain: 0.16 * (1 - i / 12) }); break;
      case 'land': this.tone(210, t, 0.06, { to: 120, gain: 0.2 }); this.noise(t, 0.04, { freq: 2600, q: 2, gain: 0.14 }); break;
      case 'keep': this.tone(520, t, 0.04, { type: 'triangle', gain: 0.1 }); break;
      // A hit is the tape taking it: a burst of snow over something heavy.
      case 'hit': this.noise(t, 0.16, { type: 'highpass', freq: 1800, gain: 0.42 }); this.tone(130, t, 0.2, { to: 44, gain: 0.5 }); this.tone(2100, t, 0.05, { type: 'square', to: 600, gain: 0.07 }); break;
      case 'bighit': this.sfx('hit'); this.noise(t + 0.04, 0.4, { type: 'lowpass', freq: 500, to: 80, gain: 0.5 }); this.tone(70, t, 0.5, { to: 30, gain: 0.5 }); break;
      case 'hurt': this.tone(88, t, 0.32, { type: 'sawtooth', to: 40, gain: 0.3 }); this.noise(t, 0.3, { type: 'lowpass', freq: 900, to: 150, gain: 0.4 }); this.tone(1000, t + 0.2, 0.26, { type: 'sine', gain: 0.09 }); break;
      case 'guard': this.fm(1250, t, 0.22, { ratio: 3.51, index: 900, gain: 0.14 }); this.noise(t, 0.03, { type: 'highpass', freq: 4000, gain: 0.15 }); break;
      case 'mend': this.tone(midi(72), t, 0.16, { type: 'triangle', gain: 0.12 }); this.tone(midi(79), t + 0.11, 0.3, { type: 'triangle', gain: 0.12 }); break;
      case 'daze': this.fm(700, t, 0.4, { ratio: 1.41, index: 500, to: 380, gain: 0.12 }); break;
      case 'burn': this.noise(t, 0.5, { freq: 2600, to: 700, q: 0.8, gain: 0.16 }); for (let i = 0; i < 5; i++) this.noise(t + r() * 0.45, 0.012, { type: 'highpass', freq: 3000, gain: 0.2 }); break;
      case 'ok': this.tone(midi(69), t, 0.09, { type: 'square', gain: 0.06 }); this.tone(midi(76), t + 0.09, 0.16, { type: 'square', gain: 0.06 }); break;
      case 'no': this.tone(midi(58), t, 0.12, { type: 'square', gain: 0.06 }); this.tone(midi(52), t + 0.12, 0.24, { type: 'square', gain: 0.06 }); break;
      case 'good': this.fm(midi(81), t, 0.5, { ratio: 3, index: 300, gain: 0.1 }); this.fm(midi(88), t + 0.1, 0.6, { ratio: 3, index: 300, gain: 0.08 }); break;
      case 'spark': for (let i = 0; i < 4; i++) this.fm(midi(76 + i * 4), t + i * 0.07, 0.5, { ratio: 2.76, index: 400, gain: 0.08 }); break;
      // Something has gone from your head. A chord, coming apart.
      case 'mindloss': for (const [n, d] of [[62, 0], [65, -35], [68.5, 40]]) this.tone(midi(n), t, 1.1, { type: 'sawtooth', to: midi(n - 5), gain: 0.07, detune: d }); this.noise(t, 0.5, { type: 'highpass', freq: 3000, gain: 0.2 }); this.tone(55, t, 0.8, { to: 36, gain: 0.3 }); break;
      case 'mindgain': this.fm(midi(74), t, 0.9, { ratio: 2, index: 120, gain: 0.1 }); this.fm(midi(81), t + 0.16, 1.1, { ratio: 2, index: 120, gain: 0.09 }); break;
      case 'crack': this.noise(t, 0.05, { type: 'highpass', freq: 2200, gain: 0.4 }); this.fm(180, t, 0.5, { ratio: 1.07, index: 700, to: 70, gain: 0.2 }); break;
      case 'thunder': this.noise(t, 0.09, { type: 'highpass', freq: 1500, gain: 0.3 }); this.noise(t + 0.05, 2.6, { type: 'lowpass', freq: 380, to: 60, gain: 0.55, attack: 0.05 }); this.noise(t + 0.5, 1.8, { type: 'lowpass', freq: 160, to: 50, gain: 0.3, attack: 0.3 }); break;
      // The reveal: the storm, and under it a chord nobody should be able to sing.
      case 'reveal': this.sfx('thunder'); for (const [n, d] of [[38, 0], [44, 18], [51, -22], [57, 31], [62.5, 0]]) this.tone(midi(n), t, 1.5, { type: 'sawtooth', gain: 0.06, attack: 0.4, detune: d, vib: 3, vibRate: 0.7 + n * 0.01 }); this.fm(midi(86), t + 0.1, 1.2, { ratio: 1.5, index: 900, to: midi(80), gain: 0.05, attack: 0.3 }); break;
      case 'tear': this.noise(t, 0.12, { type: 'highpass', freq: 2500, gain: 0.3 }); this.tone(60, t, 0.1, { type: 'square', gain: 0.1 }); break;
      // A card is destroyed: the tape lets go, and for half a second the chord from the last fight is in the room.
      case 'rupture': this.noise(t, 0.07, { type: 'highpass', freq: 1800, gain: 0.34 }); this.noise(t + 0.04, 0.55, { type: 'lowpass', freq: 520, to: 70, gain: 0.4, attack: 0.03 }); for (const [n, d] of [[26, 0], [33, 14], [38, -19], [45, 23], [50.5, 0]]) this.tone(midi(n), t, 0.62, { type: 'sawtooth', to: midi(n - 3), gain: 0.065, attack: 0.03, detune: d }); this.fm(midi(86), t + 0.05, 0.4, { ratio: 1.5, index: 900, to: midi(74), gain: 0.05 }); break;
      case 'rupture-small': this.noise(t, 0.05, { type: 'highpass', freq: 2400, gain: 0.26 }); for (const [n, d] of [[38, -19], [45, 23], [50.5, 0]]) this.tone(midi(n), t, 0.34, { type: 'sawtooth', to: midi(n - 2), gain: 0.05, attack: 0.02, detune: d }); break;
      case 'loss': this.noise(t, 0.3, { type: 'highpass', freq: 1200, gain: 0.35 }); this.tone(1000, t + 0.28, 0.4, { gain: 0.12 }); break;
      case 'bell': for (let i = 0; i < 14; i++) { this.fm(1480, t + i * 0.055, 0.09, { ratio: 2.4, index: 1600, gain: 0.11 }); } this.fm(1480, t + 0.77, 0.7, { ratio: 2.4, index: 900, gain: 0.1 }); break;
      case 'pa': this.fm(midi(76), t, 0.5, { ratio: 2, index: 60, gain: 0.1 }); this.fm(midi(72), t + 0.35, 0.8, { ratio: 2, index: 60, gain: 0.1 }); break;
      case 'hum': this.tone(118, t, o.dur ?? 2.5, { type: 'sawtooth', gain: 0.05, attack: 0.6, vib: 2, vibRate: 0.4 }); this.fm(236, t, o.dur ?? 2.5, { ratio: 1.5, index: 30, indexTo: 400, gain: 0.07, attack: 1.2 }); break;
      // The egg goes off: a whine up, the floor dropping, and the room following it.
      case 'shock': this.tone(300, t, 0.7, { type: 'sawtooth', to: 4200, gain: 0.12, attack: 0.5 }); this.tone(90, t + 0.7, 1.6, { to: 24, gain: 0.7 }); this.noise(t + 0.7, 2.2, { type: 'lowpass', freq: 1800, to: 70, gain: 0.6 }); this.noise(t + 0.7, 0.2, { type: 'highpass', freq: 2000, gain: 0.5 }); for (let i = 0; i < 8; i++) this.noise(t + 0.9 + r() * 1.2, 0.05, { freq: 300 + r() * 1500, q: 2, gain: 0.25 }); break;
      case 'rewind': this.noise(t, 1.1, { freq: 500, to: 5200, q: 2.5, gain: 0.25, attack: 0.2 }); this.tone(180, t, 1.1, { type: 'sawtooth', to: 1400, gain: 0.05, attack: 0.2 }); this.noise(t + 1.1, 0.06, { type: 'highpass', freq: 1500, gain: 0.3 }); break;
      case 'insert':
        // Load during the approach. Never hold up a frame for a network request.
        this.staticReady ??= fetch(new URL('../assets/isometric/tape/tv-static.wav', import.meta.url))
          .then(response => response.arrayBuffer())
          .then(data => this.ctx.decodeAudioData(data))
          .then(buffer => { this.tvStatic = buffer; })
          .catch(() => { this.staticReady = null; });
        this.noise(t, 0.14, { freq: 1200, to: 430, gain: 0.26 });
        this.tone(165, t + 0.08, 0.44, { type: 'sawtooth', to: 88, attack: 0.09, gain: 0.055 });
        for (const dt of [0.12, 0.43, 0.51]) {
          this.noise(t + dt, 0.055, { freq: 830, q: 1.2, gain: 0.3 });
          this.tone(136, t + dt, 0.08, { to: 48, gain: 0.23 });
        }
        break;
      case 'signal': {
        // Keep the speaker hiss at full level until the picture comes back.
        // If the sample is unavailable, sustain the deck's own white noise.
        const source = this.ctx.createBufferSource(), level = this.ctx.createGain();
        source.buffer = this.tvStatic ?? this.white;
        source.loop = !this.tvStatic;
        level.gain.value = this.tvStatic ? 0.56 : 0.23;
        source.connect(level).connect(this.fx);
        const offset = o.offset ?? 0;
        // The tape cuts out partway through the sample. De-click just its last 5 ms.
        const remaining = staticSeconds - offset;
        level.gain.setValueAtTime(level.gain.value, t + Math.max(0, remaining - 0.005));
        level.gain.linearRampToValueAtTime(0, t + remaining);
        source.start(t, offset % source.buffer.duration, remaining);
        return source;
      }
      case 'eject': this.tone(140, t, 0.1, { to: 70, gain: 0.3 }); this.noise(t + 0.08, 0.5, { freq: 700, q: 1.5, gain: 0.12 }); this.tone(90, t + 0.6, 0.12, { to: 50, gain: 0.35 }); break;
      case 'splash': this.noise(t, 0.6, { freq: 1700, to: 500, q: 0.7, gain: 0.35 }); for (let i = 0; i < 5; i++) this.tone(500 + r() * 900, t + 0.1 + r() * 0.5, 0.06, { to: 1800, gain: 0.05 }); break;
      case 'fire': for (let i = 0; i < 14; i++) this.noise(t + r() * 1.4, 0.015, { type: 'highpass', freq: 2200, gain: 0.18 }); this.noise(t, 1.5, { type: 'lowpass', freq: 500, gain: 0.14, attack: 0.3 }); break;
      case 'forge': this.fm(520, t, 0.5, { ratio: 2.7, index: 1300, gain: 0.25 }); this.noise(t, 0.05, { type: 'highpass', freq: 3000, gain: 0.3 }); this.tone(74, t, 0.3, { to: 50, gain: 0.3 }); break;
      case 'crate': this.noise(t, 0.2, { freq: 600, q: 1.2, gain: 0.35 }); this.tone(150, t, 0.12, { to: 80, gain: 0.3 }); this.noise(t + 0.12, 0.1, { freq: 1900, q: 3, gain: 0.2 }); break;
      case 'heart': this.tone(58, t, 0.13, { to: 40, gain: 0.5 }); this.tone(52, t + 0.2, 0.15, { to: 36, gain: 0.4 }); break;
      case 'chalk': for (let i = 0; i < 4; i++) this.noise(t + i * 0.09, 0.07, { freq: 4200 + r() * 800, q: 9, gain: 0.08 }); break;
      case 'birds': for (let i = 0; i < 3 + Math.floor(r() * 3); i++) { const f = 2600 + r() * 1700, at = t + i * (0.09 + r() * 0.07); this.tone(f, at, 0.06, { to: f * (r() > 0.5 ? 1.35 : 0.75), gain: 0.03, out: this.amb }); } break;
      // The third night: a glance of the ordinary evening. A mower, birds, somebody's slow song from the gym, and then the tape again.
      case 'sun': { this.sfx('birds'); this.sfx('birds', { delay: 0.22 }); this.sfx('birds', { delay: 0.5 });
        for (const [n, at] of [[72, 0], [76, 0.02], [79, 0.04]]) this.tone(midi(n), t + at, 0.9, { type: 'triangle', gain: 0.045, attack: 0.05 });
        this.noise(t, 1.0, { type: 'lowpass', freq: 240, gain: 0.07, attack: 0.1 }); break; }
      case 'sunoff': this.noise(t, 0.05, { type: 'highpass', freq: 2800, gain: 0.3 }); this.tone(74, t, 0.5, { type: 'sawtooth', to: 42, gain: 0.16 }); break;
      case 'lure': this.tone(118, t, o.dur ?? 1.6, { type: 'sawtooth', gain: 0.07, attack: 0.3, vib: 3, vibRate: 0.7 }); this.fm(midi(84), t + 0.2, 1.2, { ratio: 2, index: 40, gain: 0.05 }); break;
      case 'gulp': this.tone(140, t, 0.5, { to: 38, gain: 0.5 }); this.noise(t + 0.05, 0.6, { type: 'lowpass', freq: 600, to: 90, gain: 0.4 }); this.tone(52, t + 0.5, 0.9, { type: 'sawtooth', to: 30, gain: 0.25 }); break;
      case 'crackle': for (let i = 0; i < 3 + Math.floor(r() * 4); i++) this.noise(t + i * 0.05 + r() * 0.03, 0.02 + r() * 0.04, { type: 'highpass', freq: 1800 + r() * 3000, gain: 0.16 + r() * 0.14 }); this.tone(58, t, 0.22, { type: 'square', gain: 0.05 }); break;
      case 'phone': for (let i = 0; i < 2; i++) for (let k = 0; k < 9; k++) this.fm(k % 2 ? 1320 : 1080, t + i * 0.9 + k * 0.045, 0.05, { ratio: 2.1, index: 500, gain: 0.07 }); break;
      case 'needle': this.noise(t, 0.4, { type: 'highpass', freq: 3600, gain: 0.08 }); for (const [n, at] of [[67, 0.4], [72, 0.75], [76, 1.1], [74, 1.6], [72, 2.0], [67, 2.5]]) this.fm(midi(n), t + at, 0.7, { ratio: 1, index: 30, gain: 0.07, attack: 0.05 }); break;
      default: break;
    }
  }

  // ------------------------------------------------------------ the mumble
  // Nobody says words. They say the shape of the sentence: how many syllables,
  // where it stops, whether it goes up at the end. Early talking games did it
  // to save disc space; here it is what the camcorder's microphone made of it.
  talk(who, text, { max = 16 } = {}) {
    this.hush();
    const v = voices[who];
    if (!this.on || !v) return 0;
    const c = this.ctx, plan = cadence(text, max), t0 = this.t + 0.03, r = this.rand;
    if (!plan.length) return 0;
    const g = c.createGain();
    g.gain.value = v.kind === 'whisper' ? 0.5 : 0.36;
    g.connect(this.voice);
    const nodes = [];
    let src;
    if (v.kind === 'whisper') { src = c.createBufferSource(); src.buffer = this.white; src.loop = true; }
    else {
      src = c.createOscillator();
      // A buzz with a narrow pulse sounds like a throat; a square sounds like a kazoo, which is right for some of them.
      src.type = v.kind === 'box' ? 'square' : 'sawtooth';
    }
    const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), mix = c.createGain(), amp = c.createGain(), lid = c.createBiquadFilter();
    f1.type = f2.type = 'bandpass'; f1.Q.value = v.kind === 'whisper' ? 5 : 7; f2.Q.value = v.kind === 'whisper' ? 7 : 9;
    lid.type = 'lowpass'; lid.frequency.value = v.kind === 'horn' ? 900 : 3600;
    amp.gain.value = 0.0001;
    src.connect(f1).connect(mix); src.connect(f2).connect(mix);
    mix.connect(lid).connect(amp).connect(g);
    let dry = null;
    mix.gain.value = v.kind === 'whisper' ? 1.0 : 1.5;
    if (v.kind !== 'whisper') { dry = c.createGain(); dry.gain.value = v.nasal ? 0.1 : 0.035; src.connect(dry).connect(lid); }
    let t = t0, said = 0;
    const count = plan.filter((s) => !s.rest).length, syl = 0.105 / v.pace;
    for (let i = 0; i < plan.length; i++) {
      const s = plan[i];
      if (s.rest) { t += s.rest / v.pace; continue; }
      const last = plan.slice(i + 1).find((x) => true);
      const ending = !last || last.rest >= 0.2, asks = ending && last?.ask;
      const [a, b] = vowels[s.v] ?? vowels.u, k = v.bright;
      const len = syl * (s.long ? 1.35 : 1) * (0.85 + r() * 0.3) * (ending ? 1.3 : 1);
      f1.frequency.setTargetAtTime(a * (0.92 + r() * 0.16), t, 0.012);
      f2.frequency.setTargetAtTime(b * k * (0.94 + r() * 0.12), t, 0.012);
      if (src.frequency) {
        // The tune of talking: a little random walk that falls at a full stop and lifts at a question.
        const fall = v.flat ? 0 : (said / Math.max(1, count)) * -2.2;
        const step = v.flat ? (r() - 0.5) * 0.5 : (r() - 0.5) * 4.5 + (s.shout ? 3 : 0);
        const f = v.pitch * Math.pow(2, (fall + step + (asks ? 5 : 0)) / 12);
        src.frequency.setValueAtTime(f, t);
        src.frequency.linearRampToValueAtTime(f * (asks ? 1.12 : ending ? 0.86 : 0.97), t + len);
      } else src.playbackRate.setValueAtTime(clamp(v.pitch / 170, 0.4, 1.6) * (0.9 + r() * 0.2), t);
      const peak = (s.shout ? 1.25 : 0.85 + r() * 0.3);
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(peak, t + 0.014);
      amp.gain.exponentialRampToValueAtTime(peak * 0.5, t + len * 0.7);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
      t += len + 0.012 / v.pace;
      said++;
    }
    src.start(t0); src.stop(t + 0.05);
    nodes.push(src);
    this.talking = { g, src, until: t };
    return t - t0;
  }
  hush() {
    const k = this.talking;
    if (!k) return;
    this.talking = null;
    if (k.until < this.t) return;
    k.g.gain.cancelScheduledValues(this.t);
    k.g.gain.setTargetAtTime(0, this.t, 0.015);
    try { k.src.stop(this.t + 0.08); } catch {}
  }

  // ------------------------------------------------------------ creatures
  // Each one arrives with a noise and hits with another. The palette is the
  // one horror games had around 2001 to 2005: pitched-down growls, radio
  // static, dry FM metal, and everything a little too loud for the mix.
  growl(t, { pitch = 60, dur = 0.8, rasp = 24, open = 600, gain = 0.3 } = {}) {
    const c = this.ctx, o = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * 1.15, t); o.frequency.exponentialRampToValueAtTime(pitch * 0.8, t + dur);
    am.type = 'square'; am.frequency.setValueAtTime(rasp, t); am.frequency.linearRampToValueAtTime(rasp * 0.7, t + dur);
    ag.gain.value = 0.5;
    f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(open * 0.5, t); f.frequency.linearRampToValueAtTime(open, t + dur * 0.4); f.frequency.linearRampToValueAtTime(open * 0.4, t + dur);
    this.env(g, t, dur * 0.25, dur * 0.75, gain);
    const vca = c.createGain(); vca.gain.value = 0.5;
    am.connect(ag).connect(vca.gain);
    o.connect(vca).connect(f).connect(g).connect(this.fx);
    o.start(t); am.start(t); o.stop(t + dur + 0.05); am.stop(t + dur + 0.05);
    this.noise(t, dur, { freq: open * 1.6, q: 1.2, gain: gain * 0.25, attack: dur * 0.3 });
  }
  whistle(t, dur = 0.5) { this.tone(2350, t, dur, { type: 'square', gain: 0.06, vib: 90, vibRate: 31 }); this.noise(t, dur, { freq: 2400, q: 12, gain: 0.12 }); }
  static_(t, dur = 0.6, gain = 0.25) { this.noise(t, dur, { type: 'highpass', freq: 1800, gain }); this.tone(5200, t, dur, { gain: gain * 0.1 }); }
  cry(id, strike = false) {
    if (!this.on) return;
    const t = this.t + 0.02, r = this.rand, g = (x) => (strike ? x * 0.9 : x);
    switch (id) {
      case 'duo': this.talk(strike ? 'wendy' : 'charity', strike ? 'ha ha ha!' : 'oh my god, look at her', { max: 6 }); break;
      case 'katz': case 'katzthing': this.growl(t, { pitch: strike ? 70 : 52, dur: strike ? 0.5 : 1.3, rasp: 19, open: 520, gain: 0.34 }); if (!strike) { this.noise(t + 0.2, 0.9, { freq: 300, to: 1200, q: 3, gain: 0.14 }); this.growl(t + 0.7, { pitch: 110, dur: 0.6, rasp: 31, open: 900, gain: 0.16 }); } break;
      case 'tv': case 'stuffhead-tv': this.static_(t, strike ? 0.3 : 0.9, 0.3); for (let i = 0; i < (strike ? 2 : 4); i++) this.tone(400 + r() * 1400, t + 0.1 + i * 0.13, 0.05, { type: 'square', gain: 0.07 }); break;
      case 'mirrorball': for (let i = 0; i < (strike ? 4 : 9); i++) this.fm(midi(84 + Math.floor(r() * 14)), t + i * 0.07, 0.6, { ratio: 3.01, index: 800, gain: g(0.07) }); break;
      case 'megaphone': this.tone(1900, t, strike ? 0.35 : 0.9, { type: 'sine', to: 2900, gain: 0.14, attack: 0.2, vib: 60, vibRate: 9 }); this.noise(t, 0.2, { freq: 1500, q: 4, gain: 0.2 }); break;
      case 'projector': this.noise(t, strike ? 0.2 : 1.0, { freq: 420, q: 5, gain: 0.16, attack: 0.2 }); this.tone(120, t, strike ? 0.2 : 1.0, { type: 'sawtooth', gain: 0.06 }); this.noise(t + (strike ? 0.05 : 0.8), 0.03, { type: 'highpass', freq: 1500, gain: 0.35 }); this.tone(190, t + (strike ? 0.08 : 0.83), 0.07, { to: 90, gain: 0.3 }); break;
      case 'chaperone': for (let i = 0; i < (strike ? 3 : 6); i++) this.tone(170 + r() * 160, t + i * 0.13, 0.11, { to: 420 + r() * 300, gain: 0.16 }); this.fm(1650, t + 0.5, 0.4, { ratio: 3.4, index: 1200, gain: 0.1 }); this.growl(t, { pitch: 82, dur: 0.9, rasp: 12, open: 380, gain: 0.14 }); break;
      case 'mammatus': this.sfx('thunder'); for (let i = 0; i < (strike ? 3 : 6); i++) { const at = 0.3 + r() * 1.2; this.fm(300 + r() * 900, t + at, 0.25, { ratio: 2.3 + r(), index: 900, gain: 0.12 }); this.tone(120, t + at, 0.08, { to: 60, gain: 0.2 }); } break;
      case 'goescia': this.fm(2100, t, 0.5, { ratio: 2.9, index: 1500, gain: 0.12 }); this.noise(t + 0.02, 0.12, { freq: 800, q: 2, gain: 0.2 }); break;
      case 'physed': this.whistle(t, strike ? 0.25 : 0.7); for (let i = 0; i < 4; i++) this.tone(150, t + 0.75 + i * (0.22 - i * 0.03), 0.09, { to: 70, gain: 0.3 - i * 0.05 }); break;
      case 'pictureday': this.tone(700, t, strike ? 0.25 : 0.8, { to: 6200, gain: 0.06, attack: 0.3 }); this.noise(t + (strike ? 0.25 : 0.8), 0.05, { type: 'highpass', freq: 2600, gain: 0.5 }); this.tone(1400, t + (strike ? 0.27 : 0.82), 0.03, { type: 'square', gain: 0.1 }); this.noise(t + (strike ? 0.3 : 0.86), 0.3, { freq: 900, q: 2, gain: 0.1 }); break;
      case 'lifeguard': this.whistle(t, 0.3); this.whistle(t + 0.38, strike ? 0.15 : 0.5); this.sfx('splash', { delay: 0.5 }); this.growl(t + 0.6, { pitch: 90, dur: 0.7, rasp: 9, open: 300, gain: 0.12 }); break;
      case 'mvp': this.noise(t, strike ? 0.5 : 1.4, { freq: 900, q: 0.6, gain: 0.25, attack: strike ? 0.1 : 0.6 }); this.noise(t, strike ? 0.5 : 1.4, { freq: 2400, q: 1.5, gain: 0.1, attack: strike ? 0.1 : 0.7 }); this.fm(880, t + (strike ? 0.1 : 0.9), 0.9, { ratio: 2.5, index: 1300, gain: 0.14 }); break;
      case 'concessions': for (let i = 0; i < (strike ? 8 : 20); i++) this.noise(t + r() * (strike ? 0.4 : 1.2), 0.012, { type: 'bandpass', freq: 1200 + r() * 2500, q: 3, gain: 0.3 }); this.fm(2000, t + (strike ? 0.4 : 1.2), 0.3, { ratio: 2.9, index: 1400, gain: 0.1 }); break;
      case 'promqueen': { const tune = [76, 79, 84, 83, 79, 76, 72]; tune.slice(0, strike ? 3 : 7).forEach((n, i) => this.fm(midi(n), t + i * 0.17, 0.5, { ratio: 4, index: 250, gain: 0.09, detune: -30 })); this.noise(t + 0.4, 1.2, { freq: 3000, q: 0.5, gain: 0.07, attack: 0.5 }); break; }
      case 'usher': this.noise(t, strike ? 0.5 : 1.3, { freq: 5200, q: 1.5, gain: 0.16, attack: 0.3 }); this.tone(55, t, strike ? 0.6 : 1.8, { type: 'sawtooth', gain: 0.16, attack: 0.5 }); this.tone(82.5, t, strike ? 0.6 : 1.8, { type: 'sawtooth', gain: 0.1, attack: 0.5 }); this.noise(t + (strike ? 0.1 : 1.2), 0.02, { type: 'highpass', freq: 2000, gain: 0.4 }); break;
      // The third night.
      case 'hold': for (let i = 0; i < (strike ? 1 : 2); i++) for (let k = 0; k < 9; k++) this.fm(k % 2 ? 1320 : 1080, t + i * 0.8 + k * 0.045, 0.05, { ratio: 2.1, index: 500, gain: 0.08 }); this.tone(350, t + (strike ? 0.45 : 1.6), 0.6, { gain: 0.06 }); this.tone(440, t + (strike ? 0.45 : 1.6), 0.6, { gain: 0.06 }); break;
      case 'tardy': for (let i = 0; i < (strike ? 3 : 8); i++) this.noise(t + i * 0.22, 0.02, { type: 'highpass', freq: i % 2 ? 3200 : 2500, gain: 0.3 }); this.fm(1480, t + (strike ? 0.66 : 1.8), 0.5, { ratio: 2.4, index: 1600, gain: 0.12 }); break;
      case 'substitute': for (let i = 0; i < (strike ? 2 : 5); i++) this.noise(t + i * 0.12, 0.08, { freq: 4300 + r() * 700, q: 9, gain: 0.1 }); this.noise(t + (strike ? 0.25 : 0.7), 0.16, { freq: 1200, q: 1.2, gain: 0.3 }); this.growl(t + (strike ? 0.3 : 0.8), { pitch: 150, dur: strike ? 0.3 : 0.8, rasp: 23, open: 900, gain: 0.2 }); break;
      case 'principal': this.growl(t, { pitch: strike ? 46 : 34, dur: strike ? 0.7 : 2.2, rasp: 13, open: 380, gain: 0.42 }); for (let i = 0; i < (strike ? 3 : 7); i++) { const at = t + 0.1 + r() * (strike ? 0.5 : 1.8); this.noise(at, 0.07, { freq: 300 + r() * 300, q: 1.5, gain: 0.3 }); this.tone(90, at, 0.08, { to: 50, gain: 0.3 }); } this.tone(118, t, strike ? 0.6 : 2.2, { type: 'sawtooth', gain: 0.05, vib: 3, vibRate: 0.7 }); break;
      case 'infinite': for (const [n, d] of [[26, 0], [33, 14], [38, -19], [45, 23], [50.5, 0]]) this.tone(midi(n), t, strike ? 0.9 : 3.4, { type: 'sawtooth', gain: 0.07, attack: strike ? 0.08 : 1.3, detune: d, vib: 2, vibRate: 0.3 + n * 0.01 }); if (!strike) { this.sfx('thunder'); this.noise(t + 0.4, 2.8, { freq: 180, to: 2600, q: 1.2, gain: 0.09, attack: 1.9 }); } break;
      default: this.growl(t, { pitch: 64, dur: strike ? 0.4 : 0.9 }); this.static_(t, 0.3, 0.12);
    }
  }
  strike(id) { this.cry(id, true); }

  // ------------------------------------------------------------ beds
  // Things that go on underneath: hiss, a room's hum, the static near danger.
  bed(name, make) {
    if (this.beds[name]) return this.beds[name];
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.connect(this.amb);
    make(g);
    return (this.beds[name] = g);
  }
  level_(name, v, glide = 0.4) { const b = this.beds[name]; if (b) b.gain.setTargetAtTime(v, this.t, glide); }
  start() {
    const c = this.ctx, loop = (g, type, freq, q, rate = 1) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.white; s.loop = true; s.playbackRate.value = rate; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g); s.start(); return f; };
    this.bed('hiss', (g) => loop(g, 'highpass', 3200, 0.3));
    this.bed('wind', (g) => { const f = loop(g, 'bandpass', 260, 1.4, 0.6), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.09; lg.gain.value = 130; l.connect(lg).connect(f.frequency); l.start(); });
    this.bed('buzz', (g) => { for (const [f, a] of [[120, 0.5], [240, 0.25], [360, 0.2], [3840, 0.05]]) { const o = c.createOscillator(), og = c.createGain(); o.type = f > 1000 ? 'sine' : 'sawtooth'; o.frequency.value = f; og.gain.value = a; o.connect(og).connect(g); o.start(); } });
    this.bed('static', (g) => { loop(g, 'bandpass', 2700, 0.8); const o = c.createOscillator(), og = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.frequency.value = 1900; og.gain.value = 0.12; l.frequency.value = 0.31; lg.gain.value = 500; l.connect(lg).connect(o.frequency); o.connect(og).connect(g); o.start(); l.start(); });
    this.bed('egg', (g) => { for (const [f, d] of [[55, 0], [110, 7], [164.8, -9]]) { const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; og.gain.value = 0.3; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; o.connect(lp).connect(og).connect(g); o.start(); } });
    this.level_('hiss', 0.012, 1);
    this.started = true;
  }
  // The place: 'day' has birds and no wind; 'night' has wind and the dark; lit rooms buzz.
  place({ day = false, lit = false, danger = 0, egg = 0 } = {}) {
    if (!this.started) return;
    this.level_('wind', day ? 0 : 0.22, 1.5);
    this.level_('buzz', lit ? (day ? 0.012 : 0.03) : 0, 0.15);
    this.level_('static', clamp((danger - 0.25) * 0.22, 0, 0.16), 0.5);
    this.level_('egg', egg * 0.25, 0.3);
    this.level_('hiss', day ? 0.006 : 0.012 + danger * 0.02, 1);
    if (this.wow) this.wow.gain.setTargetAtTime(day ? 0.0004 : 0.0011 + danger * 0.0015, this.t, 0.5);
    this.day = day;
  }

  // ------------------------------------------------------------ music
  // Light, and never the same twice: each theme is a few rules and a clock.
  // tick() is called a few times a second and writes the next slice of notes.
  music(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this.step = 0;
    this.next = this.t + 0.15;
    this.mus.gain.cancelScheduledValues(this.t);
    this.mus.gain.setValueAtTime(0.0001, this.t);
    this.mus.gain.linearRampToValueAtTime(this.musLevel(theme), this.t + 1.2);
  }
  musLevel(theme) { return { day: 0.75, night: 0.95, camp: 0.85, fight: 0.7, boss: 0.75, title: 1 }[theme] ?? 0.8; }
  duck(on) { if (this.theme) this.mus.gain.setTargetAtTime(this.musLevel(this.theme) * (on ? 0.45 : 1), this.t, 0.12); }
  ep(n, t, dur, vel = 0.2, out = this.mus) { this.fm(midi(n), t, dur, { ratio: 1, index: midi(n) * 0.9 * vel * 3, indexTo: 1, gain: vel, out }); this.tone(midi(n) * 2.003, t, dur * 0.4, { gain: vel * 0.15, out }); }
  box(n, t, vel = 0.14) { this.fm(midi(n), t, 1.4, { ratio: 5.02, index: 180, indexTo: 1, gain: vel, out: this.mus }); }
  pad(notes, t, dur, vel = 0.05, cut = 700) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.mus);
    for (const n of notes) for (const d of [-9, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + 0.1); }
  }
  kick(t, vel = 0.5) { this.tone(140, t, 0.2, { to: 38, gain: vel, out: this.mus }); }
  hat(t, vel = 0.08) { this.noise(t, 0.04, { type: 'highpass', freq: 5000, gain: vel, out: this.mus }); }
  snare(t, vel = 0.2) { this.noise(t, 0.14, { freq: 1700, q: 0.7, gain: vel, out: this.mus }); this.tone(190, t, 0.08, { to: 120, gain: vel * 0.6, out: this.mus }); }
  tick() {
    if (!this.on || !this.theme) return;
    const r = this.rand;
    while (this.next < this.t + 0.4) {
      const t = this.next, i = this.step++;
      switch (this.theme) {
        // The slow dance, from the gym, through two walls: mostly bass and the ghost of a chord.
        case 'day': {
          const beat = 60 / 72 / 2, bar = Math.floor(i / 8) % 4, k = i % 8;
          const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 55, 59, 64]], ch = chords[bar];
          if (k === 0) { this.pad(ch.map((n) => n), t, beat * 8.2, 0.035, 520); this.tone(midi(ch[0] - 12), t, beat * 3.5, { type: 'triangle', gain: 0.16, out: this.mus }); }
          if (k === 5) this.tone(midi(ch[0] - 12), t, beat * 2, { type: 'triangle', gain: 0.1, out: this.mus });
          if (k % 4 === 0) this.kick(t, 0.16);
          if (k % 4 === 2) this.snare(t, 0.035);
          if (k % 2 === 1 || r() < 0.3) this.ep(ch[Math.floor(r() * 4)] + 12, t, beat * 2.5, 0.05);
          if (i % 23 === 11) this.sfx('birds');
          this.next += beat;
          break;
        }
        // The school at night: a held low fifth, and something picking out a tune it only half knows.
        case 'night': {
          const beat = 0.62;
          if (i % 16 === 0) this.pad(i % 32 ? [38, 45, 50] : [38, 45, 53], t, beat * 17, 0.05, 420);
          const scale = [62, 65, 67, 69, 72, 74, 77], want = [0, 2, 4, 3, 1, 5, 2, 0][Math.floor(i / 2) % 8];
          if (i % 2 === 0 && r() < 0.42) this.box(scale[(want + (r() < 0.2 ? 1 : 0)) % 7] + (r() < 0.15 ? 12 : 0), t, 0.09 + r() * 0.05);
          if (i % 32 === 21) this.box(63, t, 0.07);
          if (i % 48 === 40) this.noise(t, 2.5, { freq: 300, to: 1400, q: 4, gain: 0.03, attack: 2.2, out: this.mus });
          this.next += beat;
          break;
        }
        // Detention Hall, after: warmer, slower, two chords taking turns.
        case 'camp': {
          const beat = 0.5, bar = Math.floor(i / 8) % 2, ch = bar ? [53, 57, 60, 64] : [57, 60, 64, 67];
          if (i % 8 === 0) { this.pad(ch, t, beat * 8.4, 0.03, 600); this.ep(ch[0] - 12, t, beat * 6, 0.1); }
          if ([2, 3, 5, 6].includes(i % 8) && r() < 0.6) this.ep(ch[(i * 3) % 4] + 12, t, beat * 3, 0.06);
          this.next += beat;
          break;
        }
        // A fight: something with a pulse.
        case 'fight': case 'boss': {
          const boss = this.theme === 'boss', beat = 60 / (boss ? 132 : 112) / 2, k = i % 16;
          const line = boss ? [38, 38, 50, 38, 44, 38, 49, 38, 38, 38, 50, 38, 45, 44, 41, 39] : [38, 0, 38, 41, 0, 38, 0, 44, 38, 0, 38, 41, 0, 43, 41, 0];
          if (line[k]) this.tone(midi(line[k]), t, beat * 0.9, { type: 'sawtooth', gain: 0.11, out: this.mus });
          if (k % 4 === 0) this.kick(t, 0.4);
          if (k % 8 === 4) this.snare(t, 0.16);
          if (k % 2 === 1) this.hat(t, 0.05);
          if (k === 0 && Math.floor(i / 16) % 2 === 1) this.pad(boss ? [62, 68, 71] : [62, 65, 68], t, beat * 14, 0.03, 900);
          if (boss && k % 8 === 6) this.fm(midi(86), t, 0.3, { ratio: 1.5, index: 600, gain: 0.03, out: this.mus });
          this.next += beat;
          break;
        }
        // Before anything is said: a low fifth that will not resolve, a pulse coming up under it, and four notes of the slow song, slightly wrong. Then it holds its breath and starts again.
        case 'title': {
          const beat = 0.5, k = i % 64, bar = Math.floor(k / 16);
          if (k % 16 === 0) this.pad(bar === 3 ? [38, 44, 50] : bar === 2 ? [38, 45, 51] : [38, 45, 50], t, beat * 17.5, 0.055, 300 + bar * 110);
          if (k % 32 === 0) this.tone(midi(26), t, beat * 31, { type: 'sine', gain: 0.22, attack: 3, out: this.mus });
          if (k % 4 === 0 && k < 62) { this.kick(t, 0.09 + bar * 0.075); this.kick(t + 0.24, 0.05 + bar * 0.05); }
          const tune = bar === 2 ? [74, 77, 81, 82] : [74, 77, 81, 80], at = [8, 10, 12, 15].indexOf(k % 16);
          if (at >= 0 && bar < 3) this.box(tune[at] - (bar === 1 ? 12 : 0), t, 0.1 + at * 0.012);
          if (bar === 3 && [2, 6, 9, 11, 13, 14].includes(k % 16)) this.box([86, 85, 86, 85, 86, 87][[2, 6, 9, 11, 13, 14].indexOf(k % 16)], t, 0.06);
          if (k === 40) this.noise(t, beat * 22, { freq: 300, to: 2400, q: 3, gain: 0.05, attack: beat * 21, out: this.mus });
          if (k === 48) this.pad([74, 75, 81], t, beat * 15, 0.03, 1900);
          if (k === 62) { this.tone(196, t, 0.5, { type: 'sawtooth', to: 36, gain: 0.12, out: this.mus }); this.noise(t, 0.06, { type: 'highpass', freq: 2600, gain: 0.2, out: this.mus }); }
          if (k % 16 === 5 && r() < 0.35) this.fm(midi(62), t, 1.8, { ratio: 2, index: 40, gain: 0.03, out: this.mus });
          this.next += beat;
          break;
        }
        default: this.next += 0.5;
      }
    }
  }
}

// ---------------------------------------------------------------- the one the game uses
let live = null, timer = 0;
const saved = () => { try { return JSON.parse(localStorage.getItem('hell-prom.experiments.tape-1.sound')) ?? {}; } catch { return {}; } };
export const prefs = { on: true, volume: 1, ...(globalThis.localStorage ? saved() : {}) };
const store = () => { try { localStorage.setItem('hell-prom.experiments.tape-1.sound', JSON.stringify(prefs)); } catch {} };
// Browsers only let sound start from a click or a key, so this is called from both.
export function unlock() {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AC) return null;
  if (!live) {
    live = new Sound(new AC());
    live.volume(prefs.volume);
    live.mute(!prefs.on);
    live.start();
    timer = setInterval(() => live.tick(), 120);
    globalThis.__sound = live;
  }
  if (live.ctx.state === 'suspended') live.ctx.resume();
  return live;
}
const call = (name) => (...a) => { if (live && live.ctx.state === 'running') return live[name](...a); };
export const sound = {
  sfx: call('sfx'), talk: call('talk'), hush: call('hush'), cry: call('cry'), strike: call('strike'), music: (theme) => { pending.theme = theme; call('music')(theme); },
  place: (p) => { Object.assign(pending.place, p); call('place')(pending.place); }, duck: call('duck'),
  sun: (on) => call('sfx')(on ? 'sun' : 'sunoff'),
  // Whether sound is actually running yet. A browser may let it start with the page, or may wait for a click or a key.
  get awake() { return !!live && live.ctx.state === 'running'; },
  async wake() {
    const s = unlock();
    if (!s) return false;
    await Promise.race([s.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 350))]);
    if (s.ctx.state === 'running' && !started) { started = true; s.music(pending.theme); s.place(pending.place); }
    return s.ctx.state === 'running';
  },
  get on() { return prefs.on; },
  toggle() { prefs.on = !prefs.on; store(); live?.mute(!prefs.on); return prefs.on; },
  volume(v) { prefs.volume = clamp(v, 0, 1); store(); live?.volume(prefs.volume); },
};
// Whatever was asked for before the first click is applied at the first click.
const pending = { theme: null, place: {} };
let started = false;
if (globalThis.addEventListener) {
  const go = () => { const s = unlock(); if (s && !started) { started = true; s.music(pending.theme); s.place(pending.place); } };
  addEventListener('pointerdown', go, true);
  addEventListener('keydown', go, true);
}
