// Manage sheet: search, your list (reorder, pin, remove), add currency.
import { h, icon, setupDialog, sheetHeader } from './dom.js';
import { attachDrag } from './drag.js';
import { t } from '../i18n.js';
import { listName, searchCodes } from '../currencies.js';
import { MAX_LIST } from '../list-url.js';
import { addCurrency, removeCurrency, togglePin, moveCurrency } from '../actions.js';

export function createManageSheet(dialog, app) {
  let query = '';
  let built = null;
  let focusAfter = null;

  setupDialog(dialog, () => {
    built = null;
    query = '';
    dialog.replaceChildren();
  });

  function build() {
    const search = h('input', {
      type: 'search',
      class: 'field',
      enterkeyhint: 'search',
      autocomplete: 'off',
      placeholder: t('searchPlaceholder'),
      aria: { label: t('searchPlaceholder') },
      oninput: (e) => {
        query = e.target.value;
        render();
      },
    });
    const mine = h('ul', { class: 'mlist' });
    const others = h('ul', { class: 'mlist' });
    const limitNote = h('p', { class: 'note', text: t('limitReached') });
    const mineSection = h('section', { class: 'sheet-section' }, h('h3', { text: t('yourList') }), mine);
    const othersSection = h(
      'section',
      { class: 'sheet-section' },
      h('h3', { text: t('addCurrency') }),
      limitNote,
      others,
    );
    const body = h('div', { class: 'sheet-body' }, h('div', { class: 'search' }, search), mineSection, othersSection);
    dialog.replaceChildren(sheetHeader(t('currencies'), dialog), body);

    mine.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const code = btn.closest('li').dataset.code;
      if (btn.dataset.act === 'pin') {
        focusAfter = { code, act: 'pin' };
        app.act(togglePin, code);
      } else if (btn.dataset.act === 'remove') {
        app.act(removeCurrency, code);
      }
    });
    mine.addEventListener('keydown', (e) => {
      const handle = e.target.closest('.drag-handle');
      if (!handle || query || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      const code = handle.closest('li').dataset.code;
      const idx = app.store.get().list.codes.indexOf(code);
      focusAfter = { code, act: 'drag' };
      app.act(moveCurrency, code, idx + (e.key === 'ArrowUp' ? -1 : 1));
    });
    others.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-code]');
      if (!btn) return;
      app.act(addCurrency, btn.dataset.code);
      app.interaction();
    });
    attachDrag(mine, body, {
      // Reordering a filtered list would be ambiguous, so dragging needs an empty search.
      canDrag: (code) => !query && code !== app.store.get().list.pinned,
      minIndex: () => (app.store.get().list.pinned ? 1 : 0),
      onDrop: (code, to) => app.act(moveCurrency, code, to),
    });
    built = { search, mine, others, limitNote, mineSection };
  }

  function mineRow(code, s, uiLang) {
    const { codes, pinned } = s.list;
    const isPinned = pinned === code;
    const noRate = s.rates && !(s.rates.table[code] > 0);
    return h(
      'li',
      { class: 'mrow', dataset: { code } },
      h(
        'button',
        {
          type: 'button',
          class: 'icon-btn drag-handle',
          disabled: isPinned,
          aria: { label: t('moveCode', { code }) },
        },
        icon('handle'),
      ),
      h(
        'span',
        { class: 'mrow-text' },
        h('span', { class: 'mrow-code', text: code }),
        h('span', { class: 'mrow-name', text: listName(code, uiLang) + (noRate ? ' · ' + t('noRate') : '') }),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'icon-btn pin-btn',
          dataset: { act: 'pin' },
          aria: { pressed: String(isPinned), label: t(isPinned ? 'unpinCode' : 'pinCode', { code }) },
        },
        icon('pin'),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'icon-btn',
          dataset: { act: 'remove' },
          disabled: codes.length <= 1,
          aria: { label: t('removeCode', { code }) },
        },
        icon('minus'),
      ),
    );
  }

  function render() {
    if (!built || !dialog.open) return;
    const s = app.store.get();
    const uiLang = app.uiLang();
    const { codes } = s.list;
    const table = s.rates?.table ?? {};

    const mineCodes = searchCodes(codes, query);
    built.mine.replaceChildren(...mineCodes.map((c) => mineRow(c, s, uiLang)));
    built.mineSection.hidden = mineCodes.length === 0 && query !== '';

    const full = codes.length >= MAX_LIST;
    built.limitNote.hidden = !full;
    const available = Object.keys(table)
      .filter((c) => !codes.includes(c))
      .sort();
    const shown = searchCodes(available, query);
    built.others.replaceChildren(
      ...(shown.length
        ? shown.map((code) =>
            h(
              'li',
              { class: 'mrow' },
              h(
                'button',
                {
                  type: 'button',
                  class: 'mrow-add',
                  dataset: { code },
                  disabled: full,
                  aria: { label: t('addCode', { code }) + ', ' + listName(code, uiLang) },
                },
                icon('plus'),
                h(
                  'span',
                  { class: 'mrow-text' },
                  h('span', { class: 'mrow-code', text: code }),
                  h('span', { class: 'mrow-name', text: listName(code, uiLang) }),
                ),
              ),
            ),
          )
        : [h('li', { class: 'note', text: t('nothingFound') })]),
    );

    if (focusAfter) {
      const sel = focusAfter.act === 'pin' ? '.pin-btn' : '.drag-handle';
      built.mine.querySelector(`li[data-code="${focusAfter.code}"] ${sel}`)?.focus();
      focusAfter = null;
    }
  }

  app.store.subscribe((s, prev) => {
    if (s.list !== prev.list || s.rates !== prev.rates || s.settings !== prev.settings) render();
  });

  return {
    open() {
      build();
      dialog.showModal();
      render();
    },
  };
}
