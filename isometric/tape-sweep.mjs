// Share Challenge's world-space mask, without its encounter camera or staging.
import { loadSweep } from '../challenge/sweep.mjs';
import { point, doorPoint, unit } from './rooms.mjs';
import { state, u, TV_SNOW } from './tape.mjs';

const tuning = { brushSize: 5, sweepWidth: 2, snowWidth: 3.2 };
const duration = { 'level-out': 650, 'level-in': 850 };
const revealSpeed = 2 * unit; // Two map cells per second, even in the long hallway.
const seed = { value: 0 };
let brush;

export function transitionFor(prev, game, action, fromTitle) {
  // The Music Room puzzle has its own signal cut, including on the return.
  if (prev?.visit || game.visit) return;
  if (game.run.status === 'dead' || prev?.run.status === 'dead') return;
  if (!prev || fromTitle) return { kind: 'level-in' };
  // The rewind back to the lobby ends on a hard cut. A sanity loss can
  // send the party home while the expedition itself is still 'playing'.
  if (action === 'restart' && game.layouts[game.w.layout].hub && !prev.layouts[prev.w.layout].hub) return;
  // Both Detention and the first floor use the west layout.
  if (action === 'next-floor' || prev.s.seed !== game.s.seed || prev.w.layout !== game.w.layout ||
      prev.layouts[prev.w.layout].hub !== game.layouts[game.w.layout].hub) {
    return { kind: 'level-in', exit: true };
  }
  if (!['enter', 'scout', 'move'].includes(action)) return;
  const rooms = Object.keys(game.school).filter(id => game.known(id) && !prev.known(id));
  if (rooms.length) return { kind: 'reveal', rooms };
}

function field(stage, effect, kind, id) {
  const g = stage.game, room = g.school[id], center = point(room);
  const reveal = kind === 'reveal';
  const parts = reveal ? stage.world.children.filter(o => o.userData.tapeRoom === id) : [stage.world];
  const marks = stage.marks.filter(({ el }) =>
    !reveal || (el.dataset.room ?? el.dataset.from ?? g.current) === id);
  let origin = center;
  if (kind === 'level-out') {
    const lead = state.figures.find(f => f.follow === stage.party[0]);
    origin = lead?.model.position ?? stage.party[0]?.position ?? center;
  }
  if (reveal) {
    // Take the exact threshold used on this walk, including offset corridor
    // doors. Scouting can uncover several rooms without a walk.
    const door = g.travel?.find(step => step.exit?.to === id)?.exit ??
      g.doors.find(d => d.to === id && d.from === g.current) ?? g.doors.find(d => d.to === id);
    if (door) origin = doorPoint(g.school[door.from], door);
  }
  for (const part of parts) effect.prepare(part);
  return effect.sweep({
    parts, markers: marks.map(({ el }) => ({ node: el })), origin, tuning, manageVisibility: false, linear: reveal,
    room: { center, width: room.rect[2] * unit, depth: room.rect[3] * unit },
  });
}

// Keep the previous frame until the arriving cast can share the room mask.
export async function sweep(stage, kind, ids = [stage.game.current]) {
  stage.preparingSweep = true;
  let effect;
  try {
    brush ??= loadSweep({ glsl: TV_SNOW, resolution: u.tRes, seed }).catch(error => {
      console.warn('Unable to load the transition brush', error);
      brush = null;
    });
    [effect] = await Promise.all([brush, ...stage.world.children.map(o => o.userData.ready)]);
  } finally {
    stage.preparingSweep = false;
  }
  if (!effect) return stage.invalidate();
  // Scouting can reveal several rooms at once. Each advances at the same
  // speed and stops independently once its trailing edge clears the room.
  const fields = ids.map(id => {
    const mask = field(stage, effect, kind, id);
    const ms = kind === 'reveal' ? 1000 * mask.extent / revealSpeed : duration[kind];
    mask.apply(kind === 'level-out' ? 0 : 1);
    return { mask, ms };
  });
  const total = Math.max(...fields.map(f => f.ms));
  stage.canvas.dataset.sweep = kind;
  let elapsed = 0, last;
  try {
    await new Promise(resolve => {
      stage.advanceSweep = now => {
        // Don't skip the entire reveal while the first shaders compile.
        elapsed += Math.max(0, Math.min(now - (last ?? now), 100));
        last = now;
        seed.value = Math.floor(now * 60 / 1000);
        for (const { mask, ms } of fields) {
          const progress = Math.min(1, elapsed / ms);
          mask.apply(kind === 'level-out' ? progress : 1 - progress);
        }
        if (elapsed >= total) resolve();
      };
      stage.invalidate();
    });
  } finally {
    stage.advanceSweep = null;
    delete stage.canvas.dataset.sweep;
    for (const { mask } of fields) mask.dispose();
  }
}
