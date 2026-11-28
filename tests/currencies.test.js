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
} from '../js/currencies.js';

const data = JSON.parse(readFileSync(new URL('../data/currencies.json', import.meta.url), 'utf8'));
setCurrencyData(data);
const all = data.map((e) => e.code);

test('data file has the initial set without duplicates', () => {
  assert.equal(new Set(all).size, all.length);
  const spec =
    'USD EUR GBP CHF CZK PLN HUF RON BGN SEK NOK DKK ISK UAH RUB BYN KZT KGS UZS GEL AMD AZN TRY ILS AED SAR QAR EGP MAD ZAR NGN KES INR PKR CNY JPY KRW HKD TWD SGD THB VND IDR MYR PHP AUD NZD CAD MXN BRL ARS CLP COP'.split(' ');
  assert.deepEqual([...all].sort(), [...spec].sort());
  for (const e of data) assert.ok(e.locales.length > 0, e.code);
});

test('info for known and unknown codes', () => {
  assert.equal(currencyInfo('JPY').base, 0);
  assert.equal(currencyInfo('IDR').base, 0);
  assert.equal(currencyInfo('KZT').dropMinorFrom, 1000);
  assert.equal(currencyInfo('CZK').primaryLocale, 'cs-CZ');
  assert.equal(currencyInfo('CZK').symbol, 'Kč');
  const fok = currencyInfo('FOK');
  assert.equal(fok.known, false);
  assert.equal(fok.primaryLocale, 'en');
  assert.equal(listName('FOK', 'en'), 'FOK');
});

test('local languages skip ru and en', () => {
  assert.deepEqual(localLangs('KZT'), ['kk']);
  assert.deepEqual(localLangs('EUR'), ['de', 'fr', 'es', 'it', 'fi']);
  assert.equal(languageSelfName('cs'), 'Čeština');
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
