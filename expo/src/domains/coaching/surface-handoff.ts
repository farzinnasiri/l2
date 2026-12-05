import { useSyncExternalStore } from 'react';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@backend/platform/features';
import type { OpenL2CoachRequest } from '@backend/domains/coaching/presence/model';

export type SurfaceRequest = Omit<OpenL2CoachRequest, 'surface'> & {
  surface: NonNullable<OpenL2CoachRequest['surface']>;
  sendOnOpen?: boolean;
};

type ActiveSurface = { profileId: Id<'learningProfiles'>; request: SurfaceRequest; open: boolean };
let active: ActiveSurface | null = null;
const listeners = new Set<() => void>();

function subscribe(change: () => void) {
  listeners.add(change);
  return () => { listeners.delete(change); };
}

function update(next: ActiveSurface | null) {
  if (active === next) return;
  active = next;
  listeners.forEach(change => change());
}

export function openCoachSurface(profileId: Id<'learningProfiles'>, request: SurfaceRequest) {
  if (!FEATURES.OMNIPRESENT_COACH_AI_ENABLED) return;
  // Keep selected passages, attempts, and unsent drafts in memory.
  update({ profileId, request: { ...request }, open: true });
}

export function dismissCoachSurface(forget = false) {
  if (forget) update(null);
  else if (active?.open) update({ ...active, open: false });
}

export function useCoachSurface() {
  return useSyncExternalStore(subscribe, () => active, () => null);
}
