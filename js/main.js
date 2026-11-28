// Bootstrap and wiring.
import { APP_NAME } from './version.js';
import { createStore } from './store.js';
import { createStorage, KEYS } from './storage.js';
import { createRatesService, isStale } from './rates.js';
import { hasOperator } from './expr.js';
import { convert, formatMoney } from './money.js';
import { formatTyped, separators } from './typed.js';
import { buildListUrl, mergeLists, parseListParams } from './list-url.js';
import { buildShareText, canShare, copyText, shareText } from './share.js';
import { currencyInfo, currencyName, knownCodes, listName, loadCurrencies, localLangs } from './currencies.js';
import { formatRatesDate, resolveLang, setLang, t, uiLocale } from './i18n.js';
import {
  DEFAULT_FLAGS,
  DEFAULT_LIST,
  DEFAULT_SETTINGS,
  activeValue,
  enterKey,
  initialState,
  pasteText,
  pressKey,
  replaceList,
  setFlag,
  setKeypad,
  setRates,
  specFor,
  tapAmount,
  validFlags,
  validList,
  validSession,
  validSettings,
} from './actions.js';
import { h, setCloseLabel } from './ui/dom.js';
import { createRows } from './ui/rows.js';
import { setupKeypad } from './ui/keypad.js';
import { createToasts } from './ui/toast.js';
import { createManageSheet } from './ui/sheet-manage.js';
import { createInfoSheet } from './ui/sheet-info.js';
import { createSettingsSheet } from './ui/sheet-settings.js';
import { createShareSheet, createSharedListSheet } from './ui/sheet-share.js';
import { createHelpSheet } from './ui/sheet-help.js';
import { isIOS, isStandalone, registerSW } from './pwa.js';

const $ = (id) => document.getElementById(id);

