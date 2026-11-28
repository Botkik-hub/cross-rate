import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyKey } from '../js/edit.js';

const a = (expr, fresh = false) => ({ code: 'CZK', expr, fresh });
const keys = (start, seq, opts) => {
  let s = start;
  for (const k of seq) s = applyKey(s, k, opts);
  return s;
};

test('fresh rules', () => {
  assert.deepEqual(applyKey(a('42', true), '7'), a('7'));
  assert.deepEqual(applyKey(a('42', true), '+'), a('42+'));
  assert.deepEqual(applyKey(a('42', true), '.'), a('0.'));
  assert.deepEqual(applyKey(a('42', true), '('), a('('));
  assert.deepEqual(applyKey(a('42', true), 'back'), a('4'));
});

test('zeros and decimals', () => {
  assert.equal(applyKey(a('0'), '0').expr, '0');
  assert.equal(applyKey(a('0'), '5').expr, '5');
  assert.equal(applyKey(a('1+0'), '5').expr, '1+5');
  assert.equal(applyKey(a('1.5'), '.').expr, '1.5');
  assert.equal(applyKey(a('1+'), '.').expr, '1+0.');
  assert.equal(applyKey(a('0'), '.').expr, '0.');
});

test('operators', () => {
  assert.equal(applyKey(a('2+'), '*').expr, '2*');
  assert.equal(applyKey(a('2*'), '-').expr, '2*-');
  assert.equal(applyKey(a('2*-'), '-').expr, '2*-');
  assert.equal(applyKey(a('2*-'), '+').expr, '2+');
  assert.equal(applyKey(a('0'), '-').expr, '-');
  assert.equal(applyKey(a('-'), '+').expr, '-');
  assert.equal(keys(a('0'), ['-', '5']).expr, '-5');
  assert.equal(applyKey(a('2*('), '+').expr, '2*(');
  assert.equal(applyKey(a('2*('), '-').expr, '2*(-');
});

test('parentheses', () => {
  assert.equal(applyKey(a('2'), '(').expr, '2*(');
  assert.equal(applyKey(a('2+'), '(').expr, '2+(');
  assert.equal(applyKey(a('0'), '(').expr, '(');
  assert.equal(applyKey(a('2'), ')').expr, '2');
  assert.equal(applyKey(a('('), ')').expr, '(');
  assert.equal(applyKey(a('(2+'), ')').expr, '(2+');
  assert.equal(applyKey(a('(2+3'), ')').expr, '(2+3)');
  assert.equal(applyKey(a('(2+3)'), '4').expr, '(2+3)*4');
});

test('backspace and clear', () => {
  assert.equal(applyKey(a('5'), 'back').expr, '0');
  assert.equal(applyKey(a('-5'), 'back').expr, '0');
  assert.equal(applyKey(a('12+3'), 'back').expr, '12+');
  assert.equal(applyKey(a('12+3'), 'clear').expr, '0');
});

test('equals', () => {
  const collapse = (v) => String(Math.round(v * 100) / 100);
  assert.deepEqual(applyKey(a('10/3'), '=', { collapse }), a('3.33', true));
  assert.deepEqual(applyKey(a('2**3'), '=', { collapse }), a('2**3'));
  assert.deepEqual(applyKey(a('1/0'), '=', { collapse }), a('1/0'));
});

test('limits', () => {
  const fifteen = '1'.repeat(15);
  assert.equal(applyKey(a(fifteen), '1').expr, fifteen);
  assert.equal(applyKey(a(fifteen), '+').expr, fifteen + '+');
  const long = '1+'.repeat(23) + '12'; // 48 chars
  assert.equal(long.length, 48);
  assert.equal(applyKey(a(long), '3').expr, long);
});
