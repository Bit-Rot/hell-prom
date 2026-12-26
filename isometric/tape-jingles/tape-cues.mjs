// Nine alternate pickups for the Tape experiment. All offsets are in seconds.
// Each cue plays on the existing Sound.fx bus, through its normal tape deck.
const hz = n => 440 * 2 ** ((n - 69) / 12);

// A dry center and two finite reflections off the hallway walls.
function hallway(s, spacing, amount, cutoff = 2850) {
  const c = s.ctx, input = c.createGain(), dull = c.createBiquadFilter();
  input.connect(s.fx);
  dull.frequency.value = cutoff;
  input.connect(dull);
  for (const side of [-1, 1]) {
    const pan = c.createStereoPanner(), delay = c.createDelay(), gain = c.createGain();
    pan.pan.value = 0.78 * side;
    delay.delayTime.value = spacing * (side < 0 ? 1 : 1.85);
    gain.gain.value = amount * (side < 0 ? 1 : 0.64);
    dull.connect(delay).connect(gain).connect(pan).connect(s.fx);
  }
  return input;
}

// Reshape one of the game's plucked tones into a held, bowed or reversed note.
function swell(s, out, at, note, endNote, len, rise, level, type = 'triangle') {
  const g = s.tone(hz(note), at, len, { type, to: hz(endNote), gain: level, out });
  g.gain.cancelScheduledValues(at);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(level, at + rise);
  g.gain.linearRampToValueAtTime(0, at + len);
}

