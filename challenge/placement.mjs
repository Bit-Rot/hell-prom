import { matches } from './dice.mjs';

// Both pointer dragging and tap/keyboard selection use the same rule actions.
// Move the live mesh while dragging and let the slot transition settle it.
export function placement(panel, layer, getCheck, handle) {
  let selected, drag, hover;
  const sockets = () => panel.querySelectorAll('[data-socket]');
  function mark(id) {
    const die = getCheck()?.dice?.find((d) => d.id === id);
    for (const slot of sockets()) {
      const legal =
        !!die &&
        !slot.closest('.impossible') &&
        !slot.dataset.roll &&
        !slot.closest('.no-bonus') &&
        matches(die.value, slot.dataset.need);
      slot.classList.toggle('available', legal);
      if (!slot.dataset.roll) slot.disabled = !legal;
    }
    for (const el of panel.querySelectorAll('.rolled[data-roll]'))
      el.setAttribute('aria-pressed', String(el.dataset.roll === id));
    selected = id;
    layer.select(id);
  }
  function reset() {
    if (drag?.moving) layer.drag(drag.id, null);
    drag = null;
    hover?.classList.remove('over');
    hover = null;
    mark(null);
  }
  function put(id, slot) {
    reset();
    handle('slot', slot.dataset.socket + '/' + id);
  }
  panel.addEventListener('click', (e) => {
    const el = e.target.closest('[data-roll],[data-socket],[data-return]');
    if (!el || layer.rolling()) return;
    const { roll, socket, return: back } = el.dataset;
    if (back || (socket && roll)) handle('unslot', back || roll);
    else if (roll) mark(roll === selected ? null : roll);
    else if (selected && el.classList.contains('available')) put(selected, el);
  });
  panel.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-roll]');
    if (!el || drag || e.button !== 0 || layer.rolling()) return;
    drag = { el, id: el.dataset.roll, x: e.clientX, y: e.clientY, pointer: e.pointerId };
    el.setPointerCapture(e.pointerId);
  });
  function target(e) {
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const exact = hit?.closest('[data-socket]');
    if (exact) return exact.classList.contains('available') ? exact : null;
    // Small tolerance outside a socket helps fingers on narrow screens.
    let nearest = null,
      distance = Infinity;
    for (const slot of panel.querySelectorAll('.socket.available')) {
      const box = slot.getBoundingClientRect();
      const delta = Math.hypot(box.left + box.width / 2 - e.clientX, box.top + box.height / 2 - e.clientY);
      if (delta < distance && delta <= box.width * 0.72) {
        nearest = slot;
        distance = delta;
      }
    }
    return nearest;
  }
  panel.addEventListener('pointermove', (e) => {
    if (drag?.pointer !== e.pointerId) return;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moving = true;
      mark(drag.id);
    }
    layer.drag(drag.id, { x: e.clientX, y: e.clientY });
    hover?.classList.remove('over');
    hover = target(e);
    hover?.classList.add('over');
  });
  panel.addEventListener('pointerup', (e) => {
    if (drag?.pointer !== e.pointerId) return;
    const { el, id, moving } = drag;
    if (!moving) {
      drag = null;
      return;
    }
    // Pointer capture can still synthesize a click on the original button.
    const swallow = (event) => {
      if (event.detail) event.stopImmediatePropagation();
    };
    el.addEventListener('click', swallow, { once: true });
    setTimeout(() => el.removeEventListener('click', swallow), 0);
    const slot = target(e);
    if (slot) put(id, slot);
    else {
      const tray = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tray');
      reset();
      if (tray && el.dataset.socket) handle('unslot', id);
    }
  });
  for (const event of ['pointercancel', 'lostpointercapture'])
    panel.addEventListener(event, (e) => {
      if (e.pointerId === drag?.pointer) reset();
    });
  return { reset };
}
