// Share-text sheet (F3) and shared-list sheet (F4).
import { h, setupDialog, sheetHeader } from './dom.js';
import { t } from '../i18n.js';
import { canShare, copyText, shareText } from '../share.js';

export function createShareSheet(dialog, app) {
  setupDialog(dialog, () => dialog.replaceChildren());

  return {
    open() {
      const preview = h('p', { class: 'preview' });
      const note = h('input', {
        type: 'text',
        class: 'field',
        maxlength: 60,
        autocomplete: 'off',
        placeholder: t('notePlaceholder'),
        aria: { label: t('notePlaceholder') },
        oninput: () => update(),
      });
      const update = () => {
        preview.textContent = app.buildShareText(note.value);
      };
      update();
      const buttons = h(
        'div',
        { class: 'btn-row' },
        canShare()
          ? h('button', {
              type: 'button',
              class: 'btn btn-primary',
              text: t('share'),
              onclick: async () => {
                if (await shareText({ text: app.buildShareText(note.value) })) dialog.close();
              },
            })
          : null,
        h('button', {
          type: 'button',
          class: canShare() ? 'btn' : 'btn btn-primary',
          text: t('copy'),
          onclick: async () => {
            const ok = await copyText(app.buildShareText(note.value));
            app.toast(t(ok ? 'copied' : 'copyFailed'));
            if (ok) dialog.close();
          },
        }),
      );
      dialog.replaceChildren(
        sheetHeader(t('shareResult'), dialog),
        h('div', { class: 'sheet-body' }, note, preview, buttons),
      );
      dialog.showModal();
    },
  };
}

/** onChoice('replace' | 'add' | null) */
export function createSharedListSheet(dialog) {
  let handler = null;
  setupDialog(dialog, () => {
    const fn = handler;
    handler = null;
    dialog.replaceChildren();
    if (fn) fn(null);
  });

  return {
    open(codes, onChoice) {
      handler = onChoice;
      const choose = (mode) => {
        const fn = handler;
        handler = null;
        dialog.close();
        fn(mode);
      };
      dialog.replaceChildren(
        sheetHeader(t('sharedList'), dialog),
        h(
          'div',
          { class: 'sheet-body' },
          h('p', { text: t('sharedListBody', { codes: codes.join(', ') }) }),
          h(
            'div',
            { class: 'btn-row' },
            h('button', { type: 'button', class: 'btn btn-primary', text: t('replaceList'), onclick: () => choose('replace') }),
            h('button', { type: 'button', class: 'btn', text: t('addMissing'), onclick: () => choose('add') }),
            h('button', { type: 'button', class: 'btn', text: t('cancel'), onclick: () => choose(null) }),
          ),
        ),
      );
      if (!dialog.open) dialog.showModal();
    },
  };
}
