const source = '.combat-hand .portrait[data-ready]';
const enemy = '[data-enemy]:enabled';

// An inked arc whose point follows the tangent at the end of the curve.
function makeArrow() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('targeting-arrow');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <g fill="none">
      <path stroke="var(--ink)" stroke-width="12"/>
      <path stroke="currentColor" stroke-width="7"/>
      <path class="spark" stroke="var(--cream)" stroke-width="3" stroke-dasharray="11 12"/>
    </g>
    <path stroke="var(--ink)" stroke-width="3" fill="currentColor" d="M0 -10L9 0L0 10L-9 0Z"/>
    <g stroke="var(--ink)" stroke-linejoin="round">
      <path fill="currentColor" stroke-width="4" d="M0 0L-40 18L-31 6L-43 0L-31 -6L-40 -18Z"/>
      <path fill="var(--cream)" stroke-width="2" d="M-8 0L-26 5L-21 0L-26 -5Z"/>
    </g>`;
  document.body.append(svg);
  return svg;
}

export function targeting(world, handle, clearDice = () => {}) {
  let card, arrow, drag, point, frame;
  const hit = (e) => document.elementFromPoint(e.clientX, e.clientY);

  function reset() {
    if (!card) return;
    cancelAnimationFrame(frame);
    world.classList.remove('targeting', 'on-target');
    card.classList.remove('aiming');
    card.querySelector('.aim-hit').setAttribute('aria-pressed', 'false');
    arrow.remove();
    if (drag && world.hasPointerCapture(drag.id)) world.releasePointerCapture(drag.id);
    card = arrow = drag = point = null;
  }

  function draw() {
    const target = world.querySelector(enemy);
    if (world.inert || world.hidden || !card.isConnected || !target) return reset();
    const from = card.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const hover = point && hit(point);
    const locked = point ? !!hover?.closest(enemy) : target.matches(':focus-visible');
    const preview = !point || card.contains(hover);
    const x = from.left + from.width / 2,
      y = from.top - 2;
    const endX = locked || preview ? to.left + to.width / 2 : point.clientX;
    const endY = locked || preview ? to.top + to.height / 2 : point.clientY;
    const side = x > to.left + to.width / 2 ? -1 : 1;
    const cx = (x + endX) / 2 + side * (endY - y) * 0.3;
    const cy = (y + endY) / 2 - Math.abs(endX - x) * 0.36;
    const angle = Math.atan2(endY - cy, endX - cx);
    const scale = Math.min(1, Math.max(0.6, from.width / 150));
    const path = `M${x} ${y}Q${cx} ${cy} ${endX - Math.cos(angle) * 18 * scale} ${endY - Math.sin(angle) * 18 * scale}`;
    world.classList.toggle('on-target', locked);
    arrow.classList.toggle('locked', locked);
    for (const line of arrow.firstElementChild.children) line.setAttribute('d', path);
    arrow.children[1].setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    arrow.lastElementChild.setAttribute(
      'transform',
      `translate(${endX} ${endY}) rotate(${(angle * 180) / Math.PI}) scale(${scale})`,
    );
    if (card.getAnimations().length) frame = requestAnimationFrame(draw);
  }

  function aim(el) {
    reset();
    clearDice();
    card = el;
    world.classList.add('targeting');
    card.classList.add('aiming');
    card.querySelector('.aim-hit').setAttribute('aria-pressed', 'true');
    arrow = makeArrow();
    draw();
  }

  function cast() {
    const id = card.dataset.ready;
    reset();
    handle('combat', 'play:' + id);
  }

  // Capture on the stationary encounter so dragging far from the card doesn't
  // send the 3D hover tilt a pointer hundreds of pixels beyond its bounds.
  document.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    if (e.button) return reset();
    if (card && e.target.closest(enemy)) return;
    const el = e.target.closest(source);
    if (!el || e.target.closest('.socket-hit:enabled')) return reset();
    const repeat = card === el;
    if (!repeat) aim(el);
    if (!card) return;
    world.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, repeat };
  });
  document.addEventListener('pointermove', (e) => {
    if (!card || !e.isPrimary || (drag && drag.id !== e.pointerId)) return;
    if (drag && !drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moving = true;
    }
    point = e;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  });
  world.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const { moving, repeat } = drag;
    drag = null;
    if (moving && hit(e)?.closest(enemy)) cast();
    else if (moving || repeat) reset();
  });
  for (const type of ['pointercancel', 'lostpointercapture'])
    world.addEventListener(type, (e) => {
      if (drag?.id === e.pointerId) reset();
    });

  world.addEventListener('click', (e) => {
    if (card && e.target.closest(enemy)) return cast();
    // Native keyboard and assistive activations don't generate pointer events.
    if (e.detail || e.target.closest('.socket-hit:enabled')) return;
    const el = e.target.closest(source);
    if (!el || el === card) return reset();
    world.querySelector(enemy)?.focus({ preventScroll: true });
    aim(el);
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (!card || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      card.querySelector('.aim-hit').focus({ preventScroll: true });
      reset();
    },
    true,
  );
  window.addEventListener('contextmenu', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  return reset;
}
