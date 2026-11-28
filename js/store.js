// Tiny state container: one state object, subscribe and update.

export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    /** update(fn) where fn(state) returns a new state (or the same one for no change). */
    update(fn) {
      const next = fn(state);
      if (next === state) return;
      const prev = state;
      state = next;
      for (const l of listeners) l(state, prev);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
