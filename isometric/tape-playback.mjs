import * as T from './three.mjs';
import { monitor } from './tape-fixtures.mjs';
import { sound, staticSeconds } from './tape-sound.mjs';

const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));

// Ten bad fields at the deck's 15 fps. Vertical slip, horizontal tear,
// snow and residual blue. The first two fields hit before the room cuts in.
const tracking = [
  [0.08, 0.9, 0.12, 1], [0.39, 1, 0.53, 1],
  [0.64, 1, 0.16, 0], [0.87, 0.8, 0.04, 0],
  [-0.26, 1, 0.28, 0.55], [-0.11, 0.9, 0.09, 0],
  [0.04, 0.45, 0, 0], [-0.08, 0.72, 0.15, 0.15],
  [-0.025, 0.34, 0, 0], [0.006, 0.15, 0, 0],
];

// Five fields at the end of the dark hold. The last column colours only
// the torn scanlines violet, then the TV snaps to monochrome snow.
const dropout = [
  [-0.09, 0.92, 0, 0, 0.86], [0.31, 1, 0.04, 0, 0.92],
  [-0.22, 0.94, 0, 0, 0.7], [0.63, 1, 0.12, 0, 1],
  [0.84, 1, 0.25, 0, 0.85],
];

// Move the point of interest as well as the lens. A logarithmic dolly gives
// the last few inches of screen as much time as the flight across the school.
function approach(stage, camera, screen, progress) {
  const t = ease(progress), start = stage.camera;
  const distance = start.position.distanceTo(stage.pose.target);
  const fit = Math.min(monitor.height, monitor.width / camera.aspect) * 0.46 /
    Math.tan(camera.fov * Math.PI / 360);
  camera.quaternion.copy(start.quaternion).slerp(new T.Quaternion(), t);
  camera.position.set(0, 0, distance * (fit / distance) ** t)
    .applyQuaternion(camera.quaternion)
    .add(stage.pose.target.clone().lerp(screen, ease(progress * 1.5)));
}

// Only the cloned camera flies into the set. Stage keeps the live lens
// sized for the return, and skips updating the walkers and the room lights.
export async function runPlayback(stage, deck, u, state, make) {
  const game = document.querySelector('#game'), html = document.documentElement;
  const camera = stage.camera.clone();
  const screen = stage.world.getObjectByName('av').position.clone()
    .add(new T.Vector3(monitor.x, monitor.y, monitor.z + monitor.depth / 2));
  const scene = new T.Scene();
  const original = {};
  for (const key of ['tTime', 'tLampOn', 'tBulbs', 'tSmall', 'tPower', 'tDark', 'tBolt', 'tPale', 'tFlash', 'tTruth', 'tBlue']) {
    original[key] = u[key].value;
  }
  const restore = () => {
    for (const [key, value] of Object.entries(original)) u[key].value = value;
  };
  const quiet = { mind: 0, danger: 0, bolt: 0, pale: 0, truth: 0, wave: 0, rew: 0, rain: 0 };
  const previous = {};
  for (const key of [...Object.keys(quiet), 'seed', 'blue', 'violet', 'tear', 'snow', 'roll']) previous[key] = deck[key];
  const inert = game.inert;
  let last, elapsed = 0, hiss;
  const pause = () => {
    last = undefined;
    hiss?.stop();
    hiss = null;
  };
  try {
    html.classList.add('vhs');
    game.inert = true;
    state.keys = {};
    state.night.controls?.refresh();
    document.addEventListener('visibilitychange', pause);
    sound.sfx('insert');
    const recording = make(scene, stage.game);
    Object.assign(deck, quiet);
    const start = 0.65, screenFilled = 2.05, reveal = screenFilled + 0.25;
    const end = reveal + recording.duration;
    await new Promise((resolve, reject) => {
      stage.vhs = { frame(ms) {
        if (document.hidden) return;
        const now = state.manual ?? ms / 1000;
        elapsed += Math.max(0, now - (last ?? now));
        last = now;
        try {
          const signal = elapsed - end;
          const watching = elapsed >= reveal && signal < 0;
          if (signal >= 0 && signal < staticSeconds && !hiss) {
            hiss = sound.sfx('signal', { offset: signal });
          }
          restore();
          camera.copy(stage.camera);
          u.tTime.value = now;
          u.tBolt.value = u.tPale.value = u.tFlash.value = u.tTruth.value = 0;
          if (watching) {
            u.tLampOn.value = 0;
            recording.frame(elapsed - reveal, camera, u);
          } else if (elapsed < reveal) {
            u.tBlue.value = Number(elapsed >= 0.52);
            approach(stage, camera, screen, (elapsed - start) / (screenFilled - start));
          }

          // The TV refreshes independently of the tape's 15 fps. While the
          // picture is completely lost, skip the room render and texture upload.
          if (signal >= 0 && signal < staticSeconds) {
            deck.res = [stage.canvas.width, stage.canvas.height];
            if (state.manual === null) stage.invalidate();
          } else {
            stage.renderer.render(watching ? scene : stage.scene, camera);
            deck.capture(stage.canvas);
          }
          deck.seed = signal >= 0 ? Math.round(signal * 60) : Math.floor(elapsed * 15);
          const field = tracking[Math.floor((elapsed - reveal) * 15) + 2]
            ?? dropout[dropout.length + Math.floor(signal * 15)];
          if (field) {
            [deck.roll, deck.tear, deck.snow, deck.blue, deck.violet = 0] = field;
          } else {
            deck.roll = deck.tear = deck.violet = 0;
            deck.blue = elapsed < reveal ? ease((elapsed - screenFilled) / 0.12) : 0;
            // Hard cut on the first lost frame. Only the return fades.
            deck.snow = signal < 0 ? 0 : 1 - ease((signal - staticSeconds) / 0.15);
          }
          deck.draw(now, true);
          if (signal >= staticSeconds + 0.2) resolve();
        } catch (error) { reject(error); }
      } };
      stage.invalidate();
    });
  } catch (error) {
    console.error('VHS playback failed', error);
  } finally {
    hiss?.stop();
    stage.vhs = null;
    restore();
    Object.assign(deck, previous);
    document.removeEventListener('visibilitychange', pause);
    html.classList.remove('vhs');
    game.inert = inert;
    state.night.controls?.refresh();
    stage.invalidate();
    scene.traverse(o => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
}
