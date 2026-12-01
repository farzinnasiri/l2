import { useAuth } from '@clerk/expo';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const ClerkConnectionContext = createContext({ retryCount: 0, retry: () => {} });

// Clerk's Expo token getter can change on render. Convex needs a stable
// function during a session, and a new one when retrying after a token failure.
export function useClerkForConvex() {
  const { isLoaded, isSignedIn, getToken, sessionId, sessionClaims } = useAuth();
  const { retryCount } = useContext(ClerkConnectionContext);
  const previousRetry = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const failedSession = useRef<string | null>(null);
  const current = useRef({ getToken, audience: sessionClaims?.aud, sessionId, attempt });
  useLayoutEffect(() => {
    current.current = { getToken, audience: sessionClaims?.aud, sessionId, attempt };
  }, [getToken, sessionClaims?.aud, sessionId, attempt]);

  useEffect(() => {
    if (!sessionId) return;
    const interval = setInterval(() => {
      if (failedSession.current === sessionId) {
        failedSession.current = null;
        setAttempt(value => value + 1);
      }
    }, 10_000);
    return () => clearInterval(interval);
  }, [sessionId]);

  const fetchAccessToken = useCallback(async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
    const session = current.current;
    if (!sessionId || session.sessionId !== sessionId || session.attempt !== attempt) return null;
    const skipCache = forceRefreshToken || previousRetry.current !== retryCount;
    previousRetry.current = retryCount;
    let token: string | null;
    try {
      token = await session.getToken(session.audience === 'convex'
        ? { skipCache }
        : { template: 'convex', skipCache });
    } catch {
      token = null;
    }
    if (current.current.sessionId !== sessionId || current.current.attempt !== attempt) return null;
    failedSession.current = token ? null : sessionId;
    return token;
  }, [sessionId, attempt, retryCount]);

  return { isLoading: !isLoaded, isAuthenticated: isSignedIn === true, fetchAccessToken };
}
