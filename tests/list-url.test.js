import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseListParams, buildListUrl, mergeLists, MAX_LIST } from '../js/list-url.js';

const allowed = new Set(['CZK', 'EUR', 'KZT', 'USD', 'JPY', 'GBP', ...Array.from({ length: 30 }, (_, i) => 'Q' + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(65 + Math.floor(i / 26)))]);

test('round trip', () => {
  const list = { codes: ['CZK', 'EUR', 'KZT', 'USD'], pinned: 'CZK' };
  const url = buildListUrl('http://localhost:8080/', list);
  assert.equal(url, 'http://localhost:8080/?c=CZK,EUR,KZT,USD&p=CZK');
  assert.deepEqual(parseListParams(url, allowed), list);
});

test('accepted input forms', () => {
  assert.deepEqual(parseListParams('?c=eur,usd', allowed), { codes: ['EUR', 'USD'], pinned: null });
  assert.deepEqual(parseListParams('c=EUR%2CUSD', allowed), { codes: ['EUR', 'USD'], pinned: null });
  assert.deepEqual(parseListParams('https://x.test/app/?c=EUR,USD#top', allowed), {
    codes: ['EUR', 'USD'],
    pinned: null,
  });
});

test('unknown dropped, duplicates removed, order kept', () => {
  assert.deepEqual(parseListParams('?c=EUR,XYZ,EUR,<b>,USD', allowed), { codes: ['EUR', 'USD'], pinned: null });
});

test('cap', () => {
  const many = [...allowed].slice(0, 30).join(',');
  assert.equal(parseListParams('?c=' + many, allowed).codes.length, MAX_LIST);
});

test('pinned must be in list and moves first', () => {
  assert.deepEqual(parseListParams('?c=EUR,USD&p=GBP', allowed), { codes: ['EUR', 'USD'], pinned: null });
  assert.deepEqual(parseListParams('?c=EUR,USD&p=usd', allowed), { codes: ['USD', 'EUR'], pinned: 'USD' });
});

test('garbage returns null', () => {
  for (const g of ['', 'hello', '?c=', '?c=XYZ,123', '?p=EUR', null, 42]) {
    assert.equal(parseListParams(g, allowed), null, String(g));
  }
});

test('merge', () => {
  const mine = { codes: ['CZK', 'EUR'], pinned: 'CZK' };
  const theirs = { codes: ['USD', 'EUR', 'KZT'], pinned: 'USD' };
  assert.deepEqual(mergeLists(mine, theirs, 'replace'), { list: theirs, dropped: 0 });
  assert.deepEqual(mergeLists(mine, theirs, 'add'), {
    list: { codes: ['CZK', 'EUR', 'USD', 'KZT'], pinned: 'CZK' },
    dropped: 0,
  });
  const full = { codes: [...allowed].slice(6, 6 + 19), pinned: null };
  const r = mergeLists(full, theirs, 'add');
  assert.equal(r.list.codes.length, MAX_LIST);
  assert.equal(r.dropped, 2);
});
