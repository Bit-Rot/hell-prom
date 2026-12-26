// Keep the two pickups' rhythms and acoustic signatures under the widening saws.
import { saw, chord } from './saws.mjs';
import { hallway } from './tape-cues.mjs';

const hz = n => 440 * 2 ** ((n - 69) / 12);

export const cues = [
  {
    id: 'C1', title: 'Second Wind (Supersaw)', mood: 'Restorative', duration: 3.18, gain: 0.9336,
    play(s, t) {
      // The second heartbeat opens the chord. Its swell crests on the high A.
      const out = hallway(s, .165, .26);
      for (const [dt, level] of [[0, .38], [.166, .26], [.68, .27], [.846, .17]]) {
        s.tone(104, t + dt, .29, { to: 49, gain: level, out });
        s.noise(t + dt, .22, { type: 'lowpass', freq: 375, gain: .24, out });
      }
      chord(s, t + .67, [50, 57, 66, 73], 2.33, .17, {
        glide: .67, attack: .68, sustain: .72, release: .56,
        spread: 280, hold: 21, peak: 1540, cutoff: 420,
      });
      for (const [dt, n] of [[.165, 69], [.43, 76], [.68, 78], [.85, 73], [1.19, 80], [1.36, 81]]) {
        const high = n === 81;
        saw(s, t + dt, n, high ? 1.63 : .86, .149, {
          from: n - .5, glide: high ? .164 : .069, attack: .021,
          spread: high ? 144 : 103, hold: 17, sustain: .55, release: high ? .64 : .82,
          peak: high ? 3800 : 2860, cutoff: 880,
        });
        s.tone(hz(n + 12), t + dt + .02, .59, { gain: .041, out });
      }
    },
  },
  {
    id: 'C2', title: 'Lost and Found (Supersaw)', mood: 'Haunted', duration: 6.12, gain: 0.8988,
    play(s, t) {
      // A cold saw drone sags under the hand-wound music box. Each metal
      // attack leaves an octave-lower chorus, longer as the mechanism slows.
      const out = hallway(s, .32, .34, 2510);
      for (const [dt, from, n, rise, len, gain] of [[.18, 46.2, 45, 1.27, 3.71, .129], [.61, 53, 52, .94, 3.43, .085]]) {
        saw(s, t + dt, n, len, gain, {
          from, glide: len * .86, attack: rise, sustain: .59, release: .37,
          spread: 124, hold: 28, peak: 604, cutoff: 155, width: .81,
        });
      }
      for (const [dt, n, v] of [[0, 74, .15], [.185, 81, .132], [.39, 77, .12], [.83, 86, .13],
        [1.12, 85, .071], [1.66, 74, .114], [2.37, 72, .094], [3.22, 69, .084]]) {
        s.fm(hz(n), t + dt, 1.98, { ratio: 5.02, index: 218, indexTo: 1, gain: v * .74, out });
        s.noise(t + dt, .043, { freq: 4520, q: 8, gain: .06, out });
        saw(s, t + dt, n - 12, 1.05 + dt * .29, v * .81, {
          from: n - 11.35, glide: .135 + dt * .09, attack: .052 + dt * .044,
          spread: 193, hold: 29, sustain: .46, release: .69, peak: 2180, cutoff: 405,
        });
      }
      for (const [dt, from, to] of [[2.38, 800, 320], [3.19, 1250, 2400]]) {
        s.noise(t + dt, 1.19, { freq: from, to, q: 7, attack: .373, gain: .236, out });
      }
      s.fm(hz(81), t + 3.74, 1.61, { ratio: 5.02, index: 122, to: hz(69), gain: .053, out });
      saw(s, t + 3.74, 57, 2.23, .078, {
        from: 69, glide: 1.61, attack: .57, spread: 235, hold: 34,
        sustain: .73, release: .38, peak: 1510, cutoff: 298,
      });
    },
  },
];
