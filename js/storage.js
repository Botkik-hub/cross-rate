// Safe localStorage wrapper with in-memory fallback. Never throws to the caller.

export const STORAGE_PREFIX = 'kurs';
export const SCHEMA_V = 1;

export const KEYS = {
  list: `${STORAGE_PREFIX}.list.v1`,
  settings: `${STORAGE_PREFIX}.settings.v1`,
  rates: `${STORAGE_PREFIX}.rates.v1`,
  flags: `${STORAGE_PREFIX}.flags.v1`,
  session: `${STORAGE_PREFIX}.session.v1`,
};

function memoryBackend() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
}

function probe(backend) {
  try {
    const k = `${STORAGE_PREFIX}.__probe`;
    backend.setItem(k, '1');
    backend.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

/** backend: an object with getItem/setItem/removeItem (localStorage). */
export function createStorage(backend) {
  let available = false;
  try {
    available = !!backend && probe(backend);
  } catch {
    available = false;
  }
  const store = available ? backend : memoryBackend();

  return {
    available,
    /** Read key; returns fallback unless the value is { v: 1, data } and validate(data) is true. */
    read(key, validate, fallback) {
      try {
        const raw = store.getItem(key);
        if (raw == null) return fallback;
        const obj = JSON.parse(raw);
        if (!obj || typeof obj !== 'object' || obj.v !== SCHEMA_V) return fallback;
        return validate(obj.data) ? obj.data : fallback;
      } catch {
        return fallback;
      }
    },
    write(key, data) {
      try {
        store.setItem(key, JSON.stringify({ v: SCHEMA_V, data }));
        return true;
      } catch {
        return false;
      }
    },
  };
}

export const isPlainObject = (x) =>
  x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;
