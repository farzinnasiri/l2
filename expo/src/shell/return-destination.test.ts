import { expect, it, vi } from 'vitest';

vi.mock('@/domains/practice/config', () => ({ PRACTICE_MODES: {} }));
vi.mock('@/domains/learning-profile/onboarding-flow', () => ({ isProfileEditSection: () => false }));

const { appDestination, authDestination } = await import('./return-destination');
const session = 'kx73y6030ckwjagfqzdg4anfx58kepea';

it('keeps an older Coach session link through sign-in', () => {
  expect(appDestination('/chat', { sessionId: session })).toBe(`/chat?coachSessionId=${session}`);
  expect(authDestination({ returnTo: `/chat?sessionId=${session}` })).toBe(`/chat?coachSessionId=${session}`);
});

it('prefers the current Coach session parameter', () => {
  expect(appDestination('/chat', { coachSessionId: session, sessionId: 'abcdefghijabcdefghij1' })).toBe(`/chat?coachSessionId=${session}`);
});
