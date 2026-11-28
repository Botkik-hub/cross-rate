// Pointer-events reorder for the manage sheet. Only the handle has touch-action: none.

const EDGE_PX = 48;
const SCROLL_STEP = 10;

/**
 * attachDrag(listEl, scroller, { canDrag(code), minIndex(), onDrop(code, toIndex) })
 * listEl children are <li data-code> with a .drag-handle inside.
 */
export function attachDrag(listEl, scroller, { canDrag, minIndex, onDrop }) {
  let drag = null;

  function layout() {
    const d = drag;
    const scrollDelta = scroller.scrollTop - d.startScroll;
    const dy = d.lastY - d.startY + scrollDelta;
    d.li.style.setProperty('transform', `translateY(${dy}px)`);
    const center = d.centers[d.from] + dy;
    let to = d.from;
    for (let i = 0; i < d.items.length; i++) {
      if (i === d.from) continue;
      if (i < d.from && center < d.centers[i]) to = Math.min(to, i);
      if (i > d.from && center > d.centers[i]) to = Math.max(to, i);
    }
    to = Math.max(d.min, to);
    d.to = to;
    d.items.forEach((el, i) => {
      if (i === d.from) return;
      let shift = 0;
      if (d.from < to && i > d.from && i <= to) shift = -d.height;
      if (d.from > to && i >= to && i < d.from) shift = d.height;
      el.style.setProperty('transform', shift ? `translateY(${shift}px)` : '');
    });
  }

  function autoScroll() {
    if (!drag) return;
    const r = scroller.getBoundingClientRect();
    let step = 0;
    if (drag.lastY < r.top + EDGE_PX) step = -SCROLL_STEP;
    else if (drag.lastY > r.bottom - EDGE_PX) step = SCROLL_STEP;
    if (step) {
      scroller.scrollTop += step;
      layout();
    }
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function end(commit) {
    if (!drag) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    for (const el of d.items) {
      el.style.removeProperty('transform');
      el.classList.remove('dragging', 'shifting');
    }
    if (commit && d.to !== d.from) onDrop(d.li.dataset.code, d.to);
  }

  listEl.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.drag-handle');
    if (!handle || handle.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const li = handle.closest('li');
    if (!li || !canDrag(li.dataset.code)) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const items = [...listEl.children];
    const rects = items.map((el) => el.getBoundingClientRect());
    const from = items.indexOf(li);
    drag = {
      li,
      items,
      from,
      to: from,
      min: minIndex(),
      height: rects[from].height,
      centers: rects.map((r) => r.top + r.height / 2),
      startY: e.clientY,
      lastY: e.clientY,
      startScroll: scroller.scrollTop,
      pointerId: e.pointerId,
      raf: 0,
    };
    li.classList.add('dragging');
    items.forEach((el) => el !== li && el.classList.add('shifting'));
    drag.raf = requestAnimationFrame(autoScroll);
  });

  listEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.lastY = e.clientY;
    layout();
  });
  listEl.addEventListener('pointerup', (e) => drag && e.pointerId === drag.pointerId && end(true));
  listEl.addEventListener('pointercancel', () => end(false));
  listEl.addEventListener('lostpointercapture', () => end(true));
}
