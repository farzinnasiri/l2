import { useSyncExternalStore } from 'react';
import type { L2FaceDoing } from '@/platform/sensory/l2-face/face-motion';
import type { L2Expression } from '@shared/sensory/model';

export type CoachDockEntry = { id: number; label: string; expression: L2Expression; doing?: L2FaceDoing; open: boolean; disabled: boolean; press: () => void };
export type CoachDock = { coach: CoachDockEntry | null };

let snapshot: CoachDock = { coach: null };
let nextId = 0;
const listeners = new Set<() => void>();

function emit(next: CoachDock) {
  snapshot = next;
  listeners.forEach(change => change());
}

export function newCoachDockId() {
  return ++nextId;
}

export function showCoachDock(entry: CoachDockEntry) {
  const current = snapshot.coach;
  const same = current && current.id === entry.id && current.label === entry.label && current.expression === entry.expression
    && current.open === entry.open && current.disabled === entry.disabled;
  if (!same) emit({ ...snapshot, coach: entry });
}

export function hideCoachDock(id: number) {
  if (snapshot.coach?.id === id) emit({ ...snapshot, coach: null });
}

export function useCoachDock() {
  return useSyncExternalStore(callback => {
    listeners.add(callback);
    return () => { listeners.delete(callback); };
  }, () => snapshot, () => snapshot);
}
