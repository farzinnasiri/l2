import type { Id } from '@backend/_generated/dataModel';
import { localValue } from '@/platform/storage/local-value';
import { coachSurfaceScopeKey, type CoachSurfaceRef } from './surface';

const SURFACE_SESSION_RESUME_MS = 30 * 60_000;

export function surfaceSessionResumeKey(learningProfileId: Id<'learningProfiles'>, surface: CoachSurfaceRef) {
  return `l2:surface-session:${learningProfileId}:${coachSurfaceScopeKey(surface)}`;
}

export function rememberSurfaceSession(key: string, coachSessionId: Id<'coachSessions'>, now = Date.now()) {
  try { localValue.set(key, JSON.stringify({ coachSessionId, savedAt: now })); } catch {}
}

export function resumableSurfaceSession(key: string, now = Date.now()): Id<'coachSessions'> | null {
  try {
    const saved = localValue.get(key);
    if (!saved) return null;
    const { coachSessionId, savedAt } = JSON.parse(saved) as { coachSessionId?: unknown; savedAt?: unknown };
    if (typeof coachSessionId !== 'string' || typeof savedAt !== 'number' || now - savedAt >= SURFACE_SESSION_RESUME_MS) {
      localValue.remove(key);
      return null;
    }
    return coachSessionId as Id<'coachSessions'>;
  } catch {
    return null;
  }
}
