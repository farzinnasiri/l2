import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import { Platform } from 'react-native';
import type { L2Expression } from '@shared/sensory/model';
import { useLayoutClass } from '@/theme/tokens';

export type CoachDockEntry = { id: number; label: string; expression: L2Expression; open: boolean; disabled: boolean; press: () => void };
export type DockAction = { key: string; label: string; icon: ComponentType<{ size: number; color: string }>; onPress: () => void };
export type CoachDock = { coach: CoachDockEntry | null; actions: DockAction[] };

let snapshot: CoachDock = { coach: null, actions: [] };
let actionsOwner: number | null = null;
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

export function useDocksActions() {
  const { compact } = useLayoutClass();
  return compact && Platform.OS !== 'android';
}

export function useDockActions(actions: DockAction[], active: boolean) {
  const [id] = useState(newCoachDockId);
  const latest = useRef(actions);
  useLayoutEffect(() => { latest.current = actions; });
  const signature = actions.map(action => `${action.key}:${action.label}`).join('|');
  useEffect(() => {
    if (!active) {
      if (actionsOwner === id) { actionsOwner = null; emit({ ...snapshot, actions: [] }); }
      return;
    }
    actionsOwner = id;
    emit({ ...snapshot, actions: latest.current.map((action, index) => ({
      ...action, onPress: () => latest.current[index]?.onPress(),
    })) });
  }, [active, id, signature]);
  useEffect(() => () => {
    if (actionsOwner === id) { actionsOwner = null; emit({ ...snapshot, actions: [] }); }
  }, [id]);
}
