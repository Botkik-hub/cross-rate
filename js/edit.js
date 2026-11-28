// Keypad editing rules (section 8.2). Pure: (active, key, opts) -> new active.
import { MAX_LEN, MAX_DIGITS, evaluate } from './expr.js';

const OPS = '+-*/';
const isOp = (c) => c !== undefined && OPS.includes(c);
const isDigit = (c) => c !== undefined && c >= '0' && c <= '9';

function trailingNumber(expr) {
  return /[\d.]*$/.exec(expr)[0];
}

function withExpr(active, expr) {
  if (expr.length > MAX_LEN) return active;
  return { ...active, expr, fresh: false };
}

/**
 * Keys: '0'..'9', '.', '+', '-', '*', '/', '(', ')', '=', 'back', 'clear'.
 * opts.collapse(value) -> canonical text of the value rounded for display (used by '=').
 */
export function applyKey(active, key, opts = {}) {
  const expr = active.expr || '0';
  const last = expr[expr.length - 1];

  if (isDigit(key)) {
    if (active.fresh) return withExpr(active, key);
    const num = trailingNumber(expr);
    if (num === '0') {
      if (key === '0') return active;
      return withExpr(active, expr.slice(0, -1) + key);
    }
    if (last === ')') return withExpr(active, expr + '*' + key);
    if (num.replace('.', '').length >= MAX_DIGITS) return active;
    return withExpr(active, expr + key);
  }

  if (key === '.') {
    if (active.fresh) return withExpr(active, '0.');
    const num = trailingNumber(expr);
    if (num.includes('.')) return active;
    if (num === '') return withExpr(active, expr + (last === ')' ? '*0.' : '0.'));
    return withExpr(active, expr + '.');
  }

  if (isOp(key)) {
    if (active.fresh) return withExpr(active, expr + key);
    if (expr === '0' && key === '-') return withExpr(active, '-');
    if (last === '(') return key === '-' ? withExpr(active, expr + '-') : active;
    if (isOp(last)) {
      const prev = expr[expr.length - 2];
      if (last === '-' && (prev === '*' || prev === '/')) {
        if (key === '-') return active;
        return withExpr(active, expr.slice(0, -2) + key);
      }
      if (key === '-' && (last === '*' || last === '/')) return withExpr(active, expr + '-');
      if (expr.length === 1) return active; // lone '-' at start
      return withExpr(active, expr.slice(0, -1) + key);
    }
    return withExpr(active, expr + key);
  }

  if (key === '(') {
    if (active.fresh || expr === '0') return withExpr(active, '(');
    if (isDigit(last) || last === '.' || last === ')') return withExpr(active, expr + '*(');
    return withExpr(active, expr + '(');
  }

  if (key === ')') {
    const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
    if (open <= 0 || last === '(' || isOp(last)) return active;
    return withExpr(active, expr + ')');
  }

  if (key === 'back') {
    let next = expr.slice(0, -1);
    if (next === '' || next === '-') next = '0';
    return { ...active, expr: next, fresh: false };
  }

  if (key === 'clear') return { ...active, expr: '0', fresh: false };

  if (key === '=') {
    const res = evaluate(expr);
    if (!res.ok) return active;
    const text = opts.collapse ? opts.collapse(res.value) : String(res.value);
    return { ...active, expr: text, fresh: true };
  }

  return active;
}
