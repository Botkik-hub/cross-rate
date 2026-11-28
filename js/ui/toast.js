import { h } from './dom.js';

const DURATION_MS = 2500;

/** createToasts(container) -> show(text, { action: { label, onClick }, sticky }) */
export function createToasts(container) {
  return function show(text, { action, sticky = false } = {}) {
    // One toast with the same text at a time.
    for (const el of container.children) if (el.dataset.text === text) el.remove();
    const el = h('div', { class: 'toast', dataset: { text } }, h('span', { text }));
    if (action) {
      el.append(
        h('button', {
          type: 'button',
          text: action.label,
          onclick: () => {
            el.remove();
            action.onClick();
          },
        }),
      );
    }
    container.append(el);
    if (!sticky) setTimeout(() => el.remove(), DURATION_MS);
    return () => el.remove();
  };
}
