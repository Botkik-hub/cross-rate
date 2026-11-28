// Currency info sheet (learning layer, F7).
import { h, setupDialog, sheetHeader } from './dom.js';
import { t, uiLocale } from '../i18n.js';
import { currencyInfo, currencyName, languageSelfName, localLangs, regionName } from '../currencies.js';
import { convert, formatMoney } from '../money.js';

function formatRate(v, locale) {
  const opts = v >= 1000 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat(locale, opts).format(v);
}

function languageName(lang, uiLang) {
  try {
    const n = new Intl.DisplayNames([uiLang], { type: 'language', fallback: 'none' }).of(lang) || lang;
    return n.charAt(0).toLocaleUpperCase(uiLang) + n.slice(1);
  } catch {
    return lang;
  }
}

export function createInfoSheet(dialog, app) {
  setupDialog(dialog, () => dialog.replaceChildren());

  function content(code) {
    const s = app.store.get();
    const uiLang = app.uiLang();
    const locale = uiLocale(uiLang);
    const info = currencyInfo(code);
    const sections = [];

    // Names
    const names = [];
    for (const lang of ['ru', 'en', ...localLangs(code)]) {
      const n = currencyName(code, lang);
      if (n) names.push(h('dt', { text: languageSelfName(lang) }), h('dd', { lang, text: n }));
    }
    if (names.length) {
      sections.push(h('section', { class: 'sheet-section' }, h('h3', { text: t('names') }), h('dl', { class: 'kv' }, names)));
    }

    // Used in
    const regions = [...new Set(info.locales.map((l) => l.region).filter(Boolean))];
    if (regions.length) {
      sections.push(
        h(
          'section',
          { class: 'sheet-section' },
          h('h3', { text: t('usedIn') }),
          h('p', { text: regions.map((r) => regionName(r, uiLang)).join(', ') }),
        ),
      );
    }

    // How prices are written
    const sample = info.base === 0 ? 1234568 : 1234567.89;
    const entries = info.numberLocales.length
      ? info.numberLocales
      : [{ locale: info.primaryLocale, region: null, lang: null }];
    const regionCount = new Map();
    for (const l of entries) regionCount.set(l.region, (regionCount.get(l.region) || 0) + 1);
    const seen = new Set();
    const lines = [];
    for (const l of entries) {
      const text = formatMoney(sample, { code, locale: l.locale, base: info.base, native: true });
      if (!text || seen.has(text)) continue;
      seen.add(text);
      const byLanguage = regionCount.get(l.region) > 1 || !l.region;
      const label = byLanguage ? languageName(l.lang, uiLang) : regionName(l.region, uiLang);
      lines.push({ label, text, locale: l.locale });
    }
    const notationList =
      lines.length > 1
        ? h(
            'dl',
            { class: 'kv' },
            lines.map((x) => [h('dt', { text: x.label }), h('dd', { class: 'notation', lang: x.locale, text: x.text })]),
          )
        : h('p', { class: 'notation', lang: lines[0]?.locale, text: lines[0]?.text ?? '—' });
    sections.push(h('section', { class: 'sheet-section' }, h('h3', { text: t('howWritten') }), notationList));

    // Rate
    const table = s.rates?.table;
    const pinned = s.list.pinned;
    const ref = pinned && pinned !== code ? pinned : code !== 'USD' ? 'USD' : 'EUR';
    const rateSection = h('section', { class: 'sheet-section' }, h('h3', { text: t('rate') }));
    const fwd = table ? convert(1, code, ref, table) : null;
    const back = table ? convert(1, ref, code, table) : null;
    if (fwd != null && back != null) {
      rateSection.append(
        h('p', { class: 'notation', text: `1 ${code} = ${formatRate(fwd, locale)} ${ref}` }),
        h('p', { class: 'notation', text: `1 ${ref} = ${formatRate(back, locale)} ${code}` }),
      );
    } else {
      rateSection.append(h('p', { text: '—' }));
    }
    rateSection.append(h('p', { class: 'note', text: t('disclaimer') }));
    sections.push(rateSection);

    const title = h('span', {}, code, info.symbol ? h('span', { class: 'sym', text: info.symbol }) : null);
    const head = sheetHeader('', dialog);
    head.querySelector('.sheet-title').replaceChildren(title);
    return [head, h('div', { class: 'sheet-body' }, sections)];
  }

  return {
    open(code) {
      dialog.replaceChildren(...content(code));
      dialog.showModal();
    },
  };
}
