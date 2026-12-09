import { useEffect, useSyncExternalStore } from 'react';

/**
 * Lets a tab screen fold the native tab bar away while it is in a focused mode, such as searching the Library.
 * The tab bar comes back when the last screen asking for it to hide lets go.
 */
const hiders = new Set<number>();
const listeners = new Set<() => void>();
let next = 0;
let hidden = false;
const emit = () => { hidden = hiders.size > 0; listeners.forEach(listener => listener()); };

export function useHideTabBar(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const id = ++next;
    hiders.add(id);
    emit();
    return () => { hiders.delete(id); emit(); };
  }, [active]);
}

export function useTabBarHidden() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => hidden, () => hidden);
}
