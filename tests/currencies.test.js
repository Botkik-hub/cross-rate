import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  setCurrencyData,
  currencyInfo,
  currencyName,
  searchCodes,
  foldText,
  localLangs,
  languageSelfName,
  listName,
  guessLocales,
} from '../js/currencies.js';

const data = JSON.parse(readFileSync(new URL('../data/currencies.json', import.meta.url), 'utf8'));
setCurrencyData(data);
const all = data.map((e) => e.code);

test('data file has the initial set without duplicates', () => {
  assert.equal(new Set(all).size, all.length);
  const spec =
    'USD EUR GBP CHF CZK PLN HUF RON BGN SEK NOK DKK ISK UAH RUB BYN KZT KGS UZS GEL AMD AZN TRY ILS AED SAR QAR EGP MAD ZAR NGN KES INR PKR CNY JPY KRW HKD TWD SGD THB VND IDR MYR PHP AUD NZD CAD MXN BRL ARS CLP COP'.split(' ');
  for (const c of spec) assert.ok(all.includes(c), `${c} missing from data file`);
  for (const e of data) assert.ok(Array.isArray(e.locales), e.code);
  for (const c of spec) assert.ok(data.find((e) => e.code === c).locales.length > 0, c);
});

// Local languages with no reliable native currency name in CLDR or a checked source; left hidden.
const NO_NATIVE_NAME = new Set(['MVR:dv', 'PYG:gn', 'LSL:st', 'TVD:tvl', 'ZWG:sn', 'ZWL:sn']);

test('info for known and unknown codes', () => {
  assert.equal(currencyInfo('JPY').base, 0);
  assert.equal(currencyInfo('IDR').base, 0);
  assert.equal(currencyInfo('KZT').dropMinorFrom, 1000);
  assert.equal(currencyInfo('CZK').primaryLocale, 'cs-CZ');
  assert.equal(currencyInfo('CZK').symbol, 'Kč');
  assert.equal(listName('ZZZ', 'en'), 'ZZZ');
  assert.equal(currencyInfo('ZZZ').known, false);
});

test('currencies outside the data file get a guessed country and language', () => {
  assert.deepEqual(guessLocales('MDL'), [{ region: 'MD', locale: 'ro-MD', lang: 'ro' }]);
  assert.deepEqual(localLangs('MDL'), ['ro']);
  assert.equal(currencyName('MDL', 'ro'), 'leu moldovenesc');
  assert.equal(guessLocales('XOF')[0].lang, 'fr');
  assert.deepEqual(guessLocales('XDR'), []);
  assert.ok(searchCodes(['MDL', 'CZK'], 'молдова').includes('MDL'));
});

test('local languages skip ru and en', () => {
  assert.deepEqual(localLangs('KZT'), ['kk']);
  assert.deepEqual(localLangs('EUR'), ['de', 'fr', 'es', 'it', 'fi']);
  assert.equal(languageSelfName('cs'), 'Čeština');
});

test('every local language has a built-in native name and language label', () => {
  for (const e of data) {
    for (const lang of localLangs(e.code)) {
      if (NO_NATIVE_NAME.has(`${e.code}:${lang}`)) continue;
      assert.ok(e.nameOverrides?.[lang], `${e.code} has no nameOverrides.${lang}`);
      assert.notEqual(languageSelfName(lang), lang, `no self-name for ${lang}`);
    }
  }
});

test('names', () => {
  assert.equal(currencyName('CZK', 'cs'), 'česká koruna');
  assert.ok(currencyName('CZK', 'ru'));
});

test('search', () => {
  assert.ok(searchCodes(all, 'казахстан').includes('KZT'));
  assert.ok(searchCodes(all, 'tenge').includes('KZT'));
  assert.ok(searchCodes(all, 'koruna').includes('CZK'));
  assert.ok(searchCodes(all, 'ceska').includes('CZK'));
  assert.ok(searchCodes(all, 'Kč').includes('CZK'));
  assert.deepEqual(searchCodes(['CZK', 'EUR'], ''), ['CZK', 'EUR']);
  assert.equal(foldText('Česká'), 'ceska');
});
