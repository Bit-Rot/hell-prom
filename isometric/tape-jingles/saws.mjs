// Original Hell Prom pickup auditions. Pass a Tape Sound and an AudioContext time.
// Center and four stereo pairs. Each pair closes in pitch as it opens in space.
const hz = note => 440 * 2 ** ((note - 69) / 12);
const pairs = [[.08, .21], [-.29, .49], [.58, .74], [-1, 1]];
const curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(3.1 * (i / 1024 - 1)));

function saw(sound, t, key, seconds, gain, {
  from = key, glide = .055, spread = 92, hold = 14, pan = 0, width = 1,
  attack = .015, sustain = .64, release = .49, peak = 3400, cutoff = 740, q = .6,
} = {}) {
  const c = sound.ctx, stop = t + seconds, lock = t + Math.min(glide, seconds * .9);
  const bus = c.createWaveShaper(), tone = c.createBiquadFilter(), amp = c.createGain();
  bus.curve = curve;
  tone.type = 'lowpass';
  tone.Q.value = q;
  tone.frequency.setValueAtTime(Math.max(180, peak * .25), t);
  tone.frequency.exponentialRampToValueAtTime(peak, t + attack);
  tone.frequency.exponentialRampToValueAtTime(cutoff, stop);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(gain * sustain, t + Math.max(attack + .001, seconds * (1 - release)));
  amp.gain.exponentialRampToValueAtTime(.0001, stop);
  bus.connect(tone).connect(amp).connect(sound.fx);

  function voice(deviation, position) {
    const osc = c.createOscillator(), mix = c.createGain(), field = c.createStereoPanner();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hz(from + deviation * spread / 100), t);
    osc.frequency.exponentialRampToValueAtTime(hz(key + deviation * hold / 100), lock);
    const edge = (1 - Math.abs(pan)) * position * width;
    field.pan.setValueAtTime(pan + edge * .08, t);
    field.pan.linearRampToValueAtTime(pan + edge, lock);
    mix.gain.value = deviation ? .19 : .29;
    osc.connect(mix).connect(field).connect(bus);
    osc.start(t); osc.stop(stop);
  }
  voice(0, 0);
  for (const [d, p] of pairs) { voice(d, p); voice(-d, -p); }
}

function chord(s, t, keys, length, gain, opts, strum = 0) {
  keys.forEach((key, i) => saw(s, t + i * strum, key, length, gain / Math.sqrt(keys.length), opts));
}
function hit(s, t, gain = .22) {
  s.tone(158, t, .57, { to: 47, gain, attack: .008 });
  s.noise(t, .18, { freq: 2900, to: 560, q: .8, gain: gain * .38 });
}

