import { tuning } from './tuning.mjs?v=5';
import { cardLayer } from './card-layer.mjs';
import * as T from '../isometric/three.mjs';
import { puff } from './dust.mjs';
import { parkOffset, rollPath, smooth } from './framing.mjs?v=3';
import { locked } from './dice.mjs?v=13';
import { dieFactory, faceRotation } from './die-material.mjs';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const rotation = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
const flip = rotation(0, Math.PI, 0);
const position = (box, scale = 0.65) =>
  new T.Vector3(box.left + box.width / 2, -box.top - box.height / 2, Math.min(box.width, box.height) * scale);

// A toss followed by two smaller ballistic bounces. Interpolate the base
// orientation along the shortest arc, then layer complete turns on top.
// Both the angular offset and the bounce height vanish exactly at landing.
function tumble(item, a, progress) {
  const { pos, target, body, landing, phase } = item;
  // Pickups land face-up in the tray before a separate trip to the winning socket.
  const { roll: t, travel, slot } = rollPath(progress, !!a.tray, a.slotAt);
  const table = a.tray ?? target;
  const spin = 1 - (1 - t) ** 2;
  const hop = (begin, end) => {
    const u = Math.max(0, Math.min(1, (t - begin) / (end - begin)));
    return 4 * u * (1 - u);
  };
  const bounce = hop(0, 0.59) + 0.27 * hop(0.59, 0.86) + 0.06 * hop(0.86, 1);
  pos.lerpVectors(a.from, table, travel);
  const height = bounce * Math.min(92, table.z * 1.12);
  pos.y += height;
  pos.x += Math.sin(phase) * table.z * 0.36 * Math.sin(Math.PI * travel);
  if (a.tray) {
    pos.lerp(target, slot);
    pos.x += Math.sin(phase) * 22 * Math.sin(Math.PI * slot);
  }
  const axis = new T.Vector3(0.85, Math.cos(phase), 0.45 * Math.sin(phase)).normalize();
  body.quaternion.copy(a.rotation).slerp(landing, travel);
  body.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis, 4 * Math.PI * spin));
  const rock = Math.sin(phase) * bounce * 0.4;
  body.quaternion.premultiply(rotation(rock, 0, rock * 0.7));
  // Keep the contact shadow on the table, shrinking as the die rises.
  pos.z *= 1 - 0.1 * bounce;
  item.shadow.position.y = -0.55 - height / Math.max(1, pos.z);
  item.shadow.scale.setScalar(1 - 0.56 * bounce);
}

function shatter(item, a, t) {
  const { pos, body, phase, shadow } = item;
  const rise = smooth(Math.min(1, t * 4));
  const shake = Math.max(0, (t - 0.2) / 0.8);
  const wave = shake * (28 + shake * 30) + phase;
  const amplitude = shake * shake;
  const height = Math.min(68, a.from.z * 1.08) * rise;
  pos.copy(a.from);
  pos.z *= 1 + 0.18 * rise;
  pos.x += Math.sin(wave) * amplitude * pos.z * 0.2;
  pos.y += height + Math.sin(wave * 1.49) * amplitude * pos.z * 0.13;
  body.quaternion
    .copy(a.rotation)
    .premultiply(rotation(0.25 * rise, 0.17 * rise, 0.42 * Math.sin(wave * 0.88) * amplitude));
  shadow.position.y = -0.55 - height / Math.max(1, pos.z);
  shadow.scale.setScalar(1 - 0.55 * rise);
}