function localStorageOrNull() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function boot() {
  const storage = createStorage(localStorageOrNull());
  await loadCurrencies();

  const readList = () => storage.read(KEYS.list, validList, DEFAULT_LIST);
  const readSettings = () => storage.read(KEYS.settings, validSettings, DEFAULT_SETTINGS);
  const readFlags = () => storage.read(KEYS.flags, validFlags, DEFAULT_FLAGS);

  let store = null;
  const ratesSvc = createRatesService({
    fetchFn: (url, opts) => fetch(url, opts),
    now: Date.now,
    storage,
    onChange: ({ rates, status }) => store?.update((s) => setRates(s, rates, status)),
  });

  store = createStore(
    initialState({
      list: readList(),
      settings: readSettings(),
      flags: readFlags(),
      session: storage.read(KEYS.session, validSession, null),
      rates: ratesSvc.rates,
      now: Date.now(),
      storageAvailable: storage.available,
    }),
  );

  const toast = createToasts($('toasts'));
  let uiLang = 'en';

  const app = {
    store,
    act: (fn, ...args) => store.update((s) => fn(s, ...args)),
    uiLang: () => uiLang,
    toast: (text, opts) => toast(text, opts),
    interaction: () => ratesSvc.ensure('interaction').then(afterAuto),
    buildShareText: (note) => shareTextFor(note),
    shareList: () => shareList(),
    openSharedText: (text) => openShared(text),
  };

  // Persistence. Writes are skipped while applying changes that came from another tab.
  let applyingExternal = false;
  let sessionTimer = null;
  const saveSession = () => {
    clearTimeout(sessionTimer);
    sessionTimer = null;
    const { code, expr } = store.get().active;
    storage.write(KEYS.session, { code, expr, savedAt: Date.now() });
  };
  store.subscribe((s, prev) => {
    if (applyingExternal) return;
    if (s.list !== prev.list) storage.write(KEYS.list, s.list);
    if (s.settings !== prev.settings) storage.write(KEYS.settings, s.settings);
    if (s.flags !== prev.flags) storage.write(KEYS.flags, s.flags);
    if (s.active !== prev.active) {
      clearTimeout(sessionTimer);
      sessionTimer = setTimeout(saveSession, 300);
    }
  });
  addEventListener('pagehide', () => sessionTimer && saveSession());

  addEventListener('storage', (e) => {
    if (e.key === KEYS.rates) {
      ratesSvc.reload();
      return;
    }
    if (![KEYS.list, KEYS.settings, KEYS.flags].includes(e.key)) return;
    applyingExternal = true;
    try {
      store.update((s) => {
        let next = { ...s, settings: readSettings(), flags: readFlags() };
        next = replaceList(next, readList());
        return next;
      });
    } finally {
      applyingExternal = false;
    }
  });

  // Rates triggers.
  function afterAuto(result) {
    if (result === 'error' && store.get().rates) toast(t('couldNotUpdate'));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ratesSvc.ensure('visible').then(afterAuto);
  });
  async function manualRefresh() {
    const r = await ratesSvc.refresh();
    if (r === 'limited') toast(t('upToDate'));
    else if (r === 'error' && store.get().rates) toast(t('couldNotUpdate'));
  }

  // Sheets.
  const manageSheet = createManageSheet($('sheet-manage'), app);
  const infoSheet = createInfoSheet($('sheet-info'), app);
  const settingsSheet = createSettingsSheet($('sheet-settings'), app);
  const shareSheet = createShareSheet($('sheet-share'), app);
  const sharedListSheet = createSharedListSheet($('sheet-shared-list'));
  const helpSheet = createHelpSheet($('sheet-help'));

  // Main list.
  const renderRows = createRows($('rows'), {
    onInfo: (code) => infoSheet.open(code),
    onActivate: (code) => {
      app.act(tapAmount, code);
      app.interaction();
    },
    onCopy: (code) => copyValue(code),
  });

  /** The amount of a row as shown (active row: its computed value), without bidi control marks. */
  function valueText(code) {
    const row = rowValues(store.get()).find((r) => r.code === code);
    return row ? row.screenText.replace(/[‎‏؜]/g, '') : null;
  }

  async function copyValue(code) {
    const text = valueText(code);
    if (!text) return;
    toast((await copyText(text)) ? t('copiedValue', { value: text }) : t('copyFailed'));
  }

  // Ctrl/Cmd+C with nothing selected copies the active row's amount.
  document.addEventListener('copy', (e) => {
    if (document.querySelector('dialog[open]') || String(getSelection()).length) return;
    if (e.target instanceof Element && e.target.closest('input, textarea')) return;
    const text = store.get().rates && valueText(store.get().active.code);
    if (!text || !e.clipboardData) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', text);
    toast(t('copiedValue', { value: text }));
  });

  setupKeypad($('keypad'), {
    onKey: (key) => {
      if (!store.get().rates) return;
      if (key === '=') app.act(enterKey);
      else app.act(pressKey, key);
      app.interaction();
    },
    onPaste: (text) => {
      if (!store.get().rates) return;
      app.act(pasteText, text);
      app.interaction();
    },
  });

  $('btn-refresh').addEventListener('click', manualRefresh);
  $('btn-retry').addEventListener('click', manualRefresh);
  $('btn-share').addEventListener('click', () => store.get().rates && shareSheet.open());
  // One tap: the whole result line (same format as the share text, no note).
  $('btn-copy').addEventListener('click', async () => {
    if (!store.get().rates) return;
    const text = shareTextFor('');
    toast((await copyText(text)) ? t('copiedValue', { value: text }) : t('copyFailed'));
  });
  $('btn-settings').addEventListener('click', () => settingsSheet.open());
  $('btn-help').addEventListener('click', () => helpSheet.open());
  $('btn-manage').addEventListener('click', () => manageSheet.open());
  $('keypad-toggle').addEventListener('click', () => app.act(setKeypad, false));
  // A tap on empty space in the list (not on a row or button) closes the keypad, like leaving a field.
  $('list-area').addEventListener('click', (e) => {
    if (!e.target.closest('button')) app.act(setKeypad, false);
  });

  // Keep toasts above the keypad.
  const keypadWrap = $('keypad-wrap');
  const setKeypadHeight = () => {
    const landscape = matchMedia('(max-height: 500px) and (orientation: landscape)').matches;
    const hgt = landscape || keypadWrap.hidden ? 0 : keypadWrap.getBoundingClientRect().height;
    $('app').style.setProperty('--keypad-h', `${Math.round(hgt)}px`);
  };
  if ('ResizeObserver' in window) new ResizeObserver(setKeypadHeight).observe(keypadWrap);
  addEventListener('resize', setKeypadHeight);

  // Share text and lists.
  function rowValues(s) {
    const table = s.rates?.table;
    const { value } = activeValue(s.active);
    const out = [];
    for (const code of s.list.codes) {
      const v = code === s.active.code ? value : convert(value, s.active.code, code, table);
      if (v == null) continue;
      const spec = specFor(code, s.settings);
      const screenText = formatMoney(v, spec);
      if (screenText == null) continue;
      out.push({ code, value: v, spec, screenText });
    }
    return out;
  }

  function shareTextFor(note) {
    const s = store.get();
    const dateLine =
      s.settings.includeRateDate && s.rates
        ? t('ratesAsOf', { date: formatRatesDate(s.rates.providerUpdatedAt, uiLang, false) })
        : null;
    return buildShareText({
      rows: rowValues(s),
      note,
      style: s.settings.shareStyle,
      locale: uiLocale(uiLang),
      dateLine,
    });
  }

  async function shareList() {
    const url = buildListUrl(location.origin + location.pathname, store.get().list);
    if (canShare() && (await shareText({ url }))) return;
    toast(t((await copyText(url)) ? 'copied' : 'copyFailed'));
  }

  function allowedCodes() {
    const set = new Set(knownCodes());
    try {
      for (const c of Intl.supportedValuesOf('currency')) set.add(c);
    } catch {
      // older engines: data file and rates table only
    }
    for (const c of Object.keys(store.get().rates?.table ?? {})) set.add(c);
    return set;
  }

  function offerList(parsed, onDone) {
    sharedListSheet.open(parsed.codes, (mode) => {
      if (mode) {
        const { list, dropped } = mergeLists(store.get().list, parsed, mode);
        app.act(replaceList, list);
        toast(dropped ? t('didNotFit', { n: dropped }) : t('listUpdated'));
      }
      onDone?.();
    });
  }

  function openShared(text) {
    const parsed = parseListParams(text, allowedCodes());
    if (!parsed) {
      toast(t('linkInvalid'));
      return false;
    }
    offerList(parsed);
    return true;
  }

  // Rendering.
  const KEY_LABELS = {
    clear: 'kClear',
    '(': 'kOpen',
    ')': 'kClose',
    '/': 'kDivide',
    '*': 'kMultiply',
    '-': 'kMinus',
    '+': 'kPlus',
    back: 'kBack',
    '.': 'kDecimal',
    '=': 'kEquals',
  };

  function applyLanguage(s) {
    uiLang = resolveLang(s.settings.uiLang, navigator.languages || [navigator.language]);
    setLang(uiLang);
    document.documentElement.lang = uiLang;
    setCloseLabel(t('close'));
    for (const [id, key] of [
      ['btn-refresh', 'refresh'],
      ['btn-copy', 'copyResult'],
      ['btn-share', 'shareResult'],
      ['btn-help', 'help'],
      ['btn-settings', 'settings'],
    ]) {
      $(id).setAttribute('aria-label', t(key));
      $(id).title = t(key);
    }
    $('btn-manage').textContent = t('addOrReorder');
    $('btn-retry').textContent = t('retry');
    $('keypad').setAttribute('aria-label', 'Keypad');
    for (const btn of $('keypad').querySelectorAll('button[data-key]')) {
      const k = KEY_LABELS[btn.dataset.key];
      if (k) btn.setAttribute('aria-label', t(k));
    }
  }

  function renderBanners(s) {
    const box = $('banners');
    const items = [];
    const banner = (text, flag) =>
      h(
        'div',
        { class: 'banner' },
        h('p', { text }),
        h('button', {
          type: 'button',
          class: 'btn',
          text: t('dismiss'),
          onclick: () => app.act(setFlag, flag, true),
        }),
      );
    if (!s.flags.seenHint && s.rates) items.push(banner(t('firstRunHint'), 'seenHint'));
    if (isIOS() && !isStandalone() && !s.flags.installHintDismissed) items.push(banner(t('installHint'), 'installHintDismissed'));
    box.replaceChildren(...items);
  }

  function renderHeader(s) {
    const el = $('rates-date');
    const stale = s.rates && isStale(s.rates, Date.now());
    if (s.rates) {
      el.textContent =
        t('ratesAsOf', { date: formatRatesDate(s.rates.providerUpdatedAt, uiLang) }) + (stale ? ' ' + t('notUpdated') : '');
    } else {
      el.textContent = s.ratesStatus === 'loading' ? t('loadingRates') : '';
    }
    el.classList.toggle('stale', !!stale);
    $('btn-refresh').setAttribute('aria-busy', String(s.ratesStatus === 'loading'));
  }

  function renderMain(s) {
    const hasRates = !!s.rates;
    $('rows').hidden = !hasRates;
    $('btn-manage').hidden = !hasRates;
    $('empty').hidden = hasRates;
    $('btn-share').disabled = !hasRates;
    $('btn-copy').disabled = !hasRates;
    if (!hasRates) {
      const loading = s.ratesStatus === 'loading';
      $('empty-text').textContent = loading ? t('loadingRates') : t('noRatesYet');
      $('btn-retry').hidden = loading;
    }

    const keypadOn = hasRates && s.ui.keypadVisible;
    $('keypad-wrap').hidden = !keypadOn;
    $('keypad-toggle').setAttribute('aria-label', t('keypadHide'));
    if (!hasRates) return;

    const activeLocale = currencyInfo(s.active.code).primaryLocale;
    $('key-decimal').textContent = separators(activeLocale).decimal;

    const table = s.rates.table;
    const { value, ok } = activeValue(s.active);
    const rows = s.list.codes.map((code) => {
      const info = currencyInfo(code);
      const spec = specFor(code, s.settings);
      const name = listName(code, uiLang);
      const isActive = code === s.active.code;
      const noRate = !(table[code] > 0);
      let learn = '';
      if (s.settings.learnMode) {
        // The names not already shown: the other UI language, then the first local language.
        const local = localLangs(code)[0];
        const names = [currencyName(code, uiLang === 'ru' ? 'en' : 'ru'), local && currencyName(code, local)];
        learn = [...new Set(names.filter((n) => n && n !== name))].join(' · ');
      }
      let text;
      let sub = '';
      let mark = '';
      if (isActive) {
        text = formatTyped(s.active.expr, info.primaryLocale);
        if (ok && hasOperator(s.active.expr)) sub = '= ' + (formatMoney(value, spec) ?? '—');
        if (!ok) mark = '!';
      } else if (noRate) {
        text = '—';
        sub = t('noRate');
      } else {
        const v = convert(value, s.active.code, code, table);
        const f = v == null ? null : formatMoney(v, spec);
        text = f ?? '—';
        if (f == null) mark = '!';
      }
      return {
        code,
        symbol: info.symbol,
        name,
        learn,
        value: text,
        sub,
        mark,
        active: isActive,
        keypadOpen: keypadOn,
        pinned: s.list.pinned === code,
        noRate,
        pinnedLabel: t('pinned'),
        labelAmount: t('rowAmount', { name, amount: text }) + (mark ? ', ' + t('error') : ''),
        labelInfo: t('rowInfo', { name }),
      };
    });
    renderRows(rows, { dim: !ok });
  }

  let lastLangSetting = null;
  function render(s, prev) {
    if (!prev || s.settings.uiLang !== lastLangSetting) {
      lastLangSetting = s.settings.uiLang;
      applyLanguage(s);
    }
    if (!prev || s.flags !== prev.flags || s.settings !== prev.settings || !!s.rates !== !!prev.rates) renderBanners(s);
    renderHeader(s);
    renderMain(s);
    setKeypadHeight();
  }

  document.title = APP_NAME;
  $('app-title').textContent = APP_NAME;
  store.subscribe(render);
  render(store.get(), null);

  // Shared link in the address bar.
  const fromUrl = parseListParams(location.search, allowedCodes());
  if (location.search) {
    if (fromUrl) offerList(fromUrl, () => history.replaceState(null, '', location.pathname));
    else history.replaceState(null, '', location.pathname);
  }

  ratesSvc.ensure('start').then(afterAuto);

  registerSW({
    onUpdate: (apply) => toast(t('updateAvailable'), { sticky: true, action: { label: t('reload'), onClick: apply } }),
  });
}

boot();
