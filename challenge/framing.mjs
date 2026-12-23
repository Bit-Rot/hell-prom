import { framing } from '../isometric/camera.mjs';

export const enterMs = 560;
export const returnMs = 440;
const clamp = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);

// Compress, wind up, strike the floor and rebound once. The last pinch
// folds flat things (floorboards and shadows) out of sight as well.
const beats = [
  [0, 1, 1],
  [0.17, 0.76, 1.12],
  [0.39, 1.24, 0.88],
  [0.7, 0.055, 1.18],
  [0.82, 0.22, 0.92],
  [1, 0, 0],
];
export function squash(time) {
  const t = clamp(time);
  if (t === 1) return [0, 0];
  const i = beats.findIndex(([at]) => at >= t);
  if (!i) return [1, 1];
  const [start, h, w] = beats[i - 1];
  const [end, height, width] = beats[i];
  const u = (t - start) / (end - start);
  const weight = i === 3 ? u * u : smooth(u);
  return [h + (height - h) * weight, w + (width - w) * weight];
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
  const parts = [];
  for (const { model } of models.values()) {
    for (const child of model.children) {
      if (child !== subject) parts.push(child);
    }
  }
  const schedule = stagger([...parts, ...markers.map((m) => m.node)]);
  for (const entry of schedule) if (entry.part.isObject3D) entry.original = entry.part.scale.clone();
  return (time) => {
    for (const { part, delay, duration, original } of schedule) {
      const [height, width] = squash((time - delay) / duration);
      if (part.isObject3D) {
        part.scale.set(width, height, width).multiply(original);
        part.visible = height > 0;
      } else {
        part.style.scale = width + ' ' + height;
      }
    }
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