// Combat uses the travel die mesh and shader. Only the visible face from
// the combat observation reaches this layer, even while dragging Blind dice.
function combatDice(create, scene) {
  const normal = { family: 'character', faces: [1, 6, 2, 5, 3, 4] };
  const blind = { family: 'character', faces: Array(6).fill('?') };
  const live = new Map();
  return (now) => {
    const anchors = new Map();
    // A drag proxy follows the hand in DOM order and takes over its die.
    for (const el of document.querySelectorAll('[data-combat-die]')) anchors.set(el.dataset.combatDie, el);
    for (const [id, item] of live)
      if (!anchors.has(id)) {
        item.group.removeFromParent();
        live.delete(id);
      }
    let moving = false;
    for (const [id, el] of anchors) {
      const face = el.dataset.face;
      const def = face === '?' ? blind : normal;
      let item = live.get(id);
      if (item?.face !== face) {
        item?.group.removeFromParent();
        const landing = faceRotation(def, { value: def === blind ? '?' : Number(face) });
        item = { ...create(def), face, landing, start: now };
        scene.add(item.group);
        live.set(id, item);
      }
      const { group, body, halo } = item;
      const rect = el.getBoundingClientRect();
      group.visible = !!rect.width && getComputedStyle(el).visibility === 'visible';
      if (!group.visible) {
        item.start = now;
        continue;
      }
      const seated = el.classList.contains('seated');
      const flying = el.classList.contains('flying-die');
      const active = el.matches('[aria-pressed=true],:focus-visible');
      group.userData.active = active;
      halo.visible = active;
      group.position.copy(position(rect, seated ? 0.85 : 0.8));
      group.scale.setScalar(group.position.z);
      group.position.z = flying ? 260 : seated ? 0 : 100;
      const t = motion.matches || seated || active ? 1 : Math.min(1, (now - item.start) / 320);
      moving ||= t < 1 || el.parentElement.getAnimations().some((a) => a.playState === 'running');
      const tilt = seated ? 0.08 : 0.19;
      body.quaternion
        .copy(item.landing)
        .premultiply(rotation(tilt + Math.PI * 2 * (1 - t) ** 2, -tilt, 0.045));
    }
    return moving;
  };
}

