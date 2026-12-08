import { beforeEach, expect, it, vi } from 'vitest';
import type { Id } from '@backend/_generated/dataModel';
import { rememberSurfaceSession, resumableSurfaceSession, surfaceSessionResumeKey } from './surface-session-resume';

const store = new Map<string, string>();
vi.mock('@/platform/storage/local-value', () => ({
  localValue: {
    get: (key: string) => store.get(key) ?? null,
    set: (key: string, value: string) => store.set(key, value),
    remove: (key: string) => store.delete(key),
  },
}));

const profile = 'profile' as Id<'learningProfiles'>;
const session = 'session' as Id<'coachSessions'>;
const key = surfaceSessionResumeKey(profile, { kind: 'practice' } as Parameters<typeof surfaceSessionResumeKey>[1]);

beforeEach(() => store.clear());

it('resumes the contextual conversation for the same surface within half an hour of a reload', () => {
  rememberSurfaceSession(key, session, 0);
  expect(resumableSurfaceSession(key, 29 * 60_000)).toBe(session);
});

it('starts fresh once half an hour has passed', () => {
  rememberSurfaceSession(key, session, 0);
  expect(resumableSurfaceSession(key, 30 * 60_000)).toBeNull();
  expect(store.size).toBe(0);
});
