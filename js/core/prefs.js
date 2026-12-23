// Tiny preferences store: one JSON blob under one key. Never throws on storage trouble.

export const PREFS_KEY = 'universe-prefs';
export const DEFAULTS = Object.freeze({
  sound: false,
  motion: 'auto',
  lastWorld: 'entrance',
  shipitBest: 0,
});

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // some browsers throw just for touching localStorage
  }
}

function load(storage) {
  const state = { ...DEFAULTS };
  if (!storage) return state;
  try {
    const parsed = JSON.parse(storage.getItem(PREFS_KEY));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const key of Object.keys(DEFAULTS)) {
        if (typeof parsed[key] === typeof DEFAULTS[key]) state[key] = parsed[key];
      }
    }
  } catch {
    // unreadable storage or corrupt JSON: stay on defaults
  }
  return state;
}

export function createPrefs(storage = defaultStorage()) {
  const state = load(storage);
  return {
    get(key) {
      return Object.hasOwn(DEFAULTS, key) ? state[key] : undefined;
    },
    set(key, value) {
      if (!Object.hasOwn(DEFAULTS, key)) return;
      state[key] = value;
      if (!storage) return;
      try {
        storage.setItem(PREFS_KEY, JSON.stringify(state));
      } catch {
        // storage refused the write: the in-memory value still holds for this session
      }
    },
    all() {
      return { ...state };
    },
  };
}
