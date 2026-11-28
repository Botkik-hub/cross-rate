// On-screen keypad and hardware keyboard / paste handling.

const LONG_PRESS_MS = 500;

const HW_KEYS = {
  Enter: '=',
  '=': '=',
  Backspace: 'back',
  Delete: 'clear',
  Escape: 'clear',
  ',': '.',
  '.': '.',
  '+': '+',
  '-': '-',
  '*': '*',
  x: '*',
  '/': '/',
  '(': '(',
  ')': ')',
};

/** True when global key handling must stay out of the way. */
function busy(target) {
  if (document.querySelector('dialog[open]')) return true;
  const el = target instanceof Element ? target : null;
  return !!el?.closest('input, textarea, select, [contenteditable="true"]');
}

/** setupKeypad(keypadEl, { onKey(key), onPaste(text) }) */
export function setupKeypad(keypadEl, { onKey, onPaste }) {
  let longPressTimer = null;
  let suppressClick = false;

  keypadEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-key]');
    if (!btn) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    onKey(btn.dataset.key);
  });

  keypadEl.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button[data-key="back"]');
    if (!btn) return;
    clearTimeout(longPressTimer);
    longPressTimer = setTimeout(() => {
      suppressClick = true;
      onKey('clear');
    }, LONG_PRESS_MS);
  });
  const cancel = () => clearTimeout(longPressTimer);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) keypadEl.addEventListener(ev, cancel);
  keypadEl.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (busy(e.target)) return;
    if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return;
    let key = null;
    if (e.key >= '0' && e.key <= '9' && e.key.length === 1) key = e.key;
    else if (HW_KEYS[e.key]) key = HW_KEYS[e.key];
    if (!key) return;
    e.preventDefault();
    onKey(key);
  });

  document.addEventListener('paste', (e) => {
    if (busy(e.target)) return;
    const text = e.clipboardData?.getData('text');
    if (!text) return;
    e.preventDefault();
    onPaste(text);
  });
}
