// Formats the expression text of the active row while typing. Pure.

const sepCache = new Map();

/** { group, decimal } separators of a locale (Latin digits). */
export function separators(locale) {
  if (sepCache.has(locale)) return sepCache.get(locale);
  let group = ',';
  let decimal = '.';
  try {
    const parts = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(1234567.5);
    group = parts.find((p) => p.type === 'group')?.value ?? group;
    decimal = parts.find((p) => p.type === 'decimal')?.value ?? decimal;
  } catch {
    // keep defaults
  }
  const res = { group, decimal };
  sepCache.set(locale, res);
  return res;
}

const intCache = new Map();
function groupInt(intText, locale) {
  if (intText === '') return '';
  let f = intCache.get(locale);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, numberingSystem: 'latn' });
    } catch {
      f = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
    }
    intCache.set(locale, f);
  }
  // Integer part has at most 15 digits, exact as a Number.
  return f.format(Number(intText));
}

const OP_DISPLAY = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const THIN = ' ';

/**
 * Display text for canonical expression `expr` in `locale`.
 * Keeps trailing decimal separator and trailing zeros, groups integer parts.
 */
export function formatTyped(expr, locale) {
  if (!expr) return '0';
  const { decimal } = separators(locale);
  let out = '';
  let i = 0;
  let prev = ''; // previous token kind: '', 'num', 'op', '(', ')'
  while (i < expr.length) {
    const c = expr[i];
    if (/[\d.]/.test(c)) {
      const m = /^[\d.]+/.exec(expr.slice(i))[0];
      const dot = m.indexOf('.');
      const intPart = dot === -1 ? m : m.slice(0, dot);
      const frac = dot === -1 ? null : m.slice(dot + 1);
      out += groupInt(intPart, locale) + (frac === null ? '' : decimal + frac);
      i += m.length;
      prev = 'num';
      continue;
    }
    if (c in OP_DISPLAY) {
      const unary = c === '-' && (prev === '' || prev === 'op' || prev === '(');
      out += unary ? OP_DISPLAY[c] : THIN + OP_DISPLAY[c] + THIN;
      prev = unary ? '(' : 'op';
    } else {
      out += c;
      prev = c;
    }
    i++;
  }
  return out;
}
