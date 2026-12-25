import * as T from '../isometric/three.mjs';
import { cards } from '../content.mjs';
import { illustration } from './illustrations.mjs?v=61';
import { describe } from './card-ui.mjs?v=65';

const cream = '#ffefd3',
  ink = '#1c1029',
  trim = '#88858f',
  silver = '#bfbcc3',
  mint = '#86ffce',
  gold = '#ffca58';
const cut = 'M17 3H233L247 19V332L232 347H18L3 331V19Z';
const frames = {
  attack: 'M5 89L20 66L11 29L43 52L27 57L18 80L28 73L6 127ZM5 160L35 174L21 181L45 194H12Z',
  skill: 'M7 125L4 51Q6 30 41 39L27 52L13 55L24 70ZM6 150Q12 185 51 177L35 194H9Z',
  power: 'M3 112L21 78L8 54L32 56L47 23L10 35ZM8 132L38 167L23 165L57 193H8Z',
};
function path(c, d, color, width = 4, edge = ink) {
  const shape = new Path2D(d);
  if (color) {
    c.fillStyle = color;
    c.fill(shape);
  }
  if (width) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(shape);
  }
}
function frame(c, spec, copy) {
  const filigree = frames[spec.type];
  path(c, cut, null, 6, trim);
  path(c, 'M12 49H238V184H12Z', null, 6);
  path(c, 'M16 188H234', null, 3, trim);
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(250, 0);
      c.scale(-1, 1);
    }
    path(c, filigree, trim);
    path(c, 'M7 287L21 318L55 341H17L7 331Z', trim);
    const gems = { basic: 0, common: 1, uncommon: 2, rare: 3 }[spec.rarity];
    for (let i = 0; i < gems; i++) {
      c.translate(0, 15);
      path(c, 'M13 185L20 193L13 201L6 193Z', silver, 2);
    }
    if (copy.up) path(c, 'M10 18H15V12H20V18H26V23H20V29H15V23H10Z', silver, 1);
    if (copy.obstruction) path(c, 'M11 51L27 47L239 172L226 185Z', '#741b53', 5);
    c.restore();
  }
}
function label(c, text, y, size, max, color = cream) {
  c.fillStyle = color;
  c.font = size + 'px Bangers';
  c.fillText(text, 125, y, max);
}
export function wrapEffect(c, text) {
  for (let size = 23; size >= 10; size--) {
    c.font = 'bold ' + size + 'px Hand';
    const lines = [''];
    for (const word of text.split(' ')) {
      const line = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(line).width > 208) lines.push(word);
      else lines[lines.length - 1] = line;
    }
    if (lines.length * size * 1.1 <= 81) return { lines, size };
  }
  throw Error('Effect exceeds card area: ' + text);
}
function rules(c, text) {
  const { lines, size } = wrapEffect(c, text);
  c.fillStyle = cream;
  lines.forEach((line, i) => c.fillText(line, 125, 232 + (i - (lines.length - 1) / 2) * size * 1.1, 210));
}
// Match the dashed, rounded skill-check sockets. The separate dice pass
// paints the actual cubes over these marks, including during card motion.
function sockets(c, slots, copy) {
  if (!slots.length)
    label(c, copy.obstruction ? 'Curse' : 'Free · ' + (copy.ratchetBlock ?? 0), 304, 27, 180, gold);
  slots.forEach(({ label: rule, dice = [], index }, i) => {
    c.save();
    c.translate((i - (slots.length - 1) / 2) * 72.5, 0);
    c.beginPath();
    c.roundRect(96, 275, 58, 58, 11);
    c.fillStyle = dice.length ? '#1c4043' : '#150d22';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = index === -1 ? '#ff6479' : dice.length ? mint : '#a46283';
    if (!dice.length) c.setLineDash([7, 4]);
    c.stroke();
    if (!dice.length) label(c, rule, 305, 25, 51);
    else if (rule.startsWith('◷')) label(c, rule, 325, 18, 48);
    if (dice.length > 1) {
      c.font = '21px Bangers';
      c.fillStyle = cream;
      c.fillText('×' + dice.length, 164, 290, 25);
    }
    c.restore();
  });
}

