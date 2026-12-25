// Share the footsteps' unlocked context and short noise buffer. Each contact
// gets one transient, even when a sweep hits two enemies at once.
export function hitSound(steps, { heavy, lethal, blocked }, beat) {
  const ctx = steps.ctx;
  if (!steps.enabled || !ctx || ctx.state !== 'running') return;
  const at = ctx.currentTime;
  const pitch = (1 + beat * 0.065) * (0.96 + Math.random() * 0.08);

  function envelope(node, start, duration, volume) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    node.connect(gain).connect(ctx.destination);
  }
  function tone(high, low, duration, volume, delay = 0) {
    const osc = ctx.createOscillator();
    const start = at + delay;
    osc.frequency.setValueAtTime(high * pitch, start);
    osc.frequency.exponentialRampToValueAtTime(low * pitch, start + duration * 0.68);
    envelope(osc, start, duration, volume);
    osc.start(start);
    osc.stop(start + duration);
  }
  function snap(hz, speed, volume, delay = 0) {
    const grit = ctx.createBufferSource();
    grit.buffer = steps.noise;
    grit.playbackRate.value = speed * pitch;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    grit.connect(filter);
    envelope(filter, at + delay, 0.1 / speed, volume);
    grit.start(at + delay);
  }
  if (blocked) {
    snap(4400, 1.6, 0.34);
    tone(1780, 1550, 0.2, 0.09);
    tone(2860, 2740, 0.13, 0.055);
    tone(460, 290, 0.08, 0.16);
    return;
  }
  // A high crack, a descending punch and a low, slightly late floor hit.
  snap(2800, 1.4, 0.42);
  snap(870, heavy ? 0.48 : 0.8, 0.56, 0.009);
  tone(heavy ? 270 : 360, 74, 0.095, 0.26);
  tone(132, heavy ? 39 : 58, heavy ? 0.36 : 0.21, heavy ? 0.43 : 0.32, 0.013);
  if (lethal) {
    snap(1230, 0.32, 0.48, 0.093);
    tone(192, 35, 0.46, 0.32, 0.102);
  }
}
