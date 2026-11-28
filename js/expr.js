// Expression normalizer, tokenizer, parser and evaluator. Pure, no eval.

export const MAX_LEN = 48;
export const MAX_DIGITS = 15;
export const MAX_ABS = 1e15;

const OPERATOR_MAP = {
  '×': '*',
  '·': '*',
  '÷': '/',
  ':': '/',
  '−': '-',
  '–': '-',
  '—': '-',
};
const X_CHARS = new Set(['x', 'X', 'х', 'Х']);
const WS = /\s/;

function neighbour(chars, i, step) {
  for (let j = i + step; j >= 0 && j < chars.length; j += step) {
    if (!WS.test(chars[j])) return chars[j];
  }
  return '';
}

function normalizeNumber(chunk, decimals) {
  const dots = (chunk.match(/\./g) || []).length;
  const commas = (chunk.match(/,/g) || []).length;
  let out;
  if (dots === 0 && commas === 0) {
    out = chunk;
  } else if (dots > 0 && commas > 0) {
    const last = Math.max(chunk.lastIndexOf('.'), chunk.lastIndexOf(','));
    out = chunk.slice(0, last).replace(/[.,]/g, '') + '.' + chunk.slice(last + 1).replace(/[.,]/g, '');
  } else if (dots + commas > 1) {
    out = chunk.replace(/[.,]/g, '');
  } else {
    const idx = chunk.search(/[.,]/);
    const intPart = chunk.slice(0, idx);
    const fracPart = chunk.slice(idx + 1);
    const isDecimal = intPart === '0' || intPart === '' || fracPart.length <= decimals;
    out = isDecimal ? intPart + '.' + fracPart : intPart + fracPart;
  }
  if (out.startsWith('.')) out = '0' + out;
  return out;
}

/**
 * Turn pasted or free text into canonical expression text:
 * '.' as decimal separator, no grouping, operators + - * / ( ).
 * `decimals` is the minor-unit digit count of the target currency (F2).
 */
export function normalize(text, decimals = 2) {
  const chars = Array.from(String(text ?? ''));
  let mapped = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (OPERATOR_MAP[c]) {
      mapped += OPERATOR_MAP[c];
    } else if (X_CHARS.has(c)) {
      const prev = neighbour(chars, i, -1);
      const next = neighbour(chars, i, 1);
      if (/[\d)]/.test(prev) && /[\d(-]/.test(next)) mapped += '*';
    } else if (!WS.test(c)) {
      mapped += c;
    }
  }
  const kept = mapped.replace(/[^0-9.,+\-*/()]/g, '');
  return kept.replace(/[0-9.,]+/g, (chunk) => normalizeNumber(chunk, decimals));
}

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if ('+-*/()'.includes(c)) {
      tokens.push({ t: c });
      i++;
      continue;
    }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
    if (!m) return { error: 'SYNTAX' };
    const digits = m[1].replace('.', '');
    if (digits.length > MAX_DIGITS) return { error: 'LIMIT' };
    tokens.push({ t: 'num', v: Number(m[1]) });
    i += m[1].length;
  }
  return { tokens };
}

class ExprError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function expr() {
    let v = term();
    while (peek() && (peek().t === '+' || peek().t === '-')) {
      const op = next().t;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function term() {
    let v = unary();
    while (peek() && (peek().t === '*' || peek().t === '/')) {
      const op = next().t;
      const r = unary();
      if (op === '/') {
        if (r === 0) throw new ExprError('DIV_ZERO');
        v = v / r;
      } else {
        v = v * r;
      }
    }
    return v;
  }
  function unary() {
    const tk = peek();
    if (tk && (tk.t === '+' || tk.t === '-')) {
      next();
      const v = unary();
      return tk.t === '-' ? -v : v;
    }
    return primary();
  }
  function primary() {
    const tk = next();
    if (!tk) throw new ExprError('SYNTAX');
    if (tk.t === 'num') return tk.v;
    if (tk.t === '(') {
      const v = expr();
      const close = next();
      if (!close || close.t !== ')') throw new ExprError('SYNTAX');
      return v;
    }
    throw new ExprError('SYNTAX');
  }

  const value = expr();
  if (pos !== tokens.length) throw new ExprError('SYNTAX');
  return value;
}

/** Apply typing leniency: drop trailing operators and empty '(', close open '('. */
export function lenient(src) {
  let s = src;
  while (s.length && '+-*/('.includes(s[s.length - 1])) s = s.slice(0, -1);
  let depth = 0;
  for (const c of s) {
    if (c === '(') depth++;
    else if (c === ')') depth--;
    if (depth < 0) return null;
  }
  return s + ')'.repeat(depth);
}

/**
 * Evaluate canonical expression text.
 * Returns { ok: true, value, empty } or { ok: false, error }.
 * error: 'SYNTAX' | 'DIV_ZERO' | 'OVERFLOW' | 'LIMIT'
 */
export function evaluate(src) {
  const text = String(src ?? '');
  if (text.length > MAX_LEN) return { ok: false, error: 'LIMIT' };
  const s = lenient(text);
  if (s === null) return { ok: false, error: 'SYNTAX' };
  if (s === '') return { ok: true, value: 0, empty: true };
  const { tokens, error } = tokenize(s);
  if (error) return { ok: false, error };
  let value;
  try {
    value = parse(tokens);
  } catch (e) {
    if (e instanceof ExprError) return { ok: false, error: e.code };
    throw e;
  }
  if (!Number.isFinite(value) || Math.abs(value) > MAX_ABS) return { ok: false, error: 'OVERFLOW' };
  // 15 significant digits removes float noise (0.1+0.2) without cutting 15-digit inputs.
  value = Number(value.toPrecision(15));
  if (Object.is(value, -0)) value = 0;
  return { ok: true, value, empty: false };
}

/** Convenience: normalize free text then evaluate. */
export function calc(text, decimals = 2) {
  return evaluate(normalize(text, decimals));
}

/** True if the expression contains a binary operator (used for the "= result" line). */
export function hasOperator(src) {
  return /[+*/()]/.test(src) || /.-/.test(src);
}
