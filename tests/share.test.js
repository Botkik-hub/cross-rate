import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShareText } from '../js/share.js';
import { formatMoney } from '../js/money.js';

const spec = (code, locale, base = 2, dropMinorFrom = null) => ({ code, locale, base, dropMinorFrom });
const rows = [
  { code: 'CZK', value: 1200, spec: spec('CZK', 'cs-CZ') },
  { code: 'EUR', value: 48.98, spec: spec('EUR', 'de-DE') },
  { code: 'KZT', value: 25940.4, spec: spec('KZT', 'ru-KZ', 2, 1000) },
].map((r) => ({ ...r, screenText: formatMoney(r.value, r.spec) }));

test('codes style uses the UI locale and screen digits', () => {
  const s = buildShareText({ rows, note: 'dinner', style: 'codes', locale: 'en-GB', dateLine: null });
  assert.equal(s, 'dinner: 1,200.00 CZK = 48.98 EUR = 25,940 KZT');
});

test('local style uses screen text, no U+202F', () => {
  const s = buildShareText({ rows, note: '', style: 'local', locale: 'ru-RU', dateLine: null });
  assert.ok(!s.includes(' '));
  assert.ok(s.startsWith(rows[0].screenText.replace(/ /g, ' ')));
  assert.equal(s.split(' = ').length, 3);
});

test('date line', () => {
  const s = buildShareText({ rows: rows.slice(0, 1), note: '', style: 'codes', locale: 'en-GB', dateLine: 'Rates as of 12 Nov 2026' });
  assert.equal(s.split('\n')[1], 'Rates as of 12 Nov 2026');
});
