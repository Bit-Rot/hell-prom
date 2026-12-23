import * as T from '../isometric/three.mjs';
import { dieFactory } from './die-material.mjs';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = (t) => t * t * (3 - 2 * t);
const rotation = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
const flip = rotation(0, Math.PI, 0);
const position = (box) =>
  new T.Vector3(box.left + box.width / 2, -box.top - box.height / 2, Math.min(box.width, box.height) * 0.65);

// Slots are ephemeral DOM anchors. Only the layer owns meshes and motion.
// One camera unit is one CSS pixel. Vector z stores scale during interpolation.
export function diceLayer(canvas, panel) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  const camera = new T.OrthographicCamera(0, 1, 0, -1, 0.1, 2000);
  camera.position.z = 1000;
  const foreground = new T.Scene(),
    previews = new T.Scene();
  const create = dieFactory(),
    live = new Map(),
    slots = new Map();
  let frame,
    last = 0,
    phase = 0,
    dirty = true;
  const invalidate = () => {
    frame ??= requestAnimationFrame(draw);
  };
  const refresh = () => {
    dirty = true;
    invalidate();
  };
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.right = w;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    refresh();
  }
  function register(name, element) {
    slots.set(name, element);
    refresh();
  }
  function animate(item, kind, duration) {
    item.animation = { kind, start: performance.now(), duration, from: item.pos.clone() };
    invalidate();
  }
  function transfer(from, to) {
    const item = live.get(from);
    if (!item) return;
    if (live.has(to)) discard(to, live.get(to));
    live.delete(from);
    live.set(to, item);
    item.inspect = false;
    item.slot = null;
  }
  function move(die, name, selected = false) {
    const el = slots.get(name);
    const preview = panel.contains(el);
    let item = live.get(die.id);
    if (!item) {
      const pos = position(el.getBoundingClientRect());
      item = {
        ...create(die),
        phase: ++phase * 2.4,
        pos,
        target: pos.clone(),
        slot: name,
        selected,
        inspect: false,
      };
      item.body.quaternion.copy(rotation(0.56, -0.61, 0.095));
      live.set(die.id, item);
      if (!preview) {
        pos.z = 0;
        animate(item, 'appear', 340);
      }
    } else if (item.slot !== name) animate(item, 'flight', 490);
    else if (item.selected !== selected) animate(item, 'pop', 270);
    else if (item.animation?.kind === 'remove') animate(item, 'appear', 260);
    item.selected = selected;
    item.slot = name;
    item.el = el;
    item.preview = preview;
    item.inspect = el.closest('button')?.matches(':focus-visible') ?? false;
    el.dataset.mesh = String(item.body.id);
    const scene = preview ? previews : foreground;
    if (item.group.parent !== scene) scene.add(item.group);
    refresh();
  }
  // Rebind a newly rendered interface without interrupting in-flight dice.
  function sync(definitions, purchase) {
    slots.clear();
    if (purchase) transfer('stock-' + purchase.label, purchase.id);
    const wanted = new Set();
    for (const el of document.querySelectorAll('[data-slot]')) {
      if (panel.contains(el) && !panel.open) continue;
      const name = el.dataset.slot,
        id = el.dataset.die;
      register(name, el);
      wanted.add(id);
      move(definitions.get(id), name, el.closest('[aria-pressed=true]') !== null);
    }
    for (const [id, item] of live)
      if (!wanted.has(id)) {
        if (item.preview) discard(id, item);
        else if (item.animation?.kind !== 'remove') animate(item, 'remove', 240);
      }
    refresh();
  }
  function discard(id, item) {
    item.group.removeFromParent();
    live.delete(id);
  }
  function draw(now) {
    frame = null;
    const dt = Math.min(80, now - last);
    last = now;
    let again = false;
    for (const [id, item] of live) {
      const { group, body, phase, pos, el } = item;
      if (dirty && item.animation?.kind !== 'remove') {
        const target = position(el.getBoundingClientRect());
        if (!item.preview && !item.animation && item.target && target.distanceTo(item.target) > 1)
          animate(item, 'shift', 260);
        item.target = target;
      }
      const { target, animation: a } = item;
      let lift = 0,
        twist = 0;
      if (a) {
        const t = motion.matches ? 1 : Math.max(0, Math.min(1, (now - a.start) / a.duration));
        const wave = Math.sin(Math.PI * t);
        const flying = a.kind === 'flight';
        pos.lerpVectors(a.from, target, smooth(flying ? Math.max(0, (t - 0.23) / 0.77) : t));
        if (flying || a.kind === 'pop') {
          lift = wave * (flying ? Math.min(85, innerHeight * 0.14) : 11);
          pos.z *= 1 + wave * 0.17;
          twist = wave * (flying ? 1.1 : 0.28);
        }
        if (a.kind === 'remove') {
          pos.z = a.from.z * (1 - smooth(t));
          twist = t * 1.5;
          lift = wave * 10;
          if (t === 1) {
            discard(id, item);
            continue;
          }
        }
        if (t === 1) item.animation = null;
        else again = true;
      } else pos.copy(target);
      const t = now * 0.001 * (0.85 + 0.12 * Math.sin(phase)) + phase;
      const sway = motion.matches ? 0 : 0.054;
      const orientation = rotation(
        0.56 + sway * Math.sin(t),
        -0.61 + sway * Math.cos(t * 1.4),
        0.095 + sway * Math.sin(t * 0.8) + twist,
      );
      if (item.inspect) orientation.premultiply(flip);
      body.quaternion.slerp(orientation, motion.matches ? 1 : 1 - Math.exp(-dt * 0.014));
      group.position.set(pos.x, pos.y + lift, a?.kind === 'flight' ? 120 : 0);
      group.scale.setScalar(pos.z * (item.selected ? 1.055 : 1));
    }
    dirty = false;
    renderer.clear();
    if (previews.children.length && panel.open) {
      const box = panel.getBoundingClientRect();
      renderer.setScissor(box.left, innerHeight - box.bottom, box.width, box.height);
      renderer.setScissorTest(true);
      renderer.render(previews, camera);
      renderer.setScissorTest(false);
      renderer.clearDepth();
    }
    renderer.render(foreground, camera);
    if (again || (!motion.matches && live.size)) invalidate();
  }

  const itemAt = (e) => {
    const el = e.target.closest('button')?.querySelector('[data-die]') ?? e.target.closest('[data-die]');
    return el && live.get(el.dataset.die);
  };
  function inspect(e, on) {
    const item = itemAt(e);
    if (!item) return;
    item.inspect = on;
    invalidate();
  }
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'touch') inspect(e, true);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'touch') inspect(e, false);
  });
  document.addEventListener('focusin', (e) => {
    if (e.target.matches(':focus-visible')) inspect(e, true);
  });
  document.addEventListener('focusout', (e) => inspect(e, false));
  // A long press inspects stock without spending a slot. Short taps still buy.
  let touch;
  document.addEventListener('contextmenu', (e) => {
    if (itemAt(e) && touch) e.preventDefault();
  });
  document.addEventListener('pointerdown', (e) => {
    touch = null;
    if (e.pointerType !== 'touch' || !itemAt(e)) return;
    touch = { id: e.pointerId, button: e.target.closest('button'), start: performance.now() };
    inspect(e, true);
  });
  for (const type of ['pointercancel', 'pointerup'])
    document.addEventListener(type, (e) => {
      if (touch?.id === e.pointerId) {
        inspect(e, false);
        touch.held = performance.now() - touch.start > 350;
      }
    });
  document.addEventListener(
    'click',
    (e) => {
      if (touch?.held && e.detail && touch.button === e.target.closest('button'))
        e.stopImmediatePropagation();
      touch = null;
    },
    true,
  );
  panel.addEventListener('scroll', refresh);
  motion.addEventListener('change', refresh);
  new ResizeObserver(resize).observe(canvas);
  const observer = new ResizeObserver(refresh);
  observer.observe(panel);
  observer.observe(document.querySelector('#hud'));
  resize();
  return { register, move, sync };
}
