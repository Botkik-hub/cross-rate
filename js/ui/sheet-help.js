// "How to use" sheet: a short list of instructions.
import { h, setupDialog, sheetHeader } from './dom.js';
import { t } from '../i18n.js';

const ITEMS = ['help1', 'help2', 'help3', 'help4', 'help5', 'help6', 'help7'];

export function createHelpSheet(dialog) {
  setupDialog(dialog, () => dialog.replaceChildren());
  return {
    open() {
      dialog.replaceChildren(
        sheetHeader(t('helpTitle'), dialog),
        h(
          'div',
          { class: 'sheet-body' },
          h('ul', { class: 'help-list' }, ITEMS.map((k) => h('li', { text: t(k) }))),
          h('p', { class: 'note', text: t('disclaimer') }),
        ),
      );
      dialog.showModal();
    },
  };
}
