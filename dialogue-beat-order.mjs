export function enableBeatDrag(list, endTarget, moveBeat, previewLabel = source => source.querySelector('.beat-label').cloneNode(true), horizontalViewport) {
  let drag;
  const horizontal = Boolean(horizontalViewport);
  const before = horizontal ? 'ArrowLeft' : 'ArrowUp';
  const after = horizontal ? 'ArrowRight' : 'ArrowDown';

  function markDropSlot() {
    const bounds = list.getBoundingClientRect();
    const {x,y,cards,from} = drag;
    const end = endTarget.getBoundingClientRect();
    const viewport = horizontalViewport?.getBoundingClientRect();
    const withinList = horizontal
      ? x >= Math.max(bounds.left,viewport.left) && x <= Math.min(end.right,viewport.right) &&
        y >= bounds.top && y <= bounds.bottom
      : x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= end.bottom;
    let slot = -1;
    if (withinList) {
      slot = cards.findIndex(card => {
        const {left,width,top,height} = card.getBoundingClientRect();
        return horizontal ? x < left + width / 2 : y < top + height / 2;
      });
      if (slot < 0) slot = cards.length;
    }
    drag.to = slot > from ? slot - 1 : slot;
    const marked = drag.to >= 0 && drag.to !== from ? cards[slot] ?? endTarget : null;
    if (drag.marked === marked) return;
    drag.marked?.removeAttribute('data-beat-drop');
    drag.marked = marked;
    if (marked) {
      marked.dataset.beatDrop = '';
      marked.append(drag.guide);
    } else drag.guide.remove();
  }

  function positionPreview() {
    const {preview,x,y,pointerType} = drag;
    const margin = 10;
    const gap = pointerType === 'touch' ? 24 : 16;
    const maxLeft = window.innerWidth - preview.offsetWidth - margin;
    const maxTop = window.innerHeight - preview.offsetHeight - margin;
    const preferredLeft = pointerType === 'touch' ? x - 24 : x + gap;
    const preferredTop = y - preview.offsetHeight - gap;
    const top = Math.max(margin,Math.min(maxTop,preferredTop >= margin ? preferredTop : y + gap));
    const left = Math.max(margin,Math.min(maxLeft,preferredLeft));
    preview.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
  }

  function startDrag() {
    const source = drag.cards[drag.from];
    source.dataset.beatDragging = '';
    const preview = document.createElement('div');
    preview.className = 'beat-drag-preview';
    preview.setAttribute('aria-hidden','true');
    const grip = document.createElement('span');
    grip.className = 'beat-preview-grip';
    grip.textContent = source.querySelector('.beat-drag-handle').textContent;
    preview.append(grip,previewLabel(source));
    document.body.append(preview);
    const guide = document.createElement('span');
    guide.className = 'beat-drop-guide';
    guide.setAttribute('aria-hidden','true');
    Object.assign(drag,{preview,guide});
    positionPreview();
    drag.frame = requestAnimationFrame(scrollWhileDragging);
  }

  function scrollWhileDragging() {
    if (horizontal) {
      const {left,right,top,bottom,width} = horizontalViewport.getBoundingClientRect();
      const edge = Math.min(48,width / 4);
      if (drag.y >= top && drag.y <= bottom) {
        if (drag.x < left + edge) horizontalViewport.scrollLeft -= Math.ceil((left + edge - drag.x) / 5);
        if (drag.x > right - edge) horizontalViewport.scrollLeft += Math.ceil((drag.x - right + edge) / 5);
      }
    } else {
      const edge = 72;
      const threshold = window.innerHeight - edge;
      const delta = drag.y < edge ? -Math.ceil((edge - drag.y) / 5) :
        drag.y > threshold ? Math.ceil((drag.y - threshold) / 5) : 0;
      if (delta) window.scrollBy(0,delta);
    }
    markDropSlot();
    drag.frame = requestAnimationFrame(scrollWhileDragging);
  }

  list.addEventListener('keydown',event => {
    if (drag || !event.target.closest('.beat-drag-handle') || ![before,after].includes(event.key)) return;
    const cards = [...list.children];
    const from = cards.indexOf(event.target.closest('[data-beat-id]'));
    const to = from + (event.key === before ? -1 : 1);
    event.preventDefault();
    if (from >= 0 && to >= 0 && to < cards.length) moveBeat(from,to);
  });

  list.addEventListener('pointerdown',event => {
    const handle = event.target.closest('.beat-drag-handle');
    if (!handle || drag || !event.isPrimary || event.button !== 0) return;
    const cards = [...list.children];
    const from = cards.indexOf(handle.closest('[data-beat-id]'));
    if (from < 0) return;
    handle.setPointerCapture(event.pointerId);
    drag = {pointer:event.pointerId,pointerType:event.pointerType,cards,from,
      x:event.clientX,y:event.clientY,start:horizontal ? event.clientX : event.clientY,to:from};
  });

  list.addEventListener('pointermove',event => {
    if (event.pointerId !== drag?.pointer) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.preview && Math.abs((horizontal ? drag.x : drag.y) - drag.start) >= 5) startDrag();
    if (drag.preview) {
      positionPreview();
      markDropSlot();
    }
  });

  function finish(event) {
    if (event.pointerId !== drag?.pointer) return;
    const {cards,from,to,frame,marked,preview,guide} = drag;
    drag = null;
    if (frame) cancelAnimationFrame(frame);
    marked?.removeAttribute('data-beat-drop');
    guide?.remove();
    preview?.remove();
    delete cards[from].dataset.beatDragging;
    if (event.type === 'pointerup' && to >= 0 && from !== to) moveBeat(from,to,true);
  }

  for (const event of ['pointerup','pointercancel','lostpointercapture']) list.addEventListener(event,finish);
}
