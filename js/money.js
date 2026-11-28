// Conversion, fraction digit rules and money formatting. Pure.

export const MAX_ABS = 1e15;

const isoCache = new Map();

/** ISO 4217 minor-unit digits as known to Intl (2 for most, 0 for JPY, 3 for KWD). */
export function isoDigits(code) {
  if (isoCache.has(code)) return isoCache.get(code);
  let d = 2;
  try {
    d = new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions()
      .maximumFractionDigits;
  } catch {
    d = 2;
  }
  isoCache.set(code, d);
  return d;
}

/** value_to = value_from * (table[to] / table[from]); null when a rate is missing. */
export function convert(value, from, to, table) {
  if (!table) return null;
  const a = table[from];
  const b = table[to];
  if (!(a > 0) || !(b > 0)) return null;
  if (from === to) return value;
  return value * (b / a);
}

/** F6 fraction digit rules. Returns { min, max }. */
export function fractionDigits(value, { base = 2, dropMinorFrom = null, alwaysShowMinor = false } = {}) {
  const abs = Math.abs(value);
  if (!alwaysShowMinor && dropMinorFrom != null && abs >= dropMinorFrom) return { min: 0, max: 0 };
  if (value !== 0 && abs < 1) {
    const min = base;
    const max = Math.max(min, Math.min(6, Math.ceil(-Math.log10(abs)) + 1));
    return { min, max };
  }
  return { min: base, max: base };
}

const fmtCache = new Map();
function cachedFormat(locale, opts) {
  const key = locale + JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale, opts);
    } catch {
      f = new Intl.NumberFormat('en', opts);
    }
    fmtCache.set(key, f);
  }
  return f;
}

/** Latin digits for the main list (Arabic-script locales would otherwise use their own digits). */
function numOpts(native) {
  return native ? {} : { numberingSystem: 'latn' };
}

/**
 * Format a value in the currency's own notation.
 * spec: { code, locale, base, dropMinorFrom, alwaysShowMinor, native }
 * Returns null when the value is out of range (caller shows a dash).
 */
export function formatMoney(value, spec) {
  if (!Number.isFinite(value) || Math.abs(value) > MAX_ABS) return null;
  const { min, max } = fractionDigits(value, spec);
  return cachedFormat(spec.locale, {
    style: 'currency',
    currency: spec.code,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    ...numOpts(spec.native),
  }).format(value);
}

/** Plain number (no currency) with given digits, in a locale. */
export function formatNumber(value, locale, min, max) {
  return cachedFormat(locale, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    numberingSystem: 'latn',
  }).format(value);
}

/** Narrow currency symbol in a locale; null when Intl only knows the code. */
export function symbolOf(code, locale) {
  try {
    const parts = cachedFormat(locale, {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(1);
    const sym = parts.find((p) => p.type === 'currency')?.value;
    return sym && sym !== code ? sym : null;
  } catch {
    return null;
  }
}

/** Canonical number text: '.' decimal, no grouping, no exponent, rounded to `digits`. */
export function toCanonical(value, digits) {
  let s = value.toFixed(Math.max(0, Math.min(20, digits)));
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s;
}

/** Round to the digits that would be displayed for this value (used on row switch and "="). */
export function displayCanonical(value, spec) {
  const { max } = fractionDigits(value, spec);
  return toCanonical(value, max);
}