// Slots are ephemeral DOM anchors. Only the layer owns meshes and motion.
// One camera unit is one CSS pixel. Vector z stores scale during interpolation.
export async function diceLayer(canvas, panel, world) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  const camera = new T.OrthographicCamera(0, 1, 0, -1, 0.1, 2000);
  camera.position.z = 1000;
  const foreground = new T.Scene(),
    previews = new T.Scene();
  const create = await dieFactory(),
    live = new Map(),
    clouds = new Map(),
    slots = new Map();
  let frame,
    last = 0,
    phase = 0,
    dirty = true;
  const invalidate = () => {
    frame ??= requestAnimationFrame(draw);
  };
  const table = cardLayer(invalidate, world);
  const collection = cardLayer(invalidate, panel);
  const cards = {
    sync() {
      table.sync();
      collection.sync();
    },
  };
  const updateCombat = combatDice(create, foreground);
  const underlay = document.querySelector('#underlay');
  const backdrop = underlay.getContext('2d');
  let tableMoving = false;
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
    item.animation = {
      kind,
      start: performance.now(),
      duration,
      from: item.pos.clone(),
      rotation: item.body.quaternion.clone(),
    };
    invalidate();
  }
  function drag(id, at) {
    const item = live.get(id);
    if (!item?.landing) return;
    if (at) {
      item.animation = null;
      item.dragging ??= new T.Vector3();
      item.dragging.set(at.x, -at.y, Math.max(44, item.target.z));
    } else {
      item.dragging = null;
      animate(item, 'shift', 175);
    }
    invalidate();
  }
  let destruction, landed;
  function afterRoll() {
    if (world.hasAttribute('data-rolling')) return new Promise((resolve) => (landed = resolve));
  }
  // Consumables can finish bursting while play resumes. Keep the mesh
  // under a temporary key so a new run can reuse the inventory ID.
  function spend(id) {
    const item = live.get(id);
    if (!item || motion.matches) return;
    live.delete(id);
    live.set('spent-' + ++phase, item);
    animate(item, 'destroy', 510);
    item.animation.detached = true;
  }
  function destroy(ids) {
    if (motion.matches) return;
    const items = ids.map((id) => live.get(id)).filter(Boolean);
    if (!items.length) return;
    world.inert = true;
    world.dataset.destroying = 'shake';
    world.setAttribute('aria-busy', 'true');
    return new Promise((done) => {
      destruction = { done };
      for (const item of items) animate(item, 'destroy', 625);
    });
  }
  function rolling() {
    return !!destruction || world.hasAttribute('data-rolling');
  }
  function block(on) {
    world.inert = on || !!world.dataset.framing;
    world.toggleAttribute('data-rolling', on);
    world.setAttribute('aria-busy', String(on));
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
  function move(die, name, selected = false, result, toss = false) {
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
    } else if (item.slot !== name) {
      if (name.startsWith('hud/') && item.el?.closest('.pickup-stack'))
        animate(item, 'shift', tuning.quickReturnMs);
      else if (name.startsWith('park/')) animate(item, 'park', 390);
      else if (item.slot?.startsWith('park/')) animate(item, 'shift', 330);
      else if (item.landing && result) animate(item, 'shift', 285);
      else animate(item, 'flight', 490);
    } else if (item.selected !== selected) animate(item, 'pop', 270);
    else if (item.animation?.kind === 'remove') animate(item, 'appear', 260);
    item.relevant = !!result?.value;
    item.landing = result ? faceRotation(die, result) : null;
    if (toss && !motion.matches) {
      const tray = el.closest('.incoming') && world.querySelector('[data-return="' + die.id + '"]');
      const quick = world.classList.contains('quick');
      const duration = quick
        ? tuning.quickRollMs + (tray ? tuning.quickSlotMs : 0)
        : (tray ? 1080 : 820) + 80 * Math.sin(item.phase);
      animate(item, 'roll', duration);
      if (tray) {
        item.animation.tray = position(tray.getBoundingClientRect(), 0.8);
        if (quick) item.animation.slotAt = tuning.quickRollMs / duration;
      }
      block(true);
    }
    item.selected = selected;
    item.slot = name;
    item.el = el;
    item.preview = preview;
    item.inspect = el.closest('button')?.matches(':focus-visible') ?? false;
    el.dataset.mesh = String(item.body.id);
    if (result && !toss && !item.animation) item.body.quaternion.copy(item.landing);
    refresh();
  }
  // Rebind a newly rendered interface without interrupting in-flight dice.
  function sync(definitions, purchase, check, toss = false, previousSlots = {}) {
    const before = toss && check ? { ...check, slots: previousSlots } : check;
    slots.clear();
    if (purchase) transfer('stock-' + purchase.label, purchase.id);
    const wanted = new Set();
    for (const el of document.querySelectorAll('[data-slot]')) {
      if (panel.contains(el) && !panel.open) continue;
      const name = el.dataset.slot,
        id = el.dataset.die;
      register(name, el);
      wanted.add(id);
      const index = check?.dice.findIndex((d) => d.id === id) ?? -1;
      move(
        definitions.get(id),
        name,
        el.closest('.roster [aria-pressed=true]') !== null,
        check?.dice[index],
        toss && index >= 0 && !locked(before, index),
      );
    }
    for (const [id, item] of live)
      if (!wanted.has(id) && !item.animation?.detached) {
        if (item.preview && !item.landing) discard(id, item);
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
    let again = false,
      spinning = false;
    for (const [id, item] of live) {
      const { group, body, phase, pos, el } = item;
      if ((dirty || item.animation?.tray) && item.animation?.kind !== 'remove' && !item.animation?.detached) {
        const target = position(el.getBoundingClientRect(), el.closest('.rolled') ? 0.8 : 0.65);
        if (!item.preview && !item.animation && item.target && target.distanceTo(item.target) > 1)
          animate(item, 'shift', 260);
        item.target = target;
      }
      const { target, animation: a } = item;
      item.shadow.position.y = item.landing ? -0.55 : -0.61;
      item.shadow.scale.setScalar(1);
      let lift = 0,
        twist = 0;
      const progress = !a || motion.matches ? 1 : Math.max(0, Math.min(1, (now - a.start) / a.duration));
      if (a) {
        const t = progress;
        if (a.kind === 'destroy') {
          shatter(item, a, t);
          if (t === 1) {
            if (!motion.matches) {
              const cloud = puff(pos, id.startsWith('sanity-'));
              clouds.set(cloud, now);
              foreground.add(cloud);
            }
            discard(id, item);
            if (a.detached) {
              again = true;
              continue;
            }
            world.dataset.destroying = 'dust';
            destruction.burst = now;
            continue;
          }
        } else if (a.kind === 'roll') {
          tumble(item, a, t);
          if (t < 1) spinning = true;
          else el.closest('.incoming')?.classList.remove('incoming');
        } else if (a.kind === 'park') {
          pos.lerpVectors(a.from, target, smooth(t));
          pos.y = a.from.y + parkOffset(t, a.from.y - target.y, Math.min(32, a.from.z * 0.55));
        } else {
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
        }
        if (t === 1) item.animation = null;
        else again = true;
      } else if (item.dragging) {
        pos.lerp(item.dragging, motion.matches ? 1 : 1 - Math.exp(-dt * 0.042));
      } else pos.copy(target);
      const t = now * 0.001 * (0.85 + 0.12 * Math.sin(phase)) + phase;
      const sway = motion.matches ? 0 : 0.054;
      const orientation = rotation(
        0.56 + sway * Math.sin(t),
        -0.61 + sway * Math.cos(t * 1.4),
        0.095 + sway * Math.sin(t * 0.8) + twist,
      );
      if (item.inspect) orientation.premultiply(flip);
      if (a?.kind !== 'roll' && a?.kind !== 'destroy') {
        if (item.landing && a) body.quaternion.copy(a.rotation).slerp(item.landing, smooth(progress));
        else if (item.landing) body.quaternion.copy(item.landing);
        else body.quaternion.slerp(orientation, motion.matches ? 1 : 1 - Math.exp(-dt * 0.014));
      }
      group.userData.active =
        !!item.landing &&
        (item.dragging || id === selection || item.el.closest('button')?.matches(':focus-visible'));
      item.halo.visible = !!(group.userData.active || item.relevant) && !item.animation;
      const lifted = item.dragging || ['flight', 'roll', 'remove', 'shift', 'destroy'].includes(a?.kind);
      const scene = item.preview && !lifted ? previews : foreground;
      if (group.parent !== scene) scene.add(group);
      group.position.set(pos.x, pos.y + lift, item.dragging ? 260 : lifted ? 120 : 0);
      group.scale.setScalar(pos.z * (item.selected ? 1.055 : 1));
      if ((!item.landing && !item.slot?.startsWith('park/')) || item.dragging) again ||= !motion.matches;
    }
    for (const [cloud, start] of clouds) {
      const age = (now - start) / 620;
      if (age >= 1 || motion.matches) {
        cloud.removeFromParent();
        cloud.material.dispose();
        cloud.geometry.dispose();
        clouds.delete(cloud);
      } else {
        cloud.material.uniforms.age.value = age;
        again = true;
      }
    }
    if (destruction?.burst != null && (motion.matches || now - destruction.burst >= 180)) {
      const { done } = destruction;
      destruction = null;
      delete world.dataset.destroying;
      block(false);
      done();
    }
    if (!spinning && world.hasAttribute('data-rolling')) {
      block(false);
      landed?.();
      landed = null;
    }
    renderer.clear();
    // A dialog can have its own scrolling cards. Cache the background in
    // DOM stacking order so moving over the gallery only redraws its cards.
    const split = panel.open && !world.hidden;
    if (!split || dirty || tableMoving || underlay.hidden) {
      if (table.draw(renderer)) again = true;
      if (updateCombat(now)) again = true;
      renderer.clearDepth();
      renderer.render(foreground, camera);
      tableMoving = again;
      if (split) {
        if (underlay.width !== canvas.width || underlay.height !== canvas.height) {
          underlay.width = canvas.width;
          underlay.height = canvas.height;
        }
        backdrop.globalCompositeOperation = 'copy';
        backdrop.drawImage(canvas, 0, 0);
        renderer.clear();
      }
    }
    underlay.hidden = !split;
    dirty = false;
    if (collection.draw(renderer)) again = true;
    if (previews.children.length && panel.open) {
      const box = panel.getBoundingClientRect();
      renderer.setScissor(box.left, innerHeight - box.bottom, box.width, box.height);
      renderer.setScissorTest(true);
      renderer.render(previews, camera);
      renderer.setScissorTest(false);
      renderer.clearDepth();
    }
    if (again) invalidate();
  }

  const itemAt = (e) => {
    const el = e.target.closest('button')?.querySelector('[data-die]') ?? e.target.closest('[data-die]');
    const item = el && live.get(el.dataset.die);
    return item?.landing ? null : item;
  };
  function inspect(e, on) {
    const item = itemAt(e);
    if (!item) {
      invalidate();
      return;
    }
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
  observer.observe(world);
  new MutationObserver(refresh).observe(world, { attributes: true, attributeFilter: ['style'] });
  world.addEventListener('scroll', refresh, true);
  document.fonts.addEventListener('loadingdone', refresh);
  observer.observe(document.querySelector('#hud'));
  resize();
  let selection;
  function select(id) {
    selection = id;
    invalidate();
  }
  return { cards, sync, drag, rolling, afterRoll, spend, destroy, select, refresh };
}
