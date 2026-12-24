import { squash } from './framing.mjs?v=2';
import { defaults } from './tuning.mjs?v=2';
import { loadSweep } from './sweep.mjs?v=3';

export async function loadEnvironment() {
  const brush = await loadSweep();
  return {
    prepare: brush.prepare,
    begin: (context) => beginTransition(brush, context),
    sweep: brush.sweep,
  };
}

// Choose once per interaction. The same instance receives 0 -> 1 on
// entry, stays at 1 during the encounter and receives 1 -> 0 on return.
export function beginTransition(effect, { models, subject, markers, ...context }) {
  const parts = [];
  for (const { model } of models.values()) {
    for (const child of model.children) {
      if (child !== subject && child.visible) parts.push(child);
    }
  }
  return effect.begin({ ...context, subject, parts, markers: [...markers] });
}

// A shuffled rank within a fixed window, independent of floor generation
// and the seeded dice sequence. Reverse the same choreography on return.
export function stagger(parts, random = Math.random, p = defaults) {
  const spread = (p.staggerPercent ?? 37) / 100;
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

function beginPop({ parts, markers, tuning: p = defaults }) {
  const props = parts.filter((part) => part.name !== 'shell');
  const rooms = parts.filter((part) => part.name === 'shell');
  const pins = new Map();
  for (const { node, prop } of markers) {
    // Travel may rebuild a room before its old markers are dismissed.
    if (prop && props.includes(prop)) pins.set(prop, node);
    else props.push(node);
  }
  const first = stagger(props, Math.random, p);
  const second = stagger(rooms, Math.random, p);
  const split = (p.propsPercent ?? 50) / 100;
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
  function update(time) {
    apply(first, time / split);
    apply(second, first.length ? (time - split) / (1 - split) : time);
  }
  return { apply: update, dispose: () => update(0) };
}

export const staggeredPop = { begin: beginPop };
