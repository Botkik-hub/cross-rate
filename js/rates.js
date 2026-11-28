// Rates service: cache, freshness, on-demand fetch, validation (section 6.5).
// fetchFn, now and storage are injected so this runs in Node tests.
import { KEYS, isPlainObject } from './storage.js';

export const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
export const RATES_TTL_MS = 60 * 60 * 1000;
export const STALE_MS = 72 * 60 * 60 * 1000;
export const MANUAL_MIN_MS = 10 * 60 * 1000;
export const INTERACTION_MIN_MS = 60 * 1000;
export const BACKOFF_START_MS = 30 * 60 * 1000;
export const BACKOFF_MAX_MS = 6 * 60 * 60 * 1000;
export const TIMEOUT_MS = 8000;
const MIN_ENTRIES = 30;

/** Validate a provider response; returns a rates object or null. */
export function parseResponse(json, nowMs) {
  if (!isPlainObject(json) || json.result !== 'success' || !isPlainObject(json.rates)) return null;
  if (json.rates.USD !== 1) return null;
  const table = {};
  for (const [code, v] of Object.entries(json.rates)) {
    if (/^[A-Z]{3}$/.test(code) && typeof v === 'number' && Number.isFinite(v) && v > 0) table[code] = v;
  }
  if (Object.keys(table).length < MIN_ENTRIES) return null;
  const updated = Number(json.time_last_update_unix);
  return {
    base: 'USD',
    table,
    providerUpdatedAt: Number.isFinite(updated) && updated > 0 ? updated * 1000 : nowMs,
    fetchedAt: nowMs,
  };
}

/** Validate a cached rates object read from storage. */
export function isValidRates(r) {
  if (!isPlainObject(r) || !isPlainObject(r.table) || r.table.USD !== 1) return false;
  if (!Number.isFinite(r.providerUpdatedAt) || !Number.isFinite(r.fetchedAt)) return false;
  return Object.values(r.table).every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
}

export function isStale(rates, nowMs) {
  return !rates || nowMs - rates.providerUpdatedAt > STALE_MS;
}

function expired(rates, nowMs) {
  if (!rates) return true;
  const age = nowMs - rates.fetchedAt;
  // A fetchedAt in the future means the clock moved; treat as expired.
  return age >= RATES_TTL_MS || age < -5 * 60 * 1000;
}

/**
 * createRatesService({ fetchFn, now, storage, onChange, url })
 * onChange({ rates, status }) is called whenever rates or status change.
 */
export function createRatesService({ fetchFn, now, storage, onChange = () => {}, url = RATES_URL }) {
  let rates = storage.read(KEYS.rates, isValidRates, null);
  let status = 'idle';
  let inflight = null;
  let backoffMs = 0;
  let backoffUntil = 0;
  let lastInteractionCheck = -Infinity;
  let lastManualAt = -Infinity;

  const emit = () => onChange({ rates, status });

  async function doFetch() {
    status = 'loading';
    emit();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
    let parsed = null;
    try {
      const res = await fetchFn(url, { signal: ctrl?.signal, cache: 'no-cache', credentials: 'omit' });
      if (res && res.ok) parsed = parseResponse(await res.json(), now());
    } catch {
      parsed = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (parsed) {
      rates = parsed;
      storage.write(KEYS.rates, rates);
      status = 'idle';
      backoffMs = 0;
      backoffUntil = 0;
      emit();
      return 'fetched';
    }
    status = 'error';
    backoffMs = backoffMs ? Math.min(backoffMs * 2, BACKOFF_MAX_MS) : BACKOFF_START_MS;
    backoffUntil = now() + backoffMs;
    emit();
    return 'error';
  }

  function run() {
    inflight = doFetch().finally(() => {
      inflight = null;
    });
    return inflight;
  }

  return {
    get rates() {
      return rates;
    },
    get status() {
      return status;
    },
    /** trigger: 'start' | 'visible' | 'interaction'. Resolves to what happened. */
    async ensure(trigger) {
      const t = now();
      if (trigger === 'interaction') {
        if (t - lastInteractionCheck < INTERACTION_MIN_MS) return 'throttled';
        lastInteractionCheck = t;
      }
      if (inflight) return 'inflight';
      if (!expired(rates, t)) return 'fresh';
      if (t < backoffUntil) return 'backoff';
      return run();
    },
    /** Header refresh button and Retry. Resolves to 'fetched' | 'error' | 'limited' | 'inflight'. */
    async refresh() {
      const t = now();
      if (inflight) return 'inflight';
      const needs = !rates || isStale(rates, t) || status === 'error';
      const lastFetch = Math.max(lastManualAt, rates ? rates.fetchedAt : -Infinity);
      if (!needs && t - lastFetch < MANUAL_MIN_MS) return 'limited';
      lastManualAt = t;
      return run();
    },
    /** Replace rates from another tab (storage event). */
    reload() {
      const r = storage.read(KEYS.rates, isValidRates, null);
      if (r) {
        rates = r;
        emit();
      }
    },
  };
}
