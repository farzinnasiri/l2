/**
 * The reply draft changes on every keystroke. It lives outside React state so typing re-renders only
 * the composer that subscribes to it, never the game screen or the 3D scene.
 */
export type DraftStore = { get: () => string; set: (value: string) => void; subscribe: (listener: () => void) => () => void };

export function createDraftStore(initial = ""): DraftStore {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: next => { if (next === value) return; value = next; listeners.forEach(listener => listener()); },
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}
