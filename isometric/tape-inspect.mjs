import * as T from './three.mjs';
import { inspectionScreen, now, pickupStatic } from './tape.mjs';
import { sound } from './tape-sound.mjs';

let renderer;
const models = new Map();

// Size once for every yaw. The enclosing sphere leaves room for sway and
// tracking, even when the nearest corner swings down towards the camera.
export function framedModel(object, camera) {
  object.updateMatrixWorld(true);
  let bounds;
  object.traverse(({ geometry, matrixWorld }) => {
    if (!geometry) return;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox.clone().applyMatrix4(matrixWorld);
    if (bounds) bounds.union(box);
    else bounds = box;
  });
  const pivot = new T.Group();
  pivot.add(object);
  object.position.sub(bounds.getCenter(new T.Vector3()));
  const radius = bounds.getSize(new T.Vector3()).length() / 2;
  const limit = camera.position.length() * Math.sin(camera.fov * Math.PI / 360);
  pivot.scale.setScalar(Math.min(1, 0.89 * limit / radius));
  return pivot;
}

// Sample motion on the tape clock, but follow the pointer on every event.
// Freeze the idle phase on grab so neither grabbing nor letting go snaps.
export function inspectionMotion(start, reduced) {
  const frictionTime = 0.08;
  let yaw = -0.39, phase = 0, released = start, speed = 0;
  let drag;
  // Integrate exponential friction analytically so frame rate never changes
  // the stopping angle. Idle motion eases back in as the spin dies out.
  const sample = t => {
    const elapsed = drag || reduced ? 0 : Math.max(0, t - released);
    const glide = frictionTime * (1 - Math.exp(-elapsed / frictionTime));
    return { angle: yaw + speed * glide, idle: phase + elapsed - glide };
  };
  return {
    pose(t) {
      const { angle, idle } = sample(t);
      return {
        x: 0.015 * Math.sin(idle * 1.12),
        y: 0.032 * Math.sin(idle * 1.74),
        yaw: angle + 0.066 * Math.sin(idle * 0.93),
      };
    },
    grab(t, x, stamp) {
      ({ angle: yaw, idle: phase } = sample(t));
      speed = 0;
      drag = { x, stamp, velocity: 0 };
    },
    move(x, stamp, width) {
      const delta = (x - drag.x) * 2 * Math.PI / width;
      yaw += delta;
      // Filter event jitter without filtering the angle under the pointer.
      const dt = Math.max(0.001, (stamp - drag.stamp) / 1000);
      drag.velocity += (delta / dt - drag.velocity) * (1 - Math.exp(-dt / 0.035));
      drag.x = x;
      drag.stamp = stamp;
    },
    release(t, stamp, cancel) {
      const decay = Math.exp(-Math.max(0, stamp - drag.stamp) / 40);
      speed = cancel || reduced ? 0 : Math.max(-2, Math.min(2, drag.velocity * 0.55)) * decay;
      released = t;
      drag = null;
    },
    turn(angle) { yaw += angle; },
  };
}

