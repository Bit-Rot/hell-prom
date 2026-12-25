import { faceNet } from './die-material.mjs?v=70';
import { maskPosition } from './atlas.mjs?v=61';
import { seals } from './die-effects.mjs?v=61';
import { afflictions } from './afflictions.mjs?v=70';

function element(parent, tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

function showNet(root, die, result) {
  const net = element(root, 'div', 'die-net ' + die.family);
  const labels = [];
  for (const i of faceNet(die, result)) {
    const value = die.faces[i],
      blanked = die.blanked?.includes(i);
    const tile = element(net, 'div', 'die-face');
    tile.dataset.face = i;
    tile.classList.toggle('erased', !!blanked);
    tile.classList.toggle('rolled-face', result?.face === i);
    const label = blanked ? 'erased' : value || 'blank';
    labels.push(result?.face === i ? 'rolled ' + label : label);
    if (typeof value === 'string') {
      for (const face of value.split('/')) {
        const mark = element(tile, 'i', 'face-mark');
        mark.style.maskPosition = maskPosition(face);
      }
    } else {
      for (let n = 0; n < value; n++) element(tile, 'i', 'pip');
    }
  }
  net.setAttribute('role', 'img');
  net.setAttribute('aria-label', labels.join(', '));
}

function describe(tip, item) {
  const { die, result, checkDie } = item;
  tip.replaceChildren();
  if (checkDie) {
    const pair = die.faces.find((v) => typeof v === 'string' && v.includes('/'));
    element(tip, 'strong', 'die-name', pair ? pair.replace('/', ' / ') : die.label);
    showNet(tip, die, result);
  }
  const type = die.affliction;
  if (!type) return;
  const { name, description } = afflictions[type];
  const { color, path } = seals[type];
  const section = element(tip, 'div', 'die-status');
  const title = element(section, 'strong', 'die-name', name);
  title.style.color = color;
  const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  mark.setAttribute('viewBox', '0 0 24 24');
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = '<path fill="currentColor" fill-rule="evenodd" d="' + path + '"/>';
  title.prepend(mark);
  element(
    section,
    'div',
    'die-desc',
    document.documentElement.dataset.mode === 'isometric-inventory'
      ? description.replace('Silver', 'Gold')
      : description,
  );
}

// Anchor above the die. Use the space below or beside it only when the chart cannot fit.
function position(tip, el) {
  const box = el.getBoundingClientRect();
  const gap = 8;
  const above = box.top - gap - 6;
  let { width: w, height: h } = tip.getBoundingClientRect();
  // A high socket may only need slightly smaller tiles to fit all four rows above it.
  const tile = tip.querySelector('.die-face');
  if (tile && h > above) {
    const size = Math.floor(tile.getBoundingClientRect().height - (h - above) / 4);
    if (size >= 22) {
      tile.parentElement.style.setProperty('--face-size', size + 'px');
      ({ width: w, height: h } = tip.getBoundingClientRect());
    }
  }
  let left = (box.left + box.right - w) / 2;
  let top = box.top - h - gap;
  if (h > above) {
    if (box.bottom + gap + h <= innerHeight - 6) top = box.bottom + gap;
    else {
      left = box.right + gap + w <= innerWidth - 6 ? box.right + gap : box.left - w - gap;
      top = (box.top + box.bottom - h) / 2;
    }
  }
  tip.style.left = Math.max(6, Math.min(left, innerWidth - w - 6)) + 'px';
  tip.style.top = Math.max(6, Math.min(top, innerHeight - h - 6)) + 'px';
}

export function diceInspector(live, invalidate) {
  const tip = element(document.body, 'div', 'die-inspect');
  tip.id = 'die-inspect';
  tip.hidden = true;
  tip.setAttribute('role', 'tooltip');
  const host = (el) => el?.closest?.('button,.rolled');
  const itemAt = (target) => {
    const control = host(target);
    const el = control?.querySelector('[data-die]');
    const item = el && live.get(el.dataset.die);
    return item?.el === el ? item : null;
  };
  let active, touch, suppress;
  function hide() {
    if (!active) return;
    active.inspect = false;
    host(active.el)?.removeAttribute('aria-describedby');
    active = null;
    tip.hidden = true;
    invalidate();
  }
  function inspect(item) {
    if (active === item) return;
    hide();
    if (!item || item.dragging || item.el.closest('[inert]')) return;
    active = item;
    // Only the free-standing previews flip. During checks the mesh must stay put.
    item.inspect = !item.checkDie;
    invalidate();
    if (!item.checkDie && !item.die.affliction) return;
    describe(tip, item);
    tip.hidden = false;
    position(tip, item.el);
    host(item.el).setAttribute('aria-describedby', tip.id);
  }
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'touch' && !e.buttons) inspect(itemAt(e.target));
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'touch' && active && host(e.target) !== host(e.relatedTarget)) hide();
  });
  document.addEventListener('focusin', (e) => {
    if (!touch && e.target.matches(':focus-visible')) inspect(itemAt(e.target));
  });
  document.addEventListener('focusout', hide);
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !tip.hidden) {
        e.stopPropagation();
        hide();
      }
    },
    true,
  );
  window.addEventListener('resize', hide);
  document.addEventListener('scroll', hide, true);

  // Let placement own drag gestures. Suppress just the click from a completed
  // long press so inspecting a socket never unslots it or buys a stock die.
  function cancel() {
    if (touch) clearTimeout(touch.timer);
    touch = null;
    hide();
  }
  document.addEventListener('pointerdown', (e) => {
    cancel();
    suppress = null;
    const item = itemAt(e.target);
    if (!item || e.pointerType !== 'touch') return;
    touch = { pointer: e.pointerId, x: e.clientX, y: e.clientY, button: host(e.target) };
    touch.timer = setTimeout(() => {
      touch.held = true;
      inspect(item);
    }, 350);
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerId === touch?.pointer && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) >= 5) cancel();
  });
  document.addEventListener('pointercancel', cancel);
  document.addEventListener('pointerup', (e) => {
    if (touch?.pointer !== e.pointerId) return;
    if (touch.held) suppress = touch.button;
    cancel();
  });
  document.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail && suppress === host(e.target)) e.stopImmediatePropagation();
      suppress = null;
    },
    true,
  );

  function bind(item) {
    const control = host(item.el);
    if (!control) return;
    if (item.checkDie || item.die.affliction) {
      control.removeAttribute('title');
      if (control.tagName !== 'BUTTON') {
        control.tabIndex = 0;
        control.setAttribute('role', 'img');
        if (!control.hasAttribute('aria-label')) control.setAttribute('aria-label', item.die.label);
      }
    }
    if (item.die.affliction) control.dataset.affliction = item.die.affliction;
    if (control.matches(':focus-visible')) inspect(item);
  }
  return { bind, cancel };
}
