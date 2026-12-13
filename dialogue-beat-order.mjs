export function enableBeatDrag(list, endTarget, moveBeat) {
  let drag;

  function markDropSlot() {
    const bounds = list.getBoundingClientRect();
    const {x,y,cards,from} = drag;
    const bottom = endTarget.getBoundingClientRect().bottom;
    const withinList = x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bottom;
    let slot = -1;
    if (withinList) {
      slot = cards.findIndex(card => {
        const {top,height} = card.getBoundingClientRect();
        return y < top + height / 2;
      });
      if (slot < 0) slot = cards.length;
    }
    drag.to = slot > from ? slot - 1 : slot;
    const marked = drag.to >= 0 && drag.to !== from ? cards[Math.min(slot,cards.length - 1)] : null;
    const side = slot === cards.length ? 'after' : 'before';
    if (drag.marked === marked && marked?.dataset.beatDrop === side) return;
    if (drag.marked) delete drag.marked.dataset.beatDrop;
    drag.marked = marked;
    if (marked) marked.dataset.beatDrop = side;
  }

  function scrollWhileDragging() {
    const edge = 72;
    const threshold = window.innerHeight - edge;
    const delta = drag.y < edge ? -Math.ceil((edge - drag.y) / 5) :
      drag.y > threshold ? Math.ceil((drag.y - threshold) / 5) : 0;
    if (delta) window.scrollBy(0,delta);
    markDropSlot();
    drag.frame = requestAnimationFrame(scrollWhileDragging);
  }

  list.addEventListener('keydown',event => {
    if (!event.target.closest('.beat-drag-handle') || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    const cards = [...list.children];
    const from = cards.indexOf(event.target.closest('[data-beat-id]'));
    const to = from + (event.key === 'ArrowUp' ? -1 : 1);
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
    drag = {pointer:event.pointerId,cards,from,x:event.clientX,y:event.clientY,startY:event.clientY,to:from};
  });

  list.addEventListener('pointermove',event => {
    if (event.pointerId !== drag?.pointer) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.frame && Math.abs(drag.y - drag.startY) >= 5) {
      drag.cards[drag.from].dataset.beatDragging = '';
      drag.frame = requestAnimationFrame(scrollWhileDragging);
    }
    if (drag.frame) markDropSlot();
  });

  function finish(event) {
    if (event.pointerId !== drag?.pointer) return;
    const {cards,from,to,frame,marked} = drag;
    drag = null;
    if (frame) cancelAnimationFrame(frame);
    if (marked) delete marked.dataset.beatDrop;
    delete cards[from].dataset.beatDragging;
    if (event.type === 'pointerup' && to >= 0 && from !== to) moveBeat(from,to);
  }

  for (const event of ['pointerup','pointercancel','lostpointercapture']) list.addEventListener(event,finish);
}