export const cues = [
  {
    id: 'B1', title: 'Lucky Break', mood: 'Playful', duration: 1.35, gain: 1.1889,
    play(s, t) {
      // Two tumbling dice land in time with the square-wave menu chime.
      const out = hallway(s, 0.068, 0.19);
      for (const [dt, pitch] of [[0, 240], [0.054, 302], [0.095, 199]]) {
        s.noise(t + dt, 0.052, { freq: pitch * 11, q: 3, gain: 0.19, out });
        s.tone(pitch, t + dt, 0.09, { to: 104, gain: 0.22, out });
      }
      for (const [dt, n, len] of [[0.075, 71, 0.15], [0.154, 78, 0.18], [0.241, 75, 0.14], [0.35, 83, 0.38]]) {
        s.tone(hz(n), t + dt, len, { type: 'square', gain: 0.085, out });
        s.tone(hz(n - 12), t + dt, len * 1.36, { type: 'triangle', gain: 0.15, out });
      }
      s.fm(hz(90), t + 0.395, 0.72, { ratio: 2.76, index: 410, gain: 0.09, out });
      s.tone(hz(47), t + 0.35, 0.62, { gain: 0.2, out });
    },
  },
  {
    id: 'B2', title: 'Final Bell', mood: 'Triumphant', duration: 2.15, gain: 1.0355,
    play(s, t) {
      // The electric school bell stops rattling and becomes a precise PA chime.
      const out = hallway(s, 0.122, 0.24);
      for (let i = 0; i < 5; i++) s.fm(1480, t + i * 0.044, 0.108, { ratio: 2.4, index: 1520, gain: 0.085, out });
      for (const [dt, n] of [[0.21, 74], [0.318, 73], [0.49, 78], [0.65, 81], [0.67, 86]]) {
        s.fm(hz(n), t + dt, dt < 0.5 ? 0.55 : 1.12, { ratio: 2, index: 215, indexTo: 2, gain: 0.142, out });
      }
      for (const n of [50, 57, 66]) swell(s, out, t + 0.52, n, n, 0.92, 0.13, 0.058);
    },
  },
  {
    id: 'B3', title: 'Tracking Lock', mood: 'Mechanical', duration: 2.62, gain: 0.6126,
    play(s, t) {
      // Reed switch, winding tape, three slowing capstan ticks and a clean lock.
      const out = hallway(s, 0.061, 0.21, 1950);
      s.noise(t, 0.068, { type: 'highpass', freq: 2150, gain: 0.25, out });
      s.tone(144, t, 0.17, { to: 72, gain: 0.31, out });
      s.noise(t + 0.026, 0.83, { freq: 620, to: 4100, q: 2.8, gain: 0.21, attack: 0.66, out });
      swell(s, out, t + 0.02, 38, 78, 0.76, 0.61, 0.055, 'sawtooth');
      for (const dt of [0.61, 0.703, 0.858]) {
        s.noise(t + dt, 0.055, { freq: 1600, gain: 0.19, out });
        s.tone(167, t + dt, 0.104, { to: 76, gain: 0.26, out });
      }
      for (const [dt, n] of [[0.928, 61], [1.025, 68], [1.082, 75]]) {
        s.fm(hz(n), t + dt, 1.23, { ratio: 1.5, index: 310, indexTo: 8, gain: 0.18, out });
      }
      swell(s, out, t + 0.86, 38, 37, 1.15, 0.09, 0.143, 'sine');
    },
  },
  {
    id: 'B4', title: 'Second Wind', mood: 'Restorative', duration: 3.18, gain: 0.9775,
    play(s, t) {
      // The heartbeat becomes the pulse of the triangle-wave healing sound.
      const out = hallway(s, 0.165, 0.26);
      for (const [dt, level] of [[0, 0.38], [0.166, 0.26], [0.68, 0.27], [0.846, 0.17]]) {
        s.tone(104, t + dt, 0.29, { to: 49, gain: level, out });
        s.noise(t + dt, 0.22, { type: 'lowpass', freq: 375, gain: 0.24, out });
      }
      for (const [dt, n] of [[0.165, 69], [0.43, 76], [0.68, 78], [0.85, 73], [1.19, 80], [1.36, 81]]) {
        s.tone(hz(n), t + dt, 1.23, { type: 'triangle', attack: 0.021, gain: 0.132, out });
        s.tone(hz(n + 12), t + dt + 0.02, 0.59, { gain: 0.039, out });
      }
      for (const n of [50, 57, 66, 73]) swell(s, out, t + 0.67, n, n, 2.05, 0.68, 0.047, 'sine');
    },
  },
  {
    id: 'B5', title: 'Unknown Caller', mood: 'Unsettling', duration: 3.56, gain: 0.8520,
    play(s, t) {
      // The game's two phone pitches twist out of tune, then ring in reverse.
      const out = hallway(s, 0.23, 0.29, 1920);
      for (const [at, count] of [[0, 7], [0.58, 4]]) {
        for (let i = 0; i < count; i++) {
          const pitch = (i % 2 ? 1320 : 1080) * (at ? 0.82 - i * 0.085 : 1);
          s.fm(pitch, t + at + i * 0.05, 0.135, { ratio: 2.1, index: 490, gain: 0.098, out });
        }
      }
      for (const n of [49, 55, 62]) swell(s, out, t + 0.68, n - 7, n, 0.82, 0.782, 0.056);
      s.noise(t + 1.44, 0.13, { type: 'highpass', freq: 2950, gain: 0.18, out });
      for (const n of [62, 63.2, 81]) s.fm(hz(n), t + 1.48, 1.52, { ratio: 1.41, index: 360, indexTo: 25, gain: 0.091, out });
      s.tone(162, t + 1.48, 0.85, { to: 41, gain: 0.26, out });
    },
  },
  {
    id: 'B6', title: 'Master Key', mood: 'Heroic', duration: 4.06, gain: 0.8052,
    play(s, t) {
      // Each hammer blow rings at a new pitch. The final one sheds sparks.
      const out = hallway(s, 0.144, 0.25);
      for (const [dt, n] of [[0, 54], [0.29, 61], [0.433, 64], [0.87, 68]]) {
        s.noise(t + dt, 0.127, { type: 'highpass', freq: 3240, gain: 0.195, out });
        s.fm(hz(n + 12), t + dt, 0.94, { ratio: 2.7, index: 1140, indexTo: 95, gain: 0.13, out });
        s.tone(hz(n - 12), t + dt, 0.72, { type: 'triangle', gain: 0.24, out });
      }
      for (const [i, n] of [73, 78, 80, 85, 88, 92].entries()) {
        s.fm(hz(n), t + 0.9 + i * 0.082, 1.42, { ratio: 2.76, index: 355, gain: 0.095 - i * 0.008, out });
      }
      for (const n of [42, 49, 57, 68]) swell(s, out, t + 0.83, n, n, 2.28, 0.053, 0.053);
      s.fm(hz(90), t + 1.65, 1.96, { ratio: 3.51, index: 253, gain: 0.048, out });
    },
  },
  {
    id: 'B7', title: 'Yearbook Photo', mood: 'Nostalgic', duration: 4.82, gain: 0.7653,
    play(s, t) {
      // The needle catches. A few beats of the gym's slow dance come through.
      const out = hallway(s, 0.203, 0.19, 1350);
      s.noise(t, 0.22, { type: 'highpass', freq: 3550, gain: 0.19, out });
      for (const dt of [0.038, 0.087, 0.12]) s.noise(t + dt, 0.017, { freq: 2720, gain: 0.21, out });
      for (const [at, bass, notes] of [[0.14, 39, [55, 62, 65]], [1.19, 43, [58, 62, 69]], [2.26, 46, [57, 62, 65, 72]]]) {
        s.tone(hz(bass), t + at, 1.73, { type: 'triangle', gain: 0.192, out });
        notes.forEach((n, i) => s.ep(n, t + at + i * 0.034, 1.97, 0.088, out));
        s.noise(t + at + 0.52, 0.35, { freq: 1650, q: 0.72, gain: 0.071, out });
      }
      for (const [dt, n] of [[0.4, 74], [0.675, 77], [1.06, 75], [1.19, 74], [1.98, 69], [2.26, 72], [2.79, 77]]) {
        s.ep(n, t + dt, 1.5, 0.116, out);
      }
    },
  },
  {
    id: 'B8', title: 'Blackout', mood: 'Horror', duration: 5.45, gain: 0.5841,
    play(s, t) {
      // The reveal's storm rolls upward first. After the lightning, two tones
      // pull away from each other like the chord in the mind-loss effect.
      const out = hallway(s, 0.264, 0.245, 970);
      s.noise(t, 0.98, { type: 'lowpass', freq: 125, to: 2100, attack: 0.831, gain: 0.45, out });
      for (const [n, dt] of [[70, 0], [77, 0.247], [76.6, 0.516]]) {
        s.fm(hz(n), t + dt, 0.89, { ratio: 1.51, index: 575, gain: 0.1, out });
      }
      s.noise(t + 0.89, 0.23, { type: 'highpass', freq: 1530, gain: 0.246, out });
      s.noise(t + 0.92, 2.92, { type: 'lowpass', freq: 490, to: 92, gain: 0.61, attack: 0.055, out });
      s.tone(131, t + 0.9, 1.2, { to: 35, gain: 0.388, out });
      for (const [n, end] of [[39, 38], [45, 44], [51, 52], [62, 65]]) {
        swell(s, out, t + 0.89, n, end, 3.16, 0.113, 0.049, 'triangle');
      }
      s.fm(hz(76), t + 1.04, 2.33, { ratio: 3.09, index: 863, to: hz(64), gain: 0.106, out });
      s.fm(hz(82), t + 2.59, 2.14, { ratio: 1.5, index: 610, indexTo: 16, gain: 0.067, out });
    },
  },
  {
    id: 'B9', title: 'Lost and Found', mood: 'Haunted', duration: 6.12, gain: 0.9842,
    play(s, t) {
      // A night music box winds down over the vending machine hum. A breath
      // through the dialogue vowel filters answers the last two notes.
      const out = hallway(s, 0.32, 0.34, 2510);
      for (const [dt, n, v] of [[0, 74, 0.15], [0.185, 81, 0.132], [0.39, 77, 0.12], [0.83, 86, 0.13],
        [1.12, 85, 0.071], [1.66, 74, 0.114], [2.37, 72, 0.094], [3.22, 69, 0.084]]) {
        s.fm(hz(n), t + dt, 1.98, { ratio: 5.02, index: 218, indexTo: 1, gain: v, out });
        s.noise(t + dt, 0.043, { freq: 4520, q: 8, gain: 0.06, out });
      }
      swell(s, out, t + 0.18, 46.2, 45, 3.71, 1.27, 0.088, 'sine');
      swell(s, out, t + 0.61, 53, 52, 3.43, 0.94, 0.046, 'triangle');
      for (const [dt, from, to] of [[2.38, 800, 320], [3.19, 1250, 2400]]) {
        s.noise(t + dt, 1.19, { freq: from, to, q: 7, attack: 0.373, gain: 0.236, out });
      }
      s.fm(hz(81), t + 3.74, 1.61, { ratio: 5.02, index: 122, to: hz(69), gain: 0.053, out });
    },
  },
];

export { hallway };