// Exact damped spring step. Preserve velocity when the pointer crosses cards,
// so a quick exit settles with one small overshoot at any refresh rate.
export function tiltAxis(axis, goal, seconds) {
  const offset = axis.value - goal;
  if (!seconds || (Math.abs(offset) < 0.0005 && Math.abs(axis.speed) < 0.015)) {
    axis.value = goal;
    axis.speed = 0;
    return false;
  }
  const damping = 18,
    frequency = 22;
  const decay = Math.exp(-damping * seconds);
  const cos = Math.cos(frequency * seconds);
  const sin = Math.sin(frequency * seconds) / frequency;
  const velocity = axis.speed + damping * offset;
  axis.value = goal + decay * (offset * cos + velocity * sin);
  axis.speed = decay * (axis.speed * cos - (damping * velocity + frequency ** 2 * offset) * sin);
  return true;
}

// Use the dice HUD's WebGL context, pixel coordinates and invalidation loop.
// Planes are retained by instance ID across ephemeral DOM replacements.
export function cardLayer(invalidate, root) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 1, 10000);
  const plane = new T.PlaneGeometry(250, 350);
  const live = new Map(),
    cache = new Map();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pointer;
  function texture(id, paint) {
    let map = cache.get(id);
    if (!map) {
      const canvas = document.createElement('canvas');
      canvas.width = 500;
      canvas.height = 700;
      const ctx = canvas.getContext('2d');
      ctx.scale(2, 2);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      paint(ctx);
      map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
    }
    cache.delete(id);
    cache.set(id, map);
    return map;
  }
  function construct(group, copy) {
    const spec = cards[copy.key],
      view = describe(copy);
    const { key, up, obstruction } = copy;
    let n = 0;
    function layer(name, variant, z, paint) {
      const map = texture(name + '-' + variant, paint);
      const mesh = new T.Mesh(
        plane,
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false }),
      );
      mesh.name = name;
      mesh.renderOrder = n;
      group.add(mesh);
      mesh.material.map = map;
      mesh.position.z = z;
      n++;
    }
    layer('stock', 'ink', -4, (c) => path(c, cut, '#26142e', 7));
    for (const front of [false, true])
      layer(front ? 'subject' : 'background', key, front ? 6 : 0, (c) => {
        c.translate(12, 49);
        c.scale(226 / 240, 135 / 140);
        c.beginPath();
        c.rect(0, 0, 240, 140);
        c.clip();
        illustration(c, key, front);
      });
    layer('frame', [spec.type, spec.rarity, up, obstruction], 8, (c) => frame(c, spec, copy));
    layer('title', [view.title, up], 9, (c) => label(c, view.title, 28, 32, 193, up ? gold : cream));
    layer('rules', view.text, 9, (c) => rules(c, view.text));
    layer('sockets', JSON.stringify([view.slots, obstruction, copy.ratchetBlock]), 10, (c) =>
      sockets(c, view.slots, copy),
    );
  }
  function release(group) {
    for (const mesh of group.children) mesh.material.dispose();
    group.clear();
  }
  function sync() {
    const anchors = Array.from(root.querySelectorAll('.portrait[data-print]'));
    const seen = new Set();
    for (const [i, el] of anchors.entries()) {
      const copy = JSON.parse(el.dataset.print);
      const id = (el.closest('.combat-hand') ? 'hand' : 'preview') + (copy.id ?? copy.key);
      seen.add(id);
      let item = live.get(id);
      if (!item) {
        const group = new T.Group();
        scene.add(group);
        item = { group, horizontal: { value: 0, speed: 0 }, vertical: { value: 0, speed: 0 } };
        live.set(id, item);
        if (el.closest('.combat-hand') && !motion.matches) {
          el.parentElement.style.setProperty('--delay', i * 48 + 'ms');
          el.parentElement.classList.add('draw-in');
        }
      }
      item.el = el;
      item.copy = copy;
      el.dataset.mesh = String(item.group.id);

      item.clip = el.closest('.catalogue,dialog');
      item.picker = el.closest('.picker');
      if (item.source !== el.dataset.print) {
        item.source = el.dataset.print;
        release(item.group);
      }
    }
    for (const [id, { group }] of live)
      if (!seen.has(id)) {
        group.removeFromParent();
        release(group);
        live.delete(id);
      }
    if (!live.size) {
      for (const t of cache.values()) t.dispose();
      cache.clear();
    }
    invalidate();
  }
  function trim() {
    if (cache.size > 72) {
      const used = new Set(
        [...live.values()].flatMap(({ group }) => group.children.map((m) => m.material.map)),
      );
      for (const [key, map] of cache)
        if (cache.size > 72 && !used.has(map)) {
          map.dispose();
          cache.delete(key);
        }
    }
  }
  function draw(renderer, dt) {
    if (!live.size) return false;
    const w = innerWidth,
      h = innerHeight;
    camera.position.z = Math.max(1600, h * 2);
    camera.fov = (360 / Math.PI) * Math.atan(h / 2 / camera.position.z);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    let active = false,
      clip;
    const seconds = motion.matches ? 0 : Math.min(dt / 1000, 1 / 30);
    for (const { group, el, clip: box, picker, copy, horizontal, vertical } of live.values()) {
      active ||= [el, el.parentElement, picker].some((node) =>
        node?.getAnimations().some((a) => a.playState === 'running'),
      );
      const rect = el.getBoundingClientRect();
      const x = rect.left + rect.width / 2,
        y = rect.top + rect.height / 2;
      group.visible = !!rect.width && getComputedStyle(el).visibility === 'visible';
      if (!group.visible) continue;
      if (box) {
        const panel = box.closest('dialog');
        const a = box.getBoundingClientRect(),
          b = panel?.getBoundingClientRect() ?? a;
        clip = {
          left: Math.max(a.left, b.left),
          right: Math.min(a.right, b.right),
          bottom: Math.min(a.bottom, b.bottom),
          top: Math.max(a.top, b.top),
        };
      }
      // A scrollable collection can contain the entire roster. Only upload
      // textures for visible prints, plus the next row in either direction.
      if (clip && (rect.bottom < clip.top - rect.height || rect.top > clip.bottom + rect.height)) {
        group.visible = false;
        if (group.children.length) {
          release(group);
          delete el.dataset.layers;
        }
        continue;
      }
      if (!group.children.length) {
        construct(group, copy);
        el.dataset.layers = group.children.map((m) => m.name).join(' ');
      }
      const hover = !motion.matches && pointer && el.matches(':hover') && !el.closest('[inert]');
      const movingX = tiltAxis(horizontal, hover ? (pointer.clientX - x) / rect.width : 0, seconds);
      const movingY = tiltAxis(vertical, hover ? (pointer.clientY - y) / rect.height : 0, seconds);
      active ||= movingX || movingY;
      const dx = horizontal.value,
        dy = vertical.value;
      const scale = rect.width / 250;
      group.position.set(x - w / 2, h / 2 - y, 0);
      group.scale.setScalar(scale);
      group.rotation.set(dy * 0.42, dx * 0.48, 0);
      group.children[2].position.x = dx * 17;
      group.children[2].position.y = -dy * 14;
    }
    trim();
    if (clip) {
      renderer.setScissor(
        clip.left,
        h - clip.bottom,
        clip.right - clip.left,
        Math.max(0, clip.bottom - clip.top),
      );
      renderer.setScissorTest(true);
    }
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    return active;
  }
  document.addEventListener('pointermove', (e) => {
    pointer = e.pointerType === 'touch' ? null : e;
    if (live.size) invalidate();
  });
  function leave() {
    pointer = null;
    if (live.size) invalidate();
  }
  document.addEventListener('pointerleave', leave);
  window.addEventListener('blur', leave);
  document.addEventListener('scroll', invalidate, true);
  for (const event of ['animationstart', 'animationend', 'transitionstart', 'transitionend'])
    document.addEventListener(event, invalidate, true);
  document.fonts.addEventListener('loadingdone', () => {
    for (const [k, t] of cache)
      if (/^(title|rules|sockets)-/.test(k)) {
        t.dispose();
        cache.delete(k);
      }
    for (const item of live.values()) release(item.group);
    invalidate();
  });
  return { draw, sync };
}
