// Settings sheet.
import { h, setupDialog, sheetHeader } from './dom.js';
import { t } from '../i18n.js';
import { setSetting } from '../actions.js';
import { APP_VERSION } from '../version.js';

export function createSettingsSheet(dialog, app) {
  setupDialog(dialog, () => dialog.replaceChildren());

  function checkbox(key, label) {
    const s = app.store.get().settings;
    return h(
      'label',
      { class: 'opt' },
      h('input', {
        type: 'checkbox',
        checked: s[key],
        onchange: (e) => app.act(setSetting, key, e.target.checked),
      }),
      h('span', { text: label }),
    );
  }

  function radios(key, legend, options) {
    const s = app.store.get().settings;
    return h(
      'fieldset',
      { class: 'opt-group' },
      h('legend', { text: legend }),
      options.map(([value, label, lang]) =>
        h(
          'label',
          { class: 'opt' },
          h('input', {
            type: 'radio',
            name: key,
            value,
            checked: s[key] === value,
            onchange: () => {
              app.act(setSetting, key, value);
              if (key === 'uiLang') rebuild();
            },
          }),
          h('span', { lang, text: label }),
        ),
      ),
    );
  }

  function content() {
    const s = app.store.get();
    const pasteField = h('input', {
      type: 'url',
      class: 'field',
      autocomplete: 'off',
      placeholder: t('pasteLink'),
      aria: { label: t('openShared') },
    });
    const openForm = h(
      'form',
      {
        class: 'inline-form',
        onsubmit: (e) => {
          e.preventDefault();
          if (app.openSharedText(pasteField.value)) dialog.close();
        },
      },
      pasteField,
      h('button', { type: 'submit', class: 'btn', text: t('open') }),
    );

    return [
      sheetHeader(t('settings'), dialog),
      h(
        'div',
        { class: 'sheet-body' },
        h(
          'section',
          { class: 'sheet-section' },
          radios('uiLang', t('language'), [
            ['auto', t('langAuto')],
            ['ru', 'Русский', 'ru'],
            ['en', 'English', 'en'],
          ]),
        ),
        h(
          'section',
          { class: 'sheet-section' },
          checkbox('alwaysShowMinor', t('alwaysMinor')),
          checkbox('learnMode', t('learnMode')),
        ),
        h(
          'section',
          { class: 'sheet-section' },
          radios('shareStyle', t('shareFormat'), [
            ['codes', t('shareCodes') + ' (1 200 CZK)'],
            ['local', t('shareLocal') + ' (1 200 Kč)'],
          ]),
          checkbox('includeRateDate', t('includeDate')),
        ),
        h(
          'section',
          { class: 'sheet-section' },
          h('button', { type: 'button', class: 'btn', text: t('shareList'), onclick: () => app.shareList() }),
          h('p', { class: 'note', text: t('shareListHint') }),
          h('h3', { text: t('openShared') }),
          openForm,
        ),
        h(
          'section',
          { class: 'sheet-section' },
          h('h3', { text: t('about') }),
          h('p', { text: t('version', { v: APP_VERSION }) }),
          h(
            'p',
            {},
            t('ratesSource') + ' ',
            h('a', {
              class: 'link',
              href: 'https://www.exchangerate-api.com',
              target: '_blank',
              rel: 'noopener noreferrer',
              text: 'Rates By Exchange Rate API',
            }),
          ),
          h('p', { class: 'note', text: t('aboutReference') }),
          h('p', { class: 'note', text: t('aboutPrivacy') }),
          s.storageAvailable ? null : h('p', { class: 'note', text: t('storageUnavailable') }),
        ),
      ),
    ];
  }

  function rebuild() {
    const scroll = dialog.querySelector('.sheet-body')?.scrollTop ?? 0;
    dialog.replaceChildren(...content());
    const body = dialog.querySelector('.sheet-body');
    if (body) body.scrollTop = scroll;
    dialog.querySelector('input[name="uiLang"]:checked')?.focus();
  }

  return {
    open() {
      dialog.replaceChildren(...content());
      dialog.showModal();
    },
  };
}
