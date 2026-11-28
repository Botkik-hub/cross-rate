// Main list rendering. Rows are keyed by currency code and reused.
import { h, icon } from './dom.js';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 10;

/**
 * createRows(ul, { onInfo(code), onActivate(code), onCopy(code) }) -> render(rows, { dim })
 * rows: [{ code, symbol, name, learn, value, sub, mark, active, pinned, noRate, labelAmount, labelInfo, pinnedLabel }]
 */
export function createRows(ul, { onInfo, onActivate, onCopy }) {
  const nodes = new Map();
  let press = null;
  let suppressClick = false;

  ul.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-code]');
    if (!btn) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (btn.classList.contains('row-info')) onInfo(btn.dataset.code);
    else onActivate(btn.dataset.code);
  });

  // Long press on an amount copies it. The copy runs on pointerup (not in the timer)
  // because iOS Safari only allows clipboard writes inside a user gesture.
  const endPress = () => {
    if (!press) return;
    clearTimeout(press.timer);
    press.btn.classList.remove('pressing');
    press = null;
  };
  ul.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.row-amount');
    if (!btn || btn.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    endPress();
    press = { btn, id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now() };
    press.timer = setTimeout(() => btn.classList.add('pressing'), LONG_PRESS_MS);
  });
  ul.addEventListener('pointermove', (e) => {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_TOLERANCE_PX) {
      endPress();
    }
  });
  ul.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const long = performance.now() - press.start >= LONG_PRESS_MS;
    const code = press.btn.dataset.code;
    endPress();
    if (long) {
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 400);
      onCopy(code);
    }
  });
  ul.addEventListener('pointercancel', endPress);
  ul.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.row-amount')) e.preventDefault();
  });

  function build(code) {
    const refs = {
      code: h('span', { class: 'row-code', text: code }),
      sym: h('span', { class: 'row-sym' }),
      pin: h('span', { class: 'row-pin' }, icon('pin')),
      name: h('span', { class: 'row-name' }),
      learn: h('span', { class: 'row-learn' }),
      value: h('span', { class: 'row-value' }),
      sub: h('span', { class: 'row-sub', aria: { live: 'off' } }),
      mark: h('span', { class: 'row-mark' }),
    };
    refs.info = h(
      'button',
      { type: 'button', class: 'row-info', dataset: { code } },
      h('span', { class: 'row-head' }, refs.code, refs.sym, refs.pin),
      refs.name,
      refs.learn,
    );
    refs.amount = h('button', { type: 'button', class: 'row-amount', dataset: { code } }, refs.value, refs.sub, refs.mark);
    refs.li = h('li', { class: 'row' }, refs.info, refs.amount);
    return refs;
  }

  const setText = (el, text) => {
    const v = text ?? '';
    if (el.textContent !== v) el.textContent = v;
  };

  return function render(rows, { dim }) {
    const seen = new Set();
    let prev = null;
    for (const r of rows) {
      seen.add(r.code);
      let n = nodes.get(r.code);
      if (!n) {
        n = build(r.code);
        nodes.set(r.code, n);
      }
      setText(n.sym, r.symbol);
      n.sym.hidden = !r.symbol;
      n.pin.hidden = !r.pinned;
      n.pin.setAttribute('aria-label', r.pinnedLabel);
      n.pin.setAttribute('role', 'img');
      setText(n.name, r.name);
      setText(n.learn, r.learn);
      n.learn.hidden = !r.learn;
      setText(n.value, r.value);
      setText(n.sub, r.sub);
      setText(n.mark, r.mark);
      n.mark.hidden = !r.mark;
      n.li.classList.toggle('active', r.active);
      n.li.classList.toggle('no-rate', r.noRate);
      if (r.active) {
        n.li.setAttribute('aria-current', 'true');
        n.amount.setAttribute('aria-expanded', String(r.keypadOpen));
      } else {
        n.li.removeAttribute('aria-current');
        n.amount.removeAttribute('aria-expanded');
      }
      n.amount.setAttribute('aria-label', r.labelAmount);
      n.info.setAttribute('aria-label', r.labelInfo);
      n.amount.disabled = r.noRate;
      // Keep DOM order equal to list order with minimal moves.
      const want = prev ? prev.nextSibling : ul.firstChild;
      if (want !== n.li) ul.insertBefore(n.li, want);
      prev = n.li;
    }
    for (const [code, n] of nodes) {
      if (!seen.has(code)) {
        n.li.remove();
        nodes.delete(code);
      }
    }
    ul.classList.toggle('dim', dim);
  };
}
