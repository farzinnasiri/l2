import { useSyncExternalStore } from 'react';

/**
 * Whether the learner collapsed the desktop sidebar to its rail. Remembered in
 * this browser only; every read and write tolerates blocked storage.
 */
const KEY = 'l2.sidebar.collapsed';
const listeners = new Set<() => void>();
let collapsed = read();

function read() {
  try { return globalThis.localStorage?.getItem(KEY) === '1'; } catch { return false; }
}

export function setSidebarCollapsed(next: boolean) {
  collapsed = next;
  try { globalThis.localStorage?.setItem(KEY, next ? '1' : '0'); } catch { /* Still collapses for this visit. */ }
  listeners.forEach(listener => listener());
}

export function useSidebarCollapsed() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => collapsed, () => false);
}
