import { bagSlots, limit } from './inventory.mjs?v=73';

function copyTile(source) {
  const ghost = document.createElement('div');
  ghost.className = 'cell loot-ghost';
  ghost.innerHTML = source.innerHTML;
  ghost.setAttribute('aria-hidden', 'true');
  const box = source.getBoundingClientRect();
  ghost.style.setProperty('--tile', box.width + 'px');
  ghost.style.left = box.left + 'px';
  ghost.style.top = box.top + 'px';
  document.body.append(ghost);
  return ghost;
}

// Pointer capture keeps a drag attached to the same stack on mouse and touch.
// A tap is still an ordinary button click, including keyboard activation.
export function lootInput(panel, current, handle) {
  let drag,
    suppress = false;
  panel.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    suppress = false;
    const source = e.target.closest('[data-loot]');
    if (!source) return;
    source.setPointerCapture(e.pointerId);
    drag = { source, pointer: e.pointerId, x: e.clientX, y: e.clientY };
  });
  panel.addEventListener('pointermove', (e) => {
    if (drag?.pointer !== e.pointerId) return;
    const { source, x, y } = drag;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - x, e.clientY - y) < 6) return;
      suppress = true;
      drag.ghost = copyTile(source);
      drag.summary = panel.querySelector('.find-detail');
      drag.original = drag.summary.innerHTML;
      source.classList.add('drag-source');
      const r = current();
      const { item } = r.loot[source.dataset.loot];
      const slots = bagSlots(r);
      for (const node of panel.querySelectorAll('[data-bag-slot]')) {
        const stack = slots[node.dataset.bagSlot];
        if (stack?.item === item && stack.qty >= limit(r, item)) continue;
        node.classList.add('drop-ready');
        if (stack && stack.item !== item) node.classList.add('exchange');
      }
    }
    drag.ghost.style.transform =
      'translate(' + (e.clientX - x) + 'px,' + (e.clientY - y) + 'px) scale(.8) rotate(-7deg)';
    drag.target?.classList.remove('drop-here');
    drag.target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.drop-ready');
    drag.target?.classList.add('drop-here');
    const exchange = drag.target?.classList.contains('exchange');
    drag.summary.textContent = source.title + (exchange ? ' ⇄ ' + drag.target.title : '');
  });
  function finish(e) {
    if (drag?.pointer !== e.pointerId) return;
    const { source, ghost, summary, original } = drag;
    drag = null;
    if (!ghost) return;
    const slot = document.elementFromPoint(e.clientX, e.clientY)?.closest('.drop-ready');
    ghost.remove();
    summary.innerHTML = original;
    source.classList.remove('drag-source');
    for (const cell of panel.querySelectorAll('.drop-ready'))
      cell.classList.remove('drop-ready', 'drop-here', 'exchange');
    if (e.type === 'pointerup' && slot)
      handle('placeLoot', source.dataset.loot + ':' + slot.dataset.bagSlot, true);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    panel.addEventListener(type, finish);
  panel.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        suppress = false;
        e.stopPropagation();
      }
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || drag || !panel.classList.contains('loot-panel') || !panel.open) return;
    e.preventDefault();
    if (!e.repeat) panel.querySelector('[data-op=takeAll]:enabled')?.click();
  });
}

async function fly(source, destination, delay, amount) {
  const tile = copyTile(source);
  if (amount) tile.querySelector('b').textContent = amount;
  const a = source.getBoundingClientRect(),
    b = destination.getBoundingClientRect();
  const x = b.left - a.left + (b.width - a.width) / 2;
  const y = b.top - a.top + (b.height - a.height) / 2;
  const ratio = b.width / a.width;
  const animation = tile.animate(
    [
      { transform: 'translate(0,0)' },
      { transform: 'translate(' + x * 0.43 + 'px,' + (y * 0.42 - 18) + 'px) scale(1.12) rotate(-8deg)' },
      { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + ratio + ')' },
    ],
    { duration: 245, delay, easing: 'ease-in-out' },
  );
  try {
    await animation.finished;
  } finally {
    tile.remove();
  }
}

export async function transfer(panel, before, after, action, dragged, redraw) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const old = bagSlots(before);
  const changed = [];
  const totals = new Map();
  for (const { slot, item, qty } of after.bag) {
    const added = qty - (old[slot]?.item === item ? old[slot].qty : 0);
    if (!added) continue;
    changed.push({ slot, item, added });
    totals.set(item, (totals.get(item) ?? 0) + added);
  }
  const destination = (slot) => panel.querySelector('[data-bag-slot="' + slot + '"]');
  const incoming = action.type === 'placeLoot' ? Number(action.value.split(':')[0]) : action.value;
  if (!still) {
    const flights = [];
    // One find can top off an existing stack and start another. Show the
    // amount going to each destination, even for repeated stacks of Gold.
    const remaining = before.loot.map((s) => s.qty);
    for (const [i, { slot, item, added }] of changed.entries()) {
      const cell = destination(slot);
      let left = added;
      while (left > 0) {
        const index = incoming ?? before.loot.findIndex((s, j) => s.item === item && remaining[j]);
        const amount = Math.min(left, remaining[index]);
        if (!amount) break;
        const source = panel.querySelector('[data-loot="' + index + '"]');
        if (!dragged) flights.push(fly(source, cell, Math.min(i, 5) * 55, amount));
        if (old[slot] && old[slot].item !== item) flights.push(fly(cell, source, 0));
        source.classList.add('drag-source');
        remaining[index] -= amount;
        left -= amount;
      }
    }
    await Promise.allSettled(flights);
  }
  redraw();
  for (const { slot } of changed) {
    const cell = destination(slot);
    cell.classList.add('landed');
    if (!still) cell.animate([{ scale: 0.82 }, { scale: 1.19 }, { scale: 1 }], { duration: 270 });
  }
  const summary = panel.querySelector('.slot-detail');
  summary.setAttribute('role', 'status');
  summary.textContent = Array.from(totals, ([item, n]) => '+' + n + ' ' + item).join(' · ');
  if (!after.loot.length) await new Promise((resolve) => setTimeout(resolve, 560));
}
