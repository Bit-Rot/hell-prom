import { framing } from '../isometric/camera.mjs';
import { defaults, ease, timing } from './tuning.mjs';

const clamp = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);

export function entrance(elapsed, p = defaults) {
  const starts = timing(p);
  return {
    camera: clamp(elapsed / p.cameraMs),
    room: clamp((elapsed - starts.room) / p.popMs),
    subjects: clamp((elapsed - starts.subjects) / p.moveMs),
    dialogue: clamp((elapsed - starts.dialogue) / p.dialogueMs),
  };
}

// Lift once, then accelerate below the HUD without braking at the screen edge.
export function parkOffset(t, distance, rise) {
  const peak = 0.42;
  if (t <= peak) return rise * (1 - (1 - t / peak) ** 2);
  return rise - (rise + distance) * ((t - peak) / (1 - peak)) ** 2;
}

// Overlap the end of the throw with the trip into the socket. Both blends
// have zero slope at their endpoints, so the die never stops in the tray.
export function rollPath(t, auto) {
  const roll = auto ? Math.min(1, t / 0.78) : t;
  return {
    roll,
    travel: smooth(Math.min(1, roll / 0.86)),
    slot: auto ? smooth(clamp((t - 0.55) / 0.45)) : 0,
  };
}

// A quadratic Bezier with the control point displaced from the midpoint
// along the camera's ground direction. Positive bends bring the actor closer.
export function arc(out, start, end, toward, bend, t) {
  return out.lerpVectors(start, end, t).addScaledVector(toward, 4 * t * (1 - t) * bend);
}

export function dialogueScale(t, p = defaults) {
  const apex = p.apex / 100;
  const extra = p.overshoot / 100;
  return t < apex
    ? (1 + extra) * ease(p.dialogueEase, t / apex)
    : 1 + extra * (1 - smooth((t - apex) / (1 - apex)));
}

// One rise, then accelerate all the way into the floor. Compensate for
// height on both horizontal axes, limiting the spread near zero height.
export function squash(time, p = defaults) {
  const t = clamp(time);
  const peak = p.peak / 100;
  const extra = p.stretch / 100;
  const height =
    t < peak
      ? 1 + extra * ease(p.riseEase, t / peak)
      : (1 + extra) * (1 - ease(p.fallEase, (t - peak) / (1 - peak)));
  return [height, 1 / Math.sqrt(Math.max(0.8, height))];
}

// A shuffled rank within a fixed window, independent of floor generation
// and the seeded dice sequence. Reverse the same choreography on return.
export function stagger(parts, random = Math.random, p = defaults) {
  const spread = p.staggerPercent / 100;
  const ordered = [...parts];
  for (let i = ordered.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }
  return ordered.map((part, i) => ({
    part,
    delay: ordered.length === 1 ? 0 : (spread * i) / (ordered.length - 1),
    duration: ordered.length === 1 ? 1 : 1 - spread,
  }));
}

export function scenery(models, subject, markers, p = defaults) {
  const props = [];
  const rooms = [];
  for (const { model } of models.values()) {
    for (const child of model.children) {
      if (child === subject) continue;
      if (child.name === 'shell') rooms.push(child);
      else props.push(child);
    }
  }
  const pins = new Map();
  for (const { node, prop } of markers) {
    // Travel may rebuild a room before its old markers are dismissed.
    if (prop && props.includes(prop)) pins.set(prop, node);
    else props.push(node);
  }
  const first = stagger(props, Math.random, p);
  const second = stagger(rooms, Math.random, p);
  const split = p.propsPercent / 100;
  for (const entry of [...first, ...second]) {
    if (entry.part.isObject3D) entry.original = entry.part.scale.clone();
  }
  function apply(schedule, t) {
    for (const { part, delay, duration, original } of schedule) {
      const [height, width] = squash(t >= 1 ? 1 : (t - delay) / duration, p);
      if (original) {
        part.scale.set(width, height, width).multiply(original);
        // The floor and contact shadows are already horizontal at impact.
        part.visible = height > 0;
      }
      const pin = original ? pins.get(part) : part;
      if (pin) pin.style.scale = width + ' ' + height;
    }
  }
  return (time) => {
    apply(first, time / split);
    apply(second, first.length ? (time - split) / (1 - split) : time);
  };
}

// Place both ground pivots on the plane through the look target, using
// fractions of the visible frustum. Resizing never changes the game position.
export function composition(w, h, combat = false) {
  const portrait = (combat || w < 680) && h >= w;
  const span = 2 * Math.tan((17 * Math.PI) / 180) * framing(1, w / h, 1).dist;
  const width = (span * w) / h;
  // In a fight, leave room for intent above the enemy and the two
  // health/status rows below the feet, clear of the hand and dice.
  const baseline = combat ? Math.min(0.412, 0.5 - 42 / h) : portrait ? 0.705 : 0.64;
  const top = combat
    ? Math.min(0.225, (96 + Math.min(54, h * 0.052)) / h)
    : portrait
      ? 0.45
      : Math.min(0.21, 96 / h);
  const maxHeight = combat ? (baseline - top) * span : Infinity;
  const scale = Math.min(span / 6.4, width / (portrait ? 5.7 : 9.2));
  return {
    baseline,
    maxHeight,
    offset: width * (combat ? 0.24 : portrait ? 0.275 : 0.337),
    // Keep the 2.15-unit player within 80% of the available height.
    scale: Math.min(scale, maxHeight / 2.7),
    maxWidth: width * (portrait ? 0.37 : 0.245),
  };
}
