import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage, KEYS } from '../js/storage.js';
import {
  createRatesService,
  parseResponse,
  isStale,
  RATES_TTL_MS,
  MANUAL_MIN_MS,
  BACKOFF_START_MS,
  STALE_MS,
} from '../js/rates.js';

const HOUR = 3600 * 1000;

function memBackend() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
}

function goodPayload(updatedSec = 1795824151) {
  const rates = { USD: 1 };
  for (let i = 0; i < 40; i++) rates['A' + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(65 + Math.floor(i / 26))] = 1 + i;
  rates.EUR = 0.9;
  rates.CZK = 22.5;
  return { result: 'success', time_last_update_unix: updatedSec, time_next_update_unix: updatedSec + 86400, base_code: 'USD', rates };
}

function setup({ payload = goodPayload(), fail = false, cached = null } = {}) {
  let clock = 1795824151000 + HOUR;
  const calls = [];
  const storage = createStorage(memBackend());
  if (cached) storage.write(KEYS.rates, cached);
  const fetchFn = async (url) => {
    calls.push(url);
    if (fail) throw new Error('offline');
    return { ok: true, json: async () => structuredClone(typeof payload === 'function' ? payload() : payload) };
  };
  const svc = createRatesService({ fetchFn, now: () => clock, storage });
  return {
    svc,
    calls,
    storage,
    advance: (ms) => (clock += ms),
    get now() {
      return clock;
    },
  };
}

test('no cache fetches', async () => {
  const s = setup();
  assert.equal(await s.svc.ensure('start'), 'fetched');
  assert.equal(s.calls.length, 1);
  assert.equal(s.svc.rates.table.EUR, 0.9);
  assert.equal(s.svc.rates.providerUpdatedAt, 1795824151000);
  assert.ok(s.storage.read(KEYS.rates, () => true, null));
});

test('cache younger than TTL does not fetch, older does', async () => {
  const s = setup();
  await s.svc.ensure('start');
  s.advance(RATES_TTL_MS - 1000);
  assert.equal(await s.svc.ensure('visible'), 'fresh');
  assert.equal(s.calls.length, 1);
  s.advance(2000);
  assert.equal(await s.svc.ensure('visible'), 'fetched');
  assert.equal(s.calls.length, 2);
});

test('interaction checks are throttled to once a minute', async () => {
  const s = setup();
  await s.svc.ensure('start');
  s.advance(RATES_TTL_MS - 10 * 1000);
  assert.equal(await s.svc.ensure('interaction'), 'fresh');
  s.advance(20 * 1000); // cache now expired, but last check was 20 s ago
  assert.equal(await s.svc.ensure('interaction'), 'throttled');
  s.advance(60 * 1000);
  assert.equal(await s.svc.ensure('interaction'), 'fetched');
  assert.equal(s.calls.length, 2);
});

test('no fetch without a trigger', async () => {
  const s = setup();
  s.advance(10 * HOUR);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(s.calls.length, 0);
});

test('failure keeps the cache and backs off', async () => {
  const cached = parseResponse(goodPayload(), 1795824151000);
  const s = setup({ fail: true, cached });
  s.advance(2 * HOUR);
  assert.equal(await s.svc.ensure('visible'), 'error');
  assert.equal(s.svc.rates.table.EUR, 0.9);
  assert.equal(s.svc.status, 'error');
  s.advance(BACKOFF_START_MS - 1000);
  assert.equal(await s.svc.ensure('visible'), 'backoff');
  s.advance(2000);
  assert.equal(await s.svc.ensure('visible'), 'error');
  s.advance(BACKOFF_START_MS + 1000);
  assert.equal(await s.svc.ensure('visible'), 'backoff', 'backoff doubled');
  assert.equal(s.calls.length, 2);
});

test('malformed response keeps the cache', async () => {
  const cached = parseResponse(goodPayload(), 1795824151000);
  for (const bad of [
    { result: 'error' },
    { result: 'success', rates: [] },
    { result: 'success', rates: { USD: 2, EUR: 1 } },
    { result: 'success', rates: { USD: 1, EUR: 0.9 } },
    'not json object',
  ]) {
    const s = setup({ payload: bad, cached });
    s.advance(2 * HOUR);
    assert.equal(await s.svc.ensure('start'), 'error');
    assert.equal(s.svc.rates.table.CZK, 22.5);
  }
});

test('one invalid entry is dropped and the rest saved', async () => {
  const p = goodPayload();
  p.rates.BAD = -1;
  p.rates.NAN = 'x';
  const r = parseResponse(p, 0);
  assert.ok(r);
  assert.equal(r.table.BAD, undefined);
  assert.equal(r.table.NAN, undefined);
  assert.equal(r.table.EUR, 0.9);
});

test('manual refresh rate limit', async () => {
  const s = setup();
  await s.svc.ensure('start');
  s.advance(60 * 1000);
  assert.equal(await s.svc.refresh(), 'limited');
  s.advance(MANUAL_MIN_MS);
  assert.equal(await s.svc.refresh(), 'fetched');
  s.advance(60 * 1000);
  assert.equal(await s.svc.refresh(), 'limited');
  assert.equal(s.calls.length, 2);
});

test('manual refresh bypasses the limit after an error or when stale', async () => {
  const s = setup({ fail: true });
  assert.equal(await s.svc.ensure('start'), 'error');
  assert.equal(await s.svc.refresh(), 'error');
  assert.equal(await s.svc.refresh(), 'error');
  assert.equal(s.calls.length, 3);

  const old = parseResponse(goodPayload(), 1795824151000);
  old.providerUpdatedAt -= STALE_MS + HOUR;
  const t = setup({ cached: old });
  assert.equal(await t.svc.refresh(), 'fetched');
});

test('stale is computed from providerUpdatedAt', () => {
  const r = { providerUpdatedAt: 0, fetchedAt: STALE_MS * 10 };
  assert.equal(isStale(r, STALE_MS + 1), true);
  assert.equal(isStale(r, STALE_MS - 1), false);
});

test('corrupt storage does not break startup', () => {
  const backend = memBackend();
  backend.setItem(KEYS.rates, '{not json');
  const storage = createStorage(backend);
  const svc = createRatesService({ fetchFn: async () => ({}), now: () => 0, storage });
  assert.equal(svc.rates, null);
});
