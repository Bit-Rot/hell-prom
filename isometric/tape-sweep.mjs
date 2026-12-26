// Share Challenge's world-space brush, without its encounter camera or staging.
import { loadSweep } from '../challenge/sweep.mjs';
import { point, doorPoint, unit } from './rooms.mjs';
import { state, u } from './tape.mjs';

const tuning = { brushSize: 5, sweepWidth: 2, snowWidth: 3.2 };
const duration = { 'level-out': 650, 'level-in': 850, reveal: 750 };
let brush;

export function transitionFor(prev, game, action, fromTitle) {
  // The Music Room puzzle has its own signal cut, including on the return.
  if (prev?.visit || game.visit) return;
  if (!prev || fromTitle) return { kind: 'level-in' };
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
    parts, markers: marks.map(({ el }) => ({ node: el })), origin, tuning, manageVisibility: false,
    room: { center, width: room.rect[2] * unit, depth: room.rect[3] * unit },
  });
}

// Keep the previous frame until the arriving cast can share the room mask.
export async function sweep(stage, kind, ids = [stage.game.current]) {
  stage.preparingSweep = true;
  let effect;
  try {
    brush ??= loadSweep(u.tTime).catch(error => {
      console.warn('Unable to load the transition brush', error);
      return null;
    });
    [effect] = await Promise.all([brush, ...stage.world.children.map(o => o.userData.ready)]);
  } finally {
    stage.preparingSweep = false;
  }
  if (!effect) {
    stage.invalidate();
    return;
  }
  const fields = ids.map(id => field(stage, effect, kind, id));
  const apply = progress => {
    for (const f of fields) f.apply(kind === 'level-out' ? progress : 1 - progress);
  };
  apply(0);
  stage.canvas.dataset.sweep = kind;
  let elapsed = 0, last;
  try {
    await new Promise(resolve => {
      stage.advanceSweep = now => {
        // Don't skip the entire reveal while the first shaders compile.
        elapsed += Math.max(0, Math.min(now - (last ?? now), 100));
        last = now;
        const progress = Math.min(1, elapsed / duration[kind]);
        apply(progress);
        if (progress === 1) resolve();
      };
      stage.invalidate();
    });
  } finally {
    stage.advanceSweep = null;
    delete stage.canvas.dataset.sweep;
    for (const f of fields) f.dispose();
  }
}
