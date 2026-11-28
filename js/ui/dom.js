// DOM helpers. Text goes in via textContent only; never innerHTML.

/**
 * h('button', { class: 'x', type: 'button', onclick: fn, aria: { label: 'y' }, dataset: { code } }, ...children)
 * Children: strings become text nodes, null/false are skipped.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'aria') for (const [a, av] of Object.entries(v)) el.setAttribute('aria-' + a, av);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  pin: 'M9 3h6l-1 6 3 3v2h-4v6l-1 1-1-1v-6H7v-2l3-3z',
  handle: 'M4 7h16M4 12h16M4 17h16',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
};
const FILLED = new Set(['pin']);

export function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', ICONS[name]);
  if (FILLED.has(name)) p.setAttribute('class', 'icon-fill');
  svg.append(p);
  return svg;
}

export function clear(el) {
  el.replaceChildren();
}

/** Close a <dialog> on backdrop click (clicks on the dialog element itself, outside .sheet-inner). */
export function setupDialog(dialog, onClose) {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // The close event is queued; skip it if the sheet was reopened in the meantime.
  dialog.addEventListener('close', () => !dialog.open && onClose && onClose());
}

export function sheetHeader(title, dialog) {
  return h(
    'div',
    { class: 'sheet-head' },
    h('h2', { class: 'sheet-title', text: title }),
    h(
      'button',
      { type: 'button', class: 'icon-btn', aria: { label: closeLabel }, onclick: () => dialog.close() },
      icon('close'),
    ),
  );
}

let closeLabel = 'Close';
export function setCloseLabel(s) {
  closeLabel = s;
}