export const cues = [
  {
    id: 'A1', title: 'Lucky Charm', mood: 'Joyful', duration: 1.32, gain: 1.4174,
    play(s, t) {
      // Quick bouncing major sixth, with the last bead ringing above the chord.
      [64, 71, 68, 76].forEach((k, i) => {
        const at = t + [0, .079, .157, .265][i];
        saw(s, at, k, .26, .153, { from: k - 2, glide: .029, attack: .007, release: .78,
          pan: (i % 2 ? 1 : -1) * .42, peak: 5200, cutoff: 1700, spread: 150, hold: 9 });
      });
      chord(s, t + .375, [59, 68, 73, 83], .82, .175,
        { attack: .01, from: 72, glide: .04, release: .79, peak: 4950, cutoff: 1450, hold: 8 }, .016);
      s.tone(hz(95), t + .438, .68, { gain: .069 });
    },
  },
  {
    id: 'A2', title: 'Do Not Play', mood: 'Eerie dissonance', duration: 4.38, gain: 0.7882,
    play(s, t) {
      // Outward bends settle a semitone apart. The deck snaps shut twice.
      const creep = { glide: 2.36, attack: 1.93, release: .12, sustain: .98, spread: 480, hold: 31, peak: 2750, cutoff: 350 };
      saw(s, t, 40, 2.63, .169, { ...creep, from: 30, peak: 1180 });
      saw(s, t, 64, 2.63, .089, { ...creep, from: 74, pan: -.35 });
      saw(s, t, 65, 2.63, .082, { ...creep, from: 51, pan: .35 });
      s.noise(t, 2.61, { attack: 2.38, freq: 400, to: 5100, gain: .17 });
      for (const [at, pan, k] of [[2.62, -.49, 54], [2.83, .49, 53]]) {
        saw(s, t + at, k, .12, .178, { pan, attack: .004, from: k + 11, glide: .056, q: 3 });
      }
      hit(s, t + 3.13);
      saw(s, t + 3.13, 32, 1.12, .179, { from: 45, glide: .31, spread: 650, hold: 44, peak: 1320, cutoff: 145 });
    },
  },
  {
    id: 'A3', title: 'Hall Pass', mood: 'Funky', duration: 2.54, gain: 0.6200,
    play(s, t) {
      const step = .128;
      // Clipped brass answers the bass on the offbeats.
      for (const [beat, key] of [[0, 41], [2, 53], [5, 44], [6, 46], [9, 39], [11, 40], [12, 41]]) {
        saw(s, t + beat * step, key, beat === 12 ? .78 : .24, .168,
          { from: key - 1, glide: .036, peak: 1420, cutoff: 160, q: 4, width: .53, attack: .011 });
      }
      for (const [beat, notes] of [[1, [60, 65, 68]], [4, [63, 67, 70]], [8, [62, 67, 72]], [12, [63, 68, 72, 79]]]) {
        chord(s, t + step * beat, notes, beat === 12 ? .84 : .185, .153,
          { attack: .027, release: .36, peak: 2800, q: 2.8, spread: 214, hold: 16 }, .008);
      }
      for (const b of [0, 7, 12]) hit(s, t + step * b, .135);
      for (const b of [3, 10]) s.noise(t + step * b, .13, { freq: 4300, gain: .14 });
    },
  },
  {
    id: 'A4', title: 'Glass Choir', mood: 'Haunted wonder', duration: 5.94, gain: 1.1254,
    play(s, t) {
      // A soft held pedal, a canon across the speakers and a luminous ninth.
      saw(s, t, 50, 5.64, .105, { from: 38, glide: 1.14, spread: 510, attack: .67, sustain: .72, peak: 950, cutoff: 330 });
      [69, 77, 76, 81, 88].forEach((key, i) => {
        const at = t + [0, .62, 1.36, 1.94, 2.85][i], pan = i % 2 ? -.48 : .48;
        saw(s, at, key, 2.82, .086, { pan, attack: .42, release: .73, from: key - .55,
          glide: .61, spread: 145, hold: 13, peak: 3200, cutoff: 930 });
        saw(s, at + .316, key - 12, 2.12, .047, { pan: -pan, attack: .3, peak: 1710, cutoff: 650 });
        s.fm(hz(key), at + .38, 1.62, { ratio: 3.015, index: 184, gain: .047, attack: .024 });
      });
    },
  },
  {
    id: 'A5', title: 'Red Hand', mood: 'Horror sting', duration: 3.26, gain: 0.6974,
    play(s, t) {
      const rip = { attack: .006, release: .23, spread: 720, hold: 65, peak: 4240, cutoff: 730, q: 2 };
      hit(s, t, .29);
      // A shriek, three skipping frames, then a hard pull down into the sub.
      saw(s, t, 82, .69, .143, { ...rip, from: 51, glide: .49, pan: -.3 });
      saw(s, t, 69, .69, .13, { ...rip, from: 79, glide: .53, pan: .3 });
      for (const j of [0, 1, 2]) {
        saw(s, t + .73 + j * .112, 58 - j * 3, .082, .166, { ...rip, glide: .044, from: 66, pan: (j - 1) * .65 });
      }
      hit(s, t + 1.18, .32);
      saw(s, t + 1.18, 30, 1.97, .193, { ...rip, attack: .032, release: .47, peak: 2200, cutoff: 144, from: 56, glide: 1.31 });
      saw(s, t + 1.18, 36, 1.82, .092, { ...rip, from: 49, glide: .94, peak: 1350, cutoff: 200 });
    },
  },
  {
    id: 'A6', title: 'Grand Entrance', mood: 'Triumphant', duration: 4.85, gain: 1.0101,
    play(s, t) {
      // Three short calls in open fifths lead into a broad suspended resolution.
      const brass = { attack: .049, spread: 280, hold: 19, glide: .102, peak: 3140, cutoff: 800, release: .32, sustain: .84 };
      for (const [at, k, len] of [[0, 47, .43], [.48, 54, .29], [.8, 59, .59]]) {
        hit(s, t + at, .17);
        chord(s, t + at, [k, k + 7, k + 12], len, .17, { ...brass, from: k - 2 }, .012);
      }
      chord(s, t + 1.5, [42, 54, 59, 73], .8, .155, brass, .021);
      hit(s, t + 2.26);
      s.noise(t + 2.26, 1.8, { type: 'highpass', freq: 3500, gain: .087 });
      chord(s, t + 2.26, [47, 54, 63, 71, 78], 2.19, .182, { ...brass, attack: .107, release: .61 }, .054);
    },
  },
  {
    id: 'A7', title: 'Signal Leak', mood: 'Alien', duration: 2.09, gain: 1.3595,
    play(s, t) {
      // Two interleaving transmissions home in on the same carrier.
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1, k = 73 + side * (8 - i) * 1.65;
        saw(s, t + i * .104, k, .148, .124, { from: k - side * 8, glide: .068, attack: .009, pan: side * .61,
          peak: 3270, cutoff: 1450, q: 5.6, spread: 370, hold: 28 });
      }
      chord(s, t + .875, [49, 73, 79.5], 1.07, .14, { from: 67, attack: .07, glide: .24, spread: 410, hold: 36,
        release: .68, peak: 2870, cutoff: 356, q: 6 });
    },
  },
  {
    id: 'A8', title: 'After Prom', mood: 'Bittersweet', duration: 6.74, gain: 1.1252,
    play(s, t) {
      const pad = { attack: .17, glide: .22, peak: 1740, cutoff: 530, spread: 224, hold: 19, release: .49 };
      for (const [i, bass, keys] of [[0, 45, [60, 64, 71]], [1, 41, [57, 64, 69]], [2, 48, [55, 64, 74]]]) {
        const at = t + i * 1.27;
        chord(s, at, keys, i === 2 ? 3.58 : 1.92, .105, pad, .026);
        saw(s, at, bass, 1.62, .115, { ...pad, attack: .054, peak: 660, cutoff: 190, width: .52 });
      }
      for (const [at, k, len] of [[.17, 76, .52], [.62, 71, .65], [1.53, 72, 1.15], [2.76, 67, 1], [3.49, 74, 2.5]]) {
        saw(s, t + at, k, len, .095, { attack: .059, peak: 2310, cutoff: 680, glide: .098, from: k - 1, hold: 11, release: .63 });
        saw(s, t + at + .397, k, len, .038, { ...pad, pan: -.6 });
      }
    },
  },
  {
    id: 'A9', title: 'The Last Exit', mood: 'Dread to relief', duration: 8.62, gain: 0.7870,
    play(s, t) {
      // Distant warning pulses under a three-octave rise. Cut to silence,
      // then land a half-step higher with a bright sixth and a bell.
      for (const at of [0, .29, 1.19, 1.48, 2.21, 2.5, 3.11, 3.4]) {
        hit(s, t + at, .21);
        saw(s, t + at, 38, .34, .109, { from: 47, glide: .098, peak: 790, cutoff: 175, spread: 294 });
      }
      saw(s, t, 74, 4.18, .18, { attack: 3.75, sustain: 1, release: .044, from: 38,
        glide: 3.76, spread: 635, hold: 62, peak: 3930, cutoff: 1900 });
      saw(s, t + .56, 68, 3.61, .087, { from: 32, attack: 3.125, sustain: .97, release: .06, glide: 3.14,
        spread: 526, hold: 49, peak: 2710, cutoff: 1370 });
      s.noise(t + 2.2, 1.95, { attack: 1.75, type: 'highpass', freq: 2900, gain: .115 });
      hit(s, t + 4.48);
      chord(s, t + 4.48, [39, 46, 58, 67, 72, 75], 3.68, .17, { glide: .26, attack: .126,
        sustain: .73, release: .77, spread: 276, hold: 16, peak: 2970, cutoff: 570 }, .044);
      s.fm(hz(87), t + 4.77, 3.35, { ratio: 2.01, index: 323, gain: .098 });
    },
  },
];

export { saw, chord };
