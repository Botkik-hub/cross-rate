// All state transitions. Each takes a state and returns a new state.
import { evaluate, normalize, MAX_LEN } from './expr.js';
import { applyKey } from './edit.js';
import { convert, displayCanonical } from './money.js';
import { currencyInfo } from './currencies.js';
import { MAX_LIST } from './list-url.js';

export const SESSION_MAX_AGE_MS = 30 * 60 * 1000;
export const DEFAULT_LIST = { codes: ['CZK', 'EUR', 'USD'], pinned: 'CZK' };
export const DEFAULT_SETTINGS = {
  uiLang: 'auto',
  alwaysShowMinor: false,
  learnMode: false,
  shareStyle: 'codes',
  includeRateDate: false,
};
export const DEFAULT_FLAGS = { seenHint: false, installHintDismissed: false };

const CODE = /^[A-Z]{3}$/;

export function validList(x) {
  if (!x || !Array.isArray(x.codes) || x.codes.length < 1 || x.codes.length > MAX_LIST) return false;
  if (!x.codes.every((c) => typeof c === 'string' && CODE.test(c))) return false;
  if (new Set(x.codes).size !== x.codes.length) return false;
  return x.pinned === null || (x.codes[0] === x.pinned);
}

export function validSettings(x) {
  return (
    !!x &&
    ['auto', 'ru', 'en'].includes(x.uiLang) &&
    typeof x.alwaysShowMinor === 'boolean' &&
    typeof x.learnMode === 'boolean' &&
    ['codes', 'local'].includes(x.shareStyle) &&
    typeof x.includeRateDate === 'boolean'
  );
}

export function validFlags(x) {
  return !!x && typeof x.seenHint === 'boolean' && typeof x.installHintDismissed === 'boolean';
}

export function validSession(x) {
  return (
    !!x &&
    typeof x.code === 'string' &&
    CODE.test(x.code) &&
    typeof x.expr === 'string' &&
    x.expr.length <= MAX_LEN &&
    /^[0-9.+\-*/()]*$/.test(x.expr) &&
    Number.isFinite(x.savedAt)
  );
}

export function specFor(code, settings) {
  const i = currencyInfo(code);
  return {
    code,
    locale: i.primaryLocale,
    base: i.base,
    dropMinorFrom: i.dropMinorFrom,
    alwaysShowMinor: settings.alwaysShowMinor,
  };
}

const hasRate = (table, code) => !table || table[code] > 0;

function pickActiveCode(list, table) {
  const order = list.pinned ? [list.pinned, ...list.codes] : list.codes;
  return order.find((c) => table && table[c] > 0) ?? list.codes[0];
}

function freshActive(code, expr = '1') {
  const r = evaluate(expr);
  return { code, expr, fresh: true, lastValue: r.ok ? r.value : 0 };
}

export function initialState({ list, settings, flags, session, rates, now, storageAvailable }) {
  const table = rates?.table ?? null;
  let active;
  if (
    session &&
    now - session.savedAt >= 0 &&
    now - session.savedAt < SESSION_MAX_AGE_MS &&
    list.codes.includes(session.code) &&
    hasRate(table, session.code)
  ) {
    active = freshActive(session.code, session.expr || '0');
  } else {
    active = freshActive(pickActiveCode(list, table));
  }
  return {
    list,
    active,
    rates,
    ratesStatus: 'idle',
    settings,
    ui: { keypadVisible: false },
    flags,
    storageAvailable,
  };
}

/** Exact value used for the other rows: { value, ok }. */
export function activeValue(active) {
  const r = evaluate(active.expr);
  return r.ok ? { value: r.value, ok: true, error: null } : { value: active.lastValue, ok: false, error: r.error };
}

function withActive(state, active) {
  const r = evaluate(active.expr);
  const lastValue = r.ok ? r.value : state.active.lastValue;
  return { ...state, active: { ...active, lastValue } };
}

