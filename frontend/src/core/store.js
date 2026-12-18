const state = {
  preset: '0',
  online: false,
  running: false,
  shownLines: new Set(),
  result: null,
  drawerOpen: false,
};

const listeners = new Set();

export const getState = () => state;

// Listeners get the full state and the patch, so they can skip changes they don't care about.
export function setState(patch) {
  Object.assign(state, patch);
  for (const fn of listeners) fn(state, patch);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
