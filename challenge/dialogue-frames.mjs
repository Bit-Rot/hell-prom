import { createRenderer } from './dialogue-shape.mjs?v=3';

// A single WebGL surface paints all choices. The DOM retains a flat copy of
// each frame so the entrance bounce doesn't resize or rerun the shader.
export function dialogueFrames(world) {
  const surface = document.createElement('canvas');
  let draw;
  let frames = [];
  const retained = new WeakMap();
  let scheduled = false;
  const sizes = new ResizeObserver(paint);
  const states = new MutationObserver(schedule);

  function schedule() {
    if (scheduled || !frames.length) return;
    scheduled = true;
    requestAnimationFrame(paint);
  }
  function paint() {
    scheduled = false;
    for (const frame of frames) {
      const { box, canvas } = frame;
      const w = box.offsetWidth,
        h = box.offsetHeight;
      if (!w || !h) continue;
      const style = getComputedStyle(box);
      const cut = style.getPropertyValue('--cut');
      const rim = style.getPropertyValue('--rim');
      const paper = style.getPropertyValue('--paper');
      const border = parseFloat(style.getPropertyValue('--rim-width')) || 5;
      const key = [cut, w, h, rim, paper, border, devicePixelRatio].join('|');
      if (frame.key === key) continue;
      try {
        draw ??= createRenderer(surface, true);
        const tail = box.parentElement.classList.contains('speech');
        draw(cut, w, h, rim, border, { variation: 0.85, fixed: true, tail, paper });
        canvas.width = surface.width;
        canvas.height = surface.height;
        canvas.getContext('2d').drawImage(surface, 0, 0);
        frame.key = key;
        box.classList.add('painted');
      } catch (error) {
        // The striped CSS cut remains usable if the graphics context is unavailable.
        console.warn('Dialogue shader unavailable', error);
        return;
      }
    }
  }
  surface.addEventListener('webglcontextlost', (event) => event.preventDefault());
  surface.addEventListener('webglcontextrestored', () => {
    draw = null;
    for (const frame of frames) frame.key = null;
    paint();
  });
  for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout'])
    world.addEventListener(event, schedule);
  window.addEventListener('resize', schedule);
  return () => {
    sizes.disconnect();
    states.disconnect();
    frames = Array.from(world.querySelectorAll('.choices:not(.deck) > *, .witch'), (box) => {
      // A modal can open over an existing battle without replacing its buttons.
      if (retained.has(box)) return retained.get(box);
      const canvas = document.createElement('canvas');
      canvas.className = 'dialogue-frame';
      canvas.setAttribute('aria-hidden', 'true');
      box.append(canvas);
      const frame = { box, canvas };
      retained.set(box, frame);
      return frame;
    });
    for (const { box } of frames) sizes.observe(box);
    paint();
    if (frames.length)
      states.observe(world, { attributes: true, subtree: true, attributeFilter: ['class', 'disabled'] });
  };
}
