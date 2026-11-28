import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calc, evaluate, normalize, MAX_LEN } from '../js/expr.js';

const value = (text, decimals = 2) => {
  const r = calc(text, decimals);
  assert.equal(r.ok, true, `${text} should be valid, got ${JSON.stringify(r)}`);
  return r.value;
};

test('arithmetic', () => {
  assert.equal(value('120+45*2'), 210);
  assert.equal(value('(1+2)*3'), 9);
  assert.equal(value('10/4'), 2.5);
  assert.equal(value('-5+3'), -2);
  assert.equal(value('2*-3'), -6);
  assert.equal(value('0.1+0.2'), 0.3);
});

test('separators and grouping', () => {
  assert.equal(value('1 200,50+0,5'), 1201);
  assert.equal(value('1.234.567'), 1234567);
  assert.equal(value('1,5'), 1.5);
  assert.equal(value('1,234'), 1234);
  assert.equal(value('1.234'), 1234);
  assert.equal(value('1,50'), 1.5);
  assert.equal(value('12,'), 12);
  assert.equal(value('12.3456'), 123456);
  assert.equal(value('0,125'), 0.125);
  assert.equal(value('0.0062'), 0.0062);
  assert.equal(value('1.234,56'), 1234.56);
  assert.equal(value('1,234.56'), 1234.56);
  assert.equal(value('2 3'), 23);
  assert.equal(value('1 200'), 1200);
  assert.equal(value('1 200'), 1200);
});

test('separator rule follows currency decimals', () => {
  assert.equal(value('1.250', 3), 1.25);
  assert.equal(value('1.2345', 3), 12345);
  assert.equal(value('1,5', 0), 15);
  assert.equal(value('1.234', 0), 1234);
  assert.equal(value('0.5', 0), 0.5);
});

test('symbols, letters and operator variants', () => {
  assert.equal(value('1 200 Kč'), 1200);
  assert.equal(value('$1,200'), 1200);
  assert.equal(value('MXN 100'), 100);
  assert.equal(value('100 MXN'), 100);
  assert.equal(value('3x4'), 12);
  assert.equal(value('3 х 4'), 12);
  assert.equal(value('6÷3'), 2);
  assert.equal(value('6:3'), 2);
  assert.equal(value('5−2'), 3);
  assert.equal(value('2×3'), 6);
});

test('leniency', () => {
  assert.equal(value('12+'), 12);
  assert.equal(value('12+('), 12);
  assert.equal(value('((2+3)'), 5);
  const empty = evaluate('');
  assert.deepEqual(empty, { ok: true, value: 0, empty: true });
  assert.equal(normalize('abc'), '');
  assert.equal(calc('abc').empty, true);
});

test('errors', () => {
  assert.deepEqual(evaluate('1/0'), { ok: false, error: 'DIV_ZERO' });
  assert.equal(evaluate('2**3').ok, false);
  assert.equal(evaluate('2+()').ok, false);
  assert.equal(evaluate('(2))').ok, false);
  assert.equal(evaluate('1.2.3').ok, false);
  assert.deepEqual(evaluate('9'.repeat(16)), { ok: false, error: 'LIMIT' });
  assert.deepEqual(evaluate('999999999999999*10'), { ok: false, error: 'OVERFLOW' });
});

test('length limit', () => {
  const long = '1+'.repeat(24) + '1'; // 49 chars
  assert.equal(long.length, MAX_LEN + 1);
  assert.deepEqual(evaluate(long), { ok: false, error: 'LIMIT' });
  assert.equal(evaluate(long.slice(0, MAX_LEN)).ok, true);
});

test('15-digit inputs are not rounded', () => {
  assert.equal(value('123456789012345'), 123456789012345);
});
