import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  convert,
  fractionDigits,
  formatMoney,
  isoDigits,
  displayCanonical,
  toCanonical,
  symbolOf,
} from '../js/money.js';

const table = { USD: 1, EUR: 0.9, CZK: 22.5, JPY: 150, KZT: 500 };

test('conversion goes through USD', () => {
  const direct = convert(100, 'CZK', 'EUR', table);
  const viaUsd = convert(convert(100, 'CZK', 'USD', table), 'USD', 'EUR', table);
  assert.ok(Math.abs(direct - viaUsd) < 1e-9);
  assert.equal(convert(5, 'EUR', 'EUR', table), 5);
  assert.equal(convert(5, 'EUR', 'XXX', table), null);
});

test('ISO digits', () => {
  assert.equal(isoDigits('JPY'), 0);
  assert.equal(isoDigits('KWD'), 3);
  assert.equal(isoDigits('CZK'), 2);
});

test('fraction digit rules', () => {
  assert.deepEqual(fractionDigits(1234567.8, { base: 2, dropMinorFrom: 1000 }), { min: 0, max: 0 });
  assert.deepEqual(fractionDigits(1234567.8, { base: 2, dropMinorFrom: 1000, alwaysShowMinor: true }), {
    min: 2,
    max: 2,
  });
  assert.deepEqual(fractionDigits(0.0062, { base: 2 }), { min: 2, max: 4 });
  assert.deepEqual(fractionDigits(0.5, { base: 3 }), { min: 3, max: 3 });
  assert.deepEqual(fractionDigits(0, { base: 2 }), { min: 2, max: 2 });
  assert.deepEqual(fractionDigits(12, { base: 0 }), { min: 0, max: 0 });
});

const spec = (code, locale, extra = {}) => ({ code, locale, base: isoDigits(code), ...extra });

test('formatting', () => {
  const jpy = formatMoney(1234.6, spec('JPY', 'ja-JP'));
  assert.ok(!/[.,]\d/.test(jpy.replace(/\d{1,3}(,\d{3})+/, 'N')), jpy);
  assert.equal(
    formatMoney(1234.5, spec('CZK', 'cs-CZ')),
    new Intl.NumberFormat('cs-CZ', {
      style: 'currency',
      currency: 'CZK',
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(1234.5),
  );
  assert.match(formatMoney(1234.5, spec('CZK', 'cs-CZ')), /^1\s234,50\sKč$/);
  const kzt = formatMoney(1234567.8, spec('KZT', 'ru-KZ', { dropMinorFrom: 1000 }));
  assert.ok(!kzt.includes(','), kzt);
  const kztMinor = formatMoney(1234567.8, spec('KZT', 'ru-KZ', { dropMinorFrom: 1000, alwaysShowMinor: true }));
  assert.ok(kztMinor.includes(',80'), kztMinor);
  assert.ok(formatMoney(0.0062, spec('EUR', 'de-DE')).includes('0,0062'));
  assert.doesNotThrow(() => formatMoney(0.5, spec('KWD', 'ar-KW')));
  assert.ok(formatMoney(-5, spec('USD', 'en-US')).includes('5.00'));
  assert.ok(/^-|^−/.test(formatMoney(-5, spec('USD', 'en-US'))));
  assert.ok(formatMoney(0, spec('USD', 'en-US')).includes('0.00'));
  assert.equal(formatMoney(2e15, spec('USD', 'en-US')), null);
  assert.ok(/^[\d\s.,٫٬]+|\d/.test(formatMoney(12.5, spec('SAR', 'ar-SA'))));
  assert.ok(/\d/.test(formatMoney(12.5, spec('SAR', 'ar-SA'))), 'latin digits by default');
});

test('symbols', () => {
  assert.equal(symbolOf('CZK', 'cs-CZ'), 'Kč');
  assert.equal(symbolOf('USD', 'en-US'), '$');
});

test('canonical rounding', () => {
  assert.equal(toCanonical(33100.000001, 2), '33100');
  assert.equal(toCanonical(0.0000062, 7), '0.0000062');
  assert.equal(toCanonical(-0.001, 2), '0');
  assert.equal(displayCanonical(33100.4, { base: 2, dropMinorFrom: 1000 }), '33100');
  assert.equal(displayCanonical(12.345, { base: 2 }), '12.35');
});
