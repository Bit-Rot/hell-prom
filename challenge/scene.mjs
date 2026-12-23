import * as T from '../isometric/three.mjs';
import { loadHallway, hallwayModel } from '../isometric/hallway.mjs';
import { sprite, shadow, icon, Steps } from '../isometric/sprites.mjs';
import { directions } from './floor.mjs';
import { names, cast } from './dice.mjs';
import { doors, threshold } from './run.mjs';

const point = (x, z, y = 0) => new T.Vector3(x, y, z);
const clamp = (n, bound) => Math.max(-bound, Math.min(bound, n));
const mannequin = 'isometric/riso/manikin';
export async function createScene(canvas, overlay) {
  const maps = await loadHallway();
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 400),
    scene = new T.Scene();
  const steps = new Steps(),
    ray = new T.Raycaster(),
    ground = new T.Plane(point(0, 0, 1), 0);
  let actors = [],
    markers = [],
    hero,
    walking,
    drag,
    lobby,
    fighting,
    frame,
    sceneKey;
  let zoom = 1,
    panX = 0,
    panY = 0;
  const invalidate = () => {
    frame ??= requestAnimationFrame(paint);
  };
  function actor(file, pos, h) {
    const body = sprite(file, h, invalidate, true),
      disc = shadow(h * 0.24);
    body.position.copy(pos);
    scene.add(body, disc);
    actors.push({ body, disc, h });
    return body;
  }
  function mark(pos, kind, label, op, value = '', html = label) {
    const node = document.createElement('button');
    node.className = kind;
    node.dataset.op = op;
    node.dataset.value = value;
    node.setAttribute('aria-label', label);
    node.innerHTML = '<span>' + html + '</span>';
    overlay.append(node);
    markers.push({ pos, node });
  }
  function show(r, from) {
    const key = [r.status, r.act, r.current, r.pending?.type, r.rooms?.[r.current].crate != null].join('/');
    if (key === sceneKey) return;
    sceneKey = key;
    lobby = r.status === 'lobby';
    fighting = r.pending?.type === 'fight';
    walking = null;
    reset();
    scene.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
      o.material?.dispose();
    });
    scene.clear();
    overlay.replaceChildren();
    actors = [];
    markers = [];
    const exits = lobby ? [] : doors(r);
    const size = lobby ? 2 : 1;
    const room = {
      id: 'challenge',
      rect: [0, 0, size, size],
      exits: Object.fromEntries(exits.map((d) => [d.dir, { offset: 0.5, to: d.boss ? 'bell' : d.to }])),
    };
    const crate = !lobby && r.rooms[r.current].crate;
    const model = hallwayModel(room, 8, maps, {
      active: true,
      cleared: true,
      doors: exits,
      open: exits.filter((d) => d.seen).map((d) => d.dir),
      lost: !!crate,
    });
    scene.add(model);
    if (lobby) {
      // Diagonal rows leave the center aisle and both front corners clear.
      names.forEach((name, i) => {
        const u = ((i % 5) - 2) * 4.6,
          v = (i < 5 ? -10.35 : -0.65) + Math.abs(u) * 0.58;
        const pos = point((u + v) / 2, (v - u) / 2);
        actor('isometric/riso/cast/' + cast[name][1], pos, 2.85);
        mark(pos, 'person', name, 'talk', name);
      });
      const vendor = point(2.65, 6.9);
      actor(mannequin, vendor, 2.6);
      mark(vendor, 'person vendor', 'Utility vendor', 'vendor', '', icon('pack') + 'Vendor');
      mark(point(6.9, 2.65, 0.45), 'departure', 'Depart', 'depart', '', icon('door') + 'Depart');
    } else if (!r.pending && r.status === 'playing') {
      for (const d of exits) {
        const [x, z] = directions[d.dir],
          back = 'nw'.includes(d.dir);
        const pos = point(x * (back ? 3.75 : 4.6), z * (back ? 3.75 : 4.6), back ? 1.2 : 0.1);
        const badge = d.boss ? icon('crown') + ' ' + threshold(r) : d.seen ? icon('steps') : icon('question');
        mark(
          pos,
          'exit ' + (d.boss ? 'boss' : d.seen ? 'seen' : ''),
          d.dir.toUpperCase() + ' · ' + d.name,
          'enter',
          d.dir,
          badge,
        );
      }
      if (crate)
        mark(
          model.userData.lost.clone().add(point(0, 0, 0.85)),
          'crate',
          'Supply crate',
          'crate',
          '',
          icon('supplies') + 'Crate',
        );
    }
    if (fighting) actor(r.pending.foe, point(-1.15, 1), r.pending.kind === 'boss' ? 3.9 : 2.85);
    hero = actor(
      mannequin,
      lobby ? point(3.6, 3.6) : fighting ? point(1.1, -1) : point(0.4, 0.4),
      lobby ? 2.65 : 2.15,
    );
    if (from && !lobby && !fighting && !r.pending) {
      const [x, z] = directions[from];
      hero.position.set(-x * 3.2, 0, -z * 3.2);
      walk(point(0.4, 0.4));
    }
    invalidate();
  }
  function walk(to) {
    walking = {
      start: performance.now(),
      beat: 0,
      from: hero.position.clone(),
      to,
      duration: Math.min(660, Math.max(180, hero.position.distanceTo(to) * 105)),
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hero.position.copy(to);
      walking = null;
    }
    invalidate();
  }
  function paint(now) {
    frame = null;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    camera.aspect = aspect;
    const pitch = ((fighting ? 23 : lobby ? (aspect < 0.8 ? 50 : 40) : 41) * Math.PI) / 180;
    const distance = Math.max(lobby ? 41 : fighting ? 15 : 26, (lobby ? 39 : fighting ? 11 : 22) / aspect) / zoom;
    const axis = distance * Math.cos(pitch) * Math.SQRT1_2;
    const target = point(0, 0, fighting ? 0.5 : 1.05);
    camera.position.set(axis, target.y + distance * Math.sin(pitch), axis);
    camera.lookAt(target);
    camera.setViewOffset(w, h, -panX * w, -panY * h + (fighting ? h * 0.13 : 0), w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (walking) {
      const elapsed = now - walking.start,
        t = Math.min(1, elapsed / walking.duration);
      hero.position.lerpVectors(walking.from, walking.to, t);
      hero.position.y = 0.105 * Math.abs(Math.sin(elapsed / 56));
      if (elapsed > walking.beat * 176) {
        steps.tap(walking.beat++);
      }
      if (t < 1) invalidate();
      else {
        walking = null;
        hero.position.y = 0;
      }
    }
    for (const { body, disc, h } of actors) {
      const image = body.material.map.image;
      body.scale.set(h * (image ? image.width / image.height : 0.75), h, 1);
      if (body === hero) {
        body.material.map.repeat.x = fighting ? -1 : 1;
        body.material.map.offset.x = fighting ? 1 : 0;
      }
      body.renderOrder = 60 - body.position.distanceTo(camera) * 0.1;
      disc.position.set(body.position.x, 0.06, body.position.z);
    }
    for (const { node, pos } of markers) {
      const ndc = pos.clone().project(camera);
      node.style.left = ((ndc.x + 1) * w) / 2 + 'px';
      node.style.top = ((1 - ndc.y) * h) / 2 + 'px';
    }
    renderer.render(scene, camera);
  }
  function resize() {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    invalidate();
  }
  function reset() {
    zoom = 1;
    panX = panY = 0;
    invalidate();
  }
  function magnify(factor) {
    zoom = Math.max(0.75, Math.min(2.3, zoom * factor));
    invalidate();
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(e.deltaY > 0 ? 0.92 : 1.08);
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, px: panX, py: panY };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    panX = clamp(drag.px + dx / canvas.clientWidth, 0.65);
    panY = clamp(drag.py + dy / canvas.clientHeight, 0.65);
    invalidate();
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    const click = drag && !drag.moved;
    drag = null;
    if (!click) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((e.clientY - box.top) / box.height) * 2 },
      camera,
    );
    const to = ray.ray.intersectPlane(ground, point(0, 0));
    if (!to || Math.max(Math.abs(to.x), Math.abs(to.z)) > (lobby ? 8 : 4)) return;
    steps.unlock();
    walk(to);
  };
  new ResizeObserver(resize).observe(canvas);
  return { show, reset, magnify };
}