export function pressKey(state, key) {
  const spec = specFor(state.active.code, state.settings);
  const next = applyKey(state.active, key, { collapse: (v) => displayCanonical(v, spec) });
  if (next === state.active) return state;
  return withActive(state, next);
}

/** Paste into the active row. Returns the same state when the text is junk or too long. */
export function pasteText(state, text) {
  const spec = specFor(state.active.code, state.settings);
  const expr = normalize(text, spec.base);
  if (!expr || expr.length > MAX_LEN) return state;
  return withActive(state, { ...state.active, expr, fresh: false });
}

export function setActive(state, code) {
  if (code === state.active.code) return state;
  const table = state.rates?.table;
  if (!table || !(table[code] > 0)) return state;
  const { value } = activeValue(state.active);
  const converted = convert(value, state.active.code, code, table);
  if (converted == null || !Number.isFinite(converted)) return state;
  const expr = displayCanonical(converted, specFor(code, state.settings));
  return { ...state, active: { code, expr, fresh: true, lastValue: Number(expr) } };
}

/** Keep the active row valid after list or rates changes. */
export function ensureActive(state) {
  const table = state.rates?.table ?? null;
  const { code } = state.active;
  if (state.list.codes.includes(code) && hasRate(table, code)) return state;
  return { ...state, active: freshActive(pickActiveCode(state.list, table)) };
}

function setList(state, list) {
  return ensureActive({ ...state, list });
}

export function addCurrency(state, code) {
  const { codes, pinned } = state.list;
  if (codes.includes(code) || codes.length >= MAX_LIST || !CODE.test(code)) return state;
  return setList(state, { codes: [...codes, code], pinned });
}

export function removeCurrency(state, code) {
  const { codes, pinned } = state.list;
  if (codes.length <= 1 || !codes.includes(code)) return state;
  return setList(state, { codes: codes.filter((c) => c !== code), pinned: pinned === code ? null : pinned });
}

/** Pin moves the code to the front; pinning the pinned code unpins it (row stays first). */
export function togglePin(state, code) {
  const { codes, pinned } = state.list;
  if (!codes.includes(code)) return state;
  if (pinned === code) return setList(state, { codes, pinned: null });
  return setList(state, { codes: [code, ...codes.filter((c) => c !== code)], pinned: code });
}

export function moveCurrency(state, code, toIndex) {
  const { codes, pinned } = state.list;
  const from = codes.indexOf(code);
  if (from === -1 || code === pinned) return state;
  const min = pinned ? 1 : 0;
  const to = Math.max(min, Math.min(codes.length - 1, toIndex));
  if (to === from) return state;
  const next = codes.filter((c) => c !== code);
  next.splice(to, 0, code);
  return setList(state, { codes: next, pinned });
}

export function replaceList(state, list) {
  if (!validList(list)) return state;
  return setList(state, list);
}

export function setSetting(state, key, value) {
  const settings = { ...state.settings, [key]: value };
  if (!validSettings(settings)) return state;
  return { ...state, settings };
}

export function setFlag(state, key, value) {
  return { ...state, flags: { ...state.flags, [key]: value } };
}

export function setRates(state, rates, status) {
  if (state.rates === rates && state.ratesStatus === status) return state;
  return ensureActive({ ...state, rates, ratesStatus: status });
}

/** Enter key: collapse the expression to its value and close the keypad. Invalid input keeps it open. */
export function enterKey(state) {
  if (!activeValue(state.active).ok) return state;
  return setKeypad(pressKey(state, '='), false);
}

export function setKeypad(state, visible) {
  if (state.ui.keypadVisible === visible) return state;
  return { ...state, ui: { ...state.ui, keypadVisible: visible } };
}

/**
 * Tap on a row's amount: the keypad behaves like focus on that currency.
 * Tapping another row selects it and opens the keypad; tapping the selected row toggles the keypad.
 */
export function tapAmount(state, code) {
  if (code === state.active.code) return setKeypad(state, !state.ui.keypadVisible);
  const next = setActive(state, code);
  return next === state ? state : setKeypad(next, true);
}
