import { framing } from '../isometric/camera.mjs';

export const popMs = 560;
const moveStart = popMs * 0.8;
const moveMs = 400;
const dialogueMs = 260;
export const enterMs = moveStart + moveMs + dialogueMs;
export const returnMs = 440;
const clamp = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);

export function entrance(elapsed) {
  return {
    room: clamp(elapsed / popMs),
    subjects: clamp((elapsed - moveStart) / moveMs),
    dialogue: clamp((elapsed - moveStart - moveMs) / dialogueMs),
  };
}

// A quadratic Bezier with the control point displaced from the midpoint
// along the camera's ground direction. Positive bends bring the actor closer.
export function arc(out, start, end, toward, bend, t) {
  return out.lerpVectors(start, end, t).addScaledVector(toward, 4 * t * (1 - t) * bend);
}

export function dialogueScale(t) {
  const apex = 0.68;
  return t < apex ? 1.12 * (1 - (1 - t / apex) ** 2) : 1 + 0.12 * (1 - smooth((t - apex) / (1 - apex)));
}

// One rise, then accelerate all the way into the floor. Compensate for
// height on both horizontal axes, limiting the spread near zero height.
export function squash(time) {
  const t = clamp(time);
  const peak = 0.6;
  const height = t < peak ? 1 + 0.22 * smooth(t / peak) : 1.22 * (1 - ((t - peak) / (1 - peak)) ** 2);
  return [height, 1 / Math.sqrt(Math.max(0.8, height))];
}

// A shuffled rank within a fixed window, independent of floor generation
// and the seeded dice sequence. Reverse the same choreography on return.
export function stagger(parts, random = Math.random) {
  const ordered = [...parts];
  for (let i = ordered.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }
  return ordered.map((part, i) => ({
    part,
    delay: ordered.length === 1 ? 0 : (0.37 * i) / (ordered.length - 1),
    duration: ordered.length === 1 ? 1 : 0.63,
  }));
}

export function scenery(models, subject, markers) {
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
  const first = stagger(props);
  const second = stagger(rooms);
  for (const entry of [...first, ...second]) {
    if (entry.part.isObject3D) entry.original = entry.part.scale.clone();
  }
  function apply(schedule, t) {
    for (const { part, delay, duration, original } of schedule) {
      const [height, width] = squash(t >= 1 ? 1 : (t - delay) / duration);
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
    apply(first, time * 2);
    apply(second, first.length ? time * 2 - 1 : time);
  };
}

// Place both ground pivots on the plane through the look target, using
// fractions of the visible frustum. Resizing never changes the game position.
export function composition(w, h) {
  const portrait = w < 680 && h >= w;
  const span = 2 * Math.tan((17 * Math.PI) / 180) * framing(1, w / h, 1).dist;
  const width = (span * w) / h;
  const scale = Math.min(span / 6.4, width / (portrait ? 5.7 : 9.2));
  return {
    baseline: portrait ? 0.705 : 0.64,
    offset: width * (portrait ? 0.275 : 0.337),
    scale,
    maxWidth: width * (portrait ? 0.37 : 0.245),
  };
}