function display(make, dialog, reduced) {
  renderer ??= new T.WebGLRenderer({ alpha: true, antialias: false });
  const frame = document.createElement('div');
  frame.className = 'inspect-model';
  dialog.append(frame);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(44, 1, 0.1, 12);
  camera.position.set(0, 0.83, 3.32);
  camera.lookAt(0, 0, 0);
  const key = new T.DirectionalLight(0xfff4db, 2.35);
  key.position.set(-3, 4, 5);
  const rim = new T.DirectionalLight(0xb2dfff, 3);
  rim.position.set(3, 2, -2);
  if (!models.has(make)) models.set(make, framedModel(make(), camera));
  const model = models.get(make);
  scene.add(model, key, rim, new T.HemisphereLight(0xfffaff, 0xc6bada, 1.85));
  const motion = inspectionMotion(now(), reduced);
  const screen = inspectionScreen(renderer, (t, resized) => {
    const { x, y, yaw } = motion.pose(t);
    if (!resized && model.rotation.y === yaw && model.position.x === x && model.position.y === y) return false;
    model.position.set(x, y, 0);
    model.rotation.y = yaw;
    renderer.render(scene, camera);
    return true;
  });
  const { canvas } = screen;
  frame.append(canvas);
  screen.resize();
  window.addEventListener('resize', screen.resize);

  let pointer;
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || pointer != null) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    motion.grab(now(), e.clientX, e.timeStamp);
  };
  canvas.onpointermove = e => {
    if (pointer !== e.pointerId) return;
    motion.move(e.clientX, e.timeStamp, frame.clientWidth);
    screen.draw();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer !== e.pointerId) return;
    motion.release(now(), e.timeStamp, e.type !== 'pointerup');
    pointer = null;
  };
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    motion.turn((e.key === 'ArrowLeft' ? -1 : 1) * Math.PI / 12);
    screen.draw();
  };
  return { frame, dispose() {
    window.removeEventListener('resize', screen.resize);
    canvas.onpointerdown = canvas.onpointermove = null;
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = null;
    screen.dispose();
    scene.clear();
  } };
}

export async function inspectItem(item, { pickup = false } = {}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'tape-inspect';
  dialog.setAttribute('aria-label', item.name);
  dialog.innerHTML = '<div class="inspect-dim"></div><button type="button" aria-label="Close inspection">×</button>';
  document.body.append(dialog);
  dialog.showModal();
  const dim = dialog.querySelector('.inspect-dim'), close = dialog.querySelector('button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = pickup ? document.querySelector('#night-inventory') : null;
  // Modal dialogs are above every z-index. Bring the actual readout with us,
  // keeping controls inert and the inventory selection intact underneath.
  const readout = document.createElement('div');
  readout.inert = true;
  readout.className = 'inspect-readout';
  dialog.append(readout);
  readout.append(...document.querySelectorAll('#game > :is(#hud,#osd,#night-controls)'));
  let view;
  try {
    view = display(item.model, dialog, reduced);
    const { frame } = view;
    const enter = frame.animate(reduced ? { opacity: [0, 1] } : { transform: ['scale(.035)', 'scale(1)'] },
      { duration: reduced ? 120 : 650, easing: 'cubic-bezier(.2,.75,.22,1)' });
    dim.animate({ opacity: [0, 1] }, reduced ? 120 : 360);
    if (pickup) {
      sound.sfx('pickup');
      if (!reduced) pickupStatic(dialog);
    }
    await new Promise(resolve => {
      close.onclick = resolve;
      dialog.oncancel = e => { e.preventDefault(); resolve(); };
    });
    close.hidden = true;
    const fly = pickup && !reduced;
    const duration = fly ? 460 : 100;
    dim.animate({ opacity: [getComputedStyle(dim).opacity, 0] }, { duration, fill: 'forwards' });
    if (fly) {
      pickupStatic(null);
      // Start from the current scale even if dismissed mid-entrance.
      const start = getComputedStyle(frame).transform;
      enter.cancel();
      const at = target.getBoundingClientRect();
      const x = at.left + at.width / 2 - innerWidth / 2, y = at.top + at.height / 2 - innerHeight / 2;
      await frame.animate({
        transform: [start, 'translate(' + x + 'px,' + y + 'px) scale(.035)'], opacity: [1, 1, 0],
      }, { duration, easing: 'cubic-bezier(.52,.02,.6,1)' }).finished;
    } else {
      enter.pause();
      await frame.animate({ opacity: [getComputedStyle(frame).opacity, 0] }, duration).finished;
      enter.cancel();
    }
  } finally {
    view?.dispose();
    document.querySelector('#game').append(...readout.children);
    dialog.close();
    dialog.remove();
  }
  target?.animate([
    { background: '#ffd23a', color: '#160b14', boxShadow: '0 0 26px #ffd23a', transform: reduced ? 'none' : 'scale(1.2)' },
    { boxShadow: '0 0 0 8px #ffd23a00', offset: 0.65 },
    {},
  ], { duration: 620, easing: 'ease-out' });
}
