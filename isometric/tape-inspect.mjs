import * as T from './three.mjs';
import { pickupStatic } from './tape.mjs';
import { sound } from './tape-sound.mjs';

// Reuse one small drawing surface. The scene only changes on a drag or resize.
let renderer;
const models = new Map();
function display(make, dialog) {
  renderer ??= new T.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = renderer.domElement;
  canvas.className = 'inspect-model';
  dialog.append(canvas);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(28, 1.35, 0.1, 12);
  camera.position.set(0, 0.83, 3.32);
  camera.lookAt(0, 0, 0);
  const key = new T.DirectionalLight(0xfff4db, 2.35);
  key.position.set(-3, 4, 5);
  const rim = new T.DirectionalLight(0xb2dfff, 3);
  rim.position.set(3, 2, -2);
  if (!models.has(make)) models.set(make, make());
  const model = models.get(make);
  model.rotation.y = -0.39;
  scene.add(model, key, rim, new T.HemisphereLight(0xfffaff, 0xc6bada, 1.85));
  const draw = () => renderer.render(scene, camera);
  const resize = () => {
    const width = Math.min(1536, Math.round(canvas.clientWidth * Math.max(devicePixelRatio, 1.5)));
    renderer.setSize(width, Math.round(width / camera.aspect), false);
    draw();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  let lastX;
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    lastX = e.clientX;
  };
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId) || e.clientX === lastX) return;
    model.rotation.y += (e.clientX - lastX) * 2 * Math.PI / canvas.clientWidth;
    lastX = e.clientX;
    draw();
  };
  dialog.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    model.rotation.y += (e.key === 'ArrowLeft' ? -1 : 1) * Math.PI / 12;
    draw();
  };
  return { canvas, dispose() {
    observer.disconnect();
    canvas.onpointerdown = canvas.onpointermove = null;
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
  const target = document.querySelector(pickup ? '#night-inventory' : '#td-inventory-tab');
  // Modal dialogs are above every z-index. Bring the actual readout with us,
  // keeping controls inert and the inventory selection intact underneath.
  const readout = document.createElement('div');
  readout.inert = true;
  readout.className = 'inspect-readout';
  dialog.append(readout);
  readout.append(...document.querySelectorAll('#game > :is(#hud,#osd,#night-controls,#night-keys)'));
  let view;
  try {
    view = display(item.model, dialog);
    const { canvas } = view;
    const enter = canvas.animate(reduced ? { opacity: [0, 1] } : { transform: ['scale(.035)', 'scale(1)'] },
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
    if (pickup && !reduced) pickupStatic(null);
    // Start from the current scale even if dismissed mid-entrance.
    const start = getComputedStyle(canvas).transform;
    enter.cancel();
    if (!pickup) target.scrollIntoView({ block: 'nearest' });
    const at = target.getBoundingClientRect();
    const x = at.left + at.width / 2 - innerWidth / 2, y = at.top + at.height / 2 - innerHeight / 2;
    const duration = reduced ? 100 : 460;
    dim.animate({ opacity: [getComputedStyle(dim).opacity, 0] }, { duration, fill: 'forwards' });
    await canvas.animate(reduced ? { opacity: [1, 0] } : {
      transform: [start, 'translate(' + x + 'px,' + y + 'px) scale(.035)'], opacity: [1, 1, 0],
    }, { duration, easing: 'cubic-bezier(.52,.02,.6,1)' }).finished;
  } finally {
    view?.dispose();
    document.querySelector('#game').append(...readout.children);
    dialog.close();
    dialog.remove();
  }
  target.animate([
    { background: '#ffd23a', color: '#160b14', boxShadow: '0 0 26px #ffd23a', transform: reduced ? 'none' : 'scale(1.2)' },
    { boxShadow: '0 0 0 8px #ffd23a00', offset: 0.65 },
    {},
  ], { duration: 620, easing: 'ease-out' });
}
