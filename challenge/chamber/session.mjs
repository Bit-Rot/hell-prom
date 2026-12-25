import { step } from '../run.mjs?v=66';
import { beginFight } from '../combat.mjs?v=66';
import { roll } from '../dice.mjs?v=66';
import { features, fresh, room, launch } from './scenarios.mjs';
import { edit } from './edit.mjs';
import { snapshot } from './storage.mjs';

export function initial(original, copy = false) {
  if (copy && original.status === 'playing') return snapshot(structuredClone(original), 'copy');
  return snapshot(fresh());
}
// The game owns the active run. The chamber stores immutable before-images and
// an independent restart point. Transient UI state never enters a game save.
export class Session {
  constructor(value, checkpoint = { value }) {
    this.value = value;
    this.history = [];
    this.checkpoint = checkpoint;
  }
  change(value, checkpoint = this.checkpoint) {
    this.history.push({ value: this.value, checkpoint: this.checkpoint });
    if (this.history.length > 64) this.history.shift();
    this.value = value;
    this.checkpoint = checkpoint;
  }
  load(value) {
    this.change(value, { value });
  }
  undo() {
    const previous = this.history.pop();
    if (previous) Object.assign(this, previous);
  }
  modify(cmd, v) {
    this.change(snapshot(edit(this.value.run, cmd, v), this.value.mode));
  }
  launch(id, base = this.value.run) {
    const run = launch(base, id);
    rearm(run);
    const value = snapshot(run);
    this.change(value, { value, id, base });
  }
  // Called only after a real action has committed, never during a cancelled walk.
  commit(old, next, action) {
    if (this.value.run === next) return next;
    const mode = this.value.mode;
    if (mode === 'room') {
      if (next.act !== old.act && next.status === 'playing') next = room(next);
      rearm(next);
    }
    const value = snapshot(next, mode);
    const started = !old.pending && (next.pending || Object.hasOwn(features, action.type));
    this.change(value, started ? { value, base: old, action } : this.checkpoint);
    return next;
  }
  retry(seed) {
    const { value, base, id, action } = this.checkpoint;
    if (!seed) return this.change(value);
    const r = structuredClone(base ?? value.run);
    r.settings.seed = seed;
    if (id) return this.launch(id, r);
    if (action) {
      const next = step(r, action);
      if (value.mode === 'room') rearm(next);
      const result = snapshot(next, value.mode);
      return this.change(result, { value: result, base: r, action });
    }
    const p = r.pending;
    if (p?.type === 'fight') beginFight(r, p.kind, p.foes ?? [p.foe]);
    else if (p?.type === 'check' && p.dice) {
      p.slots = {};
      p.frozen = [];
      delete p.dice;
      roll(r);
    }
    this.load(snapshot(r, value.mode));
  }
}
function rearm(r) {
  if (r.status !== 'playing' || r.pending || r.current !== 0) return;
  Object.assign(r.rooms[0], features);
  delete r.rooms[0].attempt;
}
