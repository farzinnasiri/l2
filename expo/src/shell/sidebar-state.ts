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

/**
 * How far the app's content starts from the window's left edge: the sidebar's
 * width, or 0 without one. Centered dialogs use it to center on the content.
 */
const insetListeners = new Set<() => void>();
let inset = 0;

export function setContentInset(next: number) {
  if (next === inset) return;
  inset = next;
  insetListeners.forEach(listener => listener());
}

export function useContentInset() {
  return useSyncExternalStore(listener => {
    insetListeners.add(listener);
    return () => insetListeners.delete(listener);
  }, () => inset, () => 0);
}
