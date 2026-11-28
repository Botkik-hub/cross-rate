import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTyped, separators } from '../js/typed.js';

const cs = separators('cs-CZ');

test('grouping while typing', () => {
  assert.equal(formatTyped('1200', 'cs-CZ'), `1${cs.group}200`);
  assert.equal(formatTyped('1200', 'en-US'), '1,200');
});

test('trailing separator and zeros are kept', () => {
  assert.equal(formatTyped('12.', 'cs-CZ'), '12,');
  assert.equal(formatTyped('12.', 'en-US'), '12.');
  assert.equal(formatTyped('1.50', 'en-US'), '1.50');
  assert.equal(formatTyped('0.', 'de-DE'), '0,');
});

test('operators and parentheses', () => {
  const s = formatTyped('1+2-3*4/5', 'en-US');
  for (const op of ['+', '−', '×', '÷']) assert.ok(s.includes(op), `${op} in ${s}`);
  assert.ok(!/[*/]/.test(s));
  assert.equal(formatTyped('-5', 'en-US'), '−5');
  assert.equal(formatTyped('(2+3)*4', 'en-US'), '(2 + 3) × 4');
  assert.equal(formatTyped('2*-3', 'en-US'), '2 × −3');
});

test('empty shows 0', () => {
  assert.equal(formatTyped('', 'en-US'), '0');
});
