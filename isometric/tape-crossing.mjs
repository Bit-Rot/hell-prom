import { entrances, rooms, startVisit, visitMap, musicPuzzle } from './tape-upside-down.mjs';
import * as tape from './tape.mjs';
import { sound } from './tape-sound.mjs';

const { state } = tape;
const html = document.documentElement;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// The last Expedition click may predate a long walk with the keyboard.
function location(stage) {
  const { target } = stage.pose;
  const figures = state.figures.filter(f => f.follow);
  return {
    spots: figures.map(({ model }) => ({ x: model.position.x, z: model.position.z, facing: model.rotation.y })),
    up: stage.camera.up.toArray(), target: [target.x, target.z], zoom: stage.zoom, panned: stage.panned,
  };
}

function place(stage, where) {
  const { target, zoom, panned, spots } = where;
  stage.camera.up.fromArray(where.up ?? [0, 1, 0]);
  stage.zoom = zoom;
  stage.panned = !!panned;
  stage.keyboardLead = null;
  stage.tween = null;
  stage.setLens(performance.now(), false);
  stage.pose.target.set(target[0], 0, target[1]);
  for (const f of state.figures) {
    if (!f.follow) continue;
    const spot = spots[f.index];
    if (!spot) continue;
    const { x, z, facing } = spot;
    f.follow.position.set(x, 0, z);
    f.model.position.copy(f.follow.position);
    f.rest = f.model.rotation.y = facing;
  }
  state.spots = null;
  state.near = null;
  stage.paint(performance.now());
}

function spawn(visit) {
  const [x, z] = entrances[visit.entrance].spawn;
  const spots = state.night.party().map((_, i) => ({ x: x + .33 * i, z: z + i, facing: Math.PI / 2 }));
  return { spots, zoom: 0, target: [0, 0] };
}

export function crossings({ game, stage, night, save, error }) {
  const puzzle = musicPuzzle();
  const main = document.querySelector('#game');
  let visit, timer;
  function checkpoint() {
    if (!visit) return;
    if (stage().game?.visit === visit) {
      visit.position = location(stage());
      night.rememberRooms(stage().game);
    }
    return visit;
  }
  function moved() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (visit && !state.crossing) save().catch(error); }, 180);
  }
  async function show(next, origin) {
    const map = next ? visitMap(game(), next, night.state().hub.explored?.upsideDown) : game();
    if (next) map.moved = moved;
    state.lights = next ? next.lights : { ...origin.lights };
    html.dataset.power = Object.values(state.lights).some(Boolean) ? 'on' : 'off';
    html.classList.toggle('inverted', !!next);
    state.keys = {};
    await stage().present(map, { action: 'restart' });
    const followers = state.figures.filter(f => f.follow);
    const loaded = await Promise.all(followers.map(f => f.model.userData.ready));
    place(stage(), next ? next.position ?? spawn(next) : origin);
    if (next && loaded.includes(false)) throw Error('Missing party model');
  }

  // Only commit at the safe point between the two pictures. The school
  // stays live in game() throughout, even after the stage changes maps.
  async function cross(next, origin) {
    const previous = visit;
    if (state.crossing) return;
    clearTimeout(timer);
    puzzle.reset();
    checkpoint();
    const started = performance.now();
    state.crossing = { started, quiet: matchMedia('(prefers-reduced-motion: reduce)').matches };
    state.keys = {};
    html.classList.add('vhs', 'crossing');
    main.inert = true;
    state.night.controls?.refresh();
    try {
      await wait(450);
      await show(next, origin);
      await wait(Math.max(0, started + 1900 - performance.now()));
      visit = next;
      await save();
      // Release the held video-loss frame with the same rewind as a death.
      state.crossing.rewinding = true;
      sound.sfx('rewind');
      await wait(1100);
    } catch (cause) {
      visit = previous;
      await show(previous, origin);
      throw cause;
    } finally {
      state.crossing = null;
      html.classList.remove('vhs', 'crossing');
      main.inert = false;
      state.night.controls?.refresh();
      stage().invalidate();
    }
  }

  function enter(entrance) {
    if (visit || state.crossing || !tape.idle() || night.isBusy() || game().run.pending || game().run.status !== 'playing') return;
    const origin = {
      ...location(stage()), room: game().current, floorId: night.state().floorId, lights: { ...state.lights },
    };
    return cross(startVisit(entrance, origin), origin);
  }
  return {
    checkpoint, enter,
    get active() { return !!visit; },
    reset() {
      clearTimeout(timer);
      visit = null;
      puzzle.reset();
      html.classList.remove('inverted');
    },
    // Enter directly after the title when reloading an existing visit.
    async resume(saved) {
      if (!rooms[saved.room] || !entrances[saved.entrance] || saved.origin?.floorId !== night.state().floorId ||
          saved.origin.room !== game().current || game().run.status !== 'playing') return false;
      try {
        await show(saved, saved.origin);
        visit = saved;
        return true;
      } catch (cause) {
        await show(null, saved.origin);
        error(cause);
        return false;
      }
    },
    onRoom() {
      if (game().run.status !== 'playing') this.reset();
      if (game().current !== 'rehearsal') puzzle.reset();
    },
    flip(id) {
      if (state.crossing) return;
      tape.flip(id);
      if (visit) {
        save().catch(error);
      } else if (game().current === 'rehearsal' && puzzle.flip(id, state.lights)) {
        enter('rehearsal')?.catch(error);
      }
    },
    leave() {
      if (visit && stage().game.portal) cross(null, visit.origin).catch(error);
    },
    async move(action) {
      const view = stage();
      if (state.crossing || view.busy) return;
      clearTimeout(timer);
      const map = view.game;
      map.apply(action);
      await view.present(map, { action: 'move' });
      if (view.game === map && !state.crossing) moved();
    },
  };
}
