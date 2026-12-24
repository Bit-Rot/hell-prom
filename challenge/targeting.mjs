const source = '.combat-hand .portrait[data-ready]';
const enemy = '[data-enemy]:enabled';
const field = '.cast-zone, .fighter .actor-hit';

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

export function targeting(world, handle, clearDice, refresh) {
  let card, arrow, drag, point, frame;
  const hit = (e) => document.elementFromPoint(e.clientX, e.clientY);

  const onField = () => card.querySelector('.aim-hit').dataset.cast === 'field';
  const valid = (el) => el?.closest(onField() ? field : enemy);

  function reset(played) {
    if (!card) return;
    cancelAnimationFrame(frame);
    world.classList.remove('targeting', 'casting');
    world.querySelector('.on-target')?.classList.remove('on-target');
    card.classList.remove('aiming', 'carrying');
    if (card !== played) card.style.removeProperty('transform');
    card.querySelector('.aim-hit').setAttribute('aria-pressed', 'false');
    arrow?.remove();
    refresh();
    if (drag && world.hasPointerCapture(drag.id)) world.releasePointerCapture(drag.id);
    card = arrow = drag = point = null;
  }

  function draw() {
    if (world.inert || world.hidden || !card.isConnected) return reset();
    // Pointer capture redirects events to the encounter. Snap only to the
    // actual hit, or to the focused enemy during keyboard targeting.
    const target = point ? hit(point)?.closest(enemy) : world.querySelector(enemy + ':focus');
    const locked = !!target;
    const from = card.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    if (!target && !point) return;
    const x = from.left + from.width / 2,
      y = from.top - 2;
    const endX = locked ? to.left + to.width / 2 : point.clientX;
    const endY = locked ? to.top + to.height / 2 : point.clientY;
    const side = x > endX ? -1 : 1;
    const cx = (x + endX) / 2 + side * (endY - y) * 0.3;
    const cy = (y + endY) / 2 - Math.abs(endX - x) * 0.36;
    const angle = Math.atan2(endY - cy, endX - cx);
    const scale = Math.min(1, Math.max(0.6, from.width / 150));
    const path = `M${x} ${y}Q${cx} ${cy} ${endX - Math.cos(angle) * 18 * scale} ${endY - Math.sin(angle) * 18 * scale}`;
    const previous = world.querySelector('.on-target');
    if (target !== previous) {
      previous?.classList.remove('on-target');
      target?.classList.add('on-target');
    }
    arrow.classList.toggle('locked', locked);
    for (const line of arrow.firstElementChild.children) line.setAttribute('d', path);
    arrow.children[1].setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    arrow.lastElementChild.setAttribute(
      'transform',
      `translate(${endX} ${endY}) rotate(${(angle * 180) / Math.PI}) scale(${scale})`,
    );
    if (card.getAnimations().length) frame = requestAnimationFrame(draw);
  }

  function aim(el, pointer) {
    reset();
    clearDice();
    card = el;
    world.classList.add(onField() ? 'casting' : 'targeting');
    card.classList.add('aiming');
    card.querySelector('.aim-hit').setAttribute('aria-pressed', 'true');
    if (!pointer) world.querySelector(onField() ? '.cast-zone' : enemy)?.focus({ preventScroll: true });
    if (onField()) return;
    point = pointer;
    arrow = makeArrow();
    draw();
  }

  async function cast(target) {
    const id = onField() ? undefined : target.dataset.enemy;
    // Keep the dropped card and its dice together at the release point
    // until the cast animation finishes. A cancelled drag returns at once.
    const played = card;
    reset(played);
    try {
      await handle('combat', 'play:' + played.dataset.ready, id);
    } finally {
      played.style.removeProperty('transform');
      refresh();
    }
  }

  // Capture on the stationary encounter so dragging far from the card doesn't
  // send the 3D hover tilt a pointer hundreds of pixels beyond its bounds.
  document.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    if (e.button) return reset();
    if (card && valid(e.target)) return;
    const el = e.target.closest(source);
    if (!el || e.target.closest('.socket-hit:enabled')) return reset();
    const repeat = card === el;
    if (!repeat) aim(el, e);
    if (!card) return;
    world.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, repeat };
  });
  document.addEventListener('pointermove', (e) => {
    if (!card || !e.isPrimary || (drag && drag.id !== e.pointerId)) return;
    if (drag && !drag.moving) drag.moving = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 6;
    // Move the existing portrait and its seated dice together. The carried
    // card must not intercept the battlefield hit test under the pointer.
    if (onField()) {
      if (!drag?.moving) return;
      card.classList.add('carrying');
      card.style.transform = `translate(${e.clientX - drag.x}px, ${e.clientY - drag.y}px)`;
      refresh();
      return;
    }
    point = e;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  });
  world.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const { moving, repeat } = drag;
    drag = null;
    const target = moving && valid(hit(e));
    if (target) cast(target);
    else if (moving || repeat) reset();
  });
  for (const type of ['pointercancel', 'lostpointercapture'])
    world.addEventListener(type, (e) => {
      if (drag?.id === e.pointerId) reset();
    });

  world.addEventListener('focusin', (e) => {
    if (!arrow || !e.target.matches(enemy)) return;
    point = null;
    draw();
  });
  world.addEventListener('click', (e) => {
    const target = card && valid(e.target);
    if (target) return cast(target);
    // Native keyboard and assistive activations don't generate pointer events.
    if (e.detail || e.target.closest('.socket-hit:enabled')) return;
    const el = e.target.closest(source);
    if (!el || el === card) return reset();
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
