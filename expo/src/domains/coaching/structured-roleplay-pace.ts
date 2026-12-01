import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

type PaceClock = {
  startedAt: number;
  sampledAt: number;
  activeMs: number;
  systemWaitMs: number;
  foreground: boolean;
  waiting: boolean;
};

function sample(clock: PaceClock, now: number) {
  const delta = now - clock.sampledAt;
  if (clock.waiting) clock.systemWaitMs += delta;
  else if (clock.foreground) clock.activeMs += delta;
  clock.sampledAt = now;
}

export function useStructuredRoleplayPace(promptId: string | undefined, waiting: boolean) {
  const clock = useRef<PaceClock | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed(0);
    if (!promptId) {
      clock.current = null;
      return;
    }
    const now = performance.now();
    const current: PaceClock = {
      startedAt: now, sampledAt: now, activeMs: 0, systemWaitMs: 0,
      foreground: AppState.currentState == null || AppState.currentState === 'active', waiting: false,
    };
    clock.current = current;
    const update = () => {
      sample(current, performance.now());
      setElapsed(current.activeMs);
    };
    const subscription = AppState.addEventListener('change', state => {
      update();
      current.foreground = state === 'active';
    });
    const interval = setInterval(update, 500);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [promptId]);

  useEffect(() => {
    const current = clock.current;
    if (!current) return;
    sample(current, performance.now());
    current.waiting = waiting;
    setElapsed(current.activeMs);
  }, [promptId, waiting]);

  return {
    elapsed,
    capture() {
      const current = clock.current;
      if (!current) return undefined;
      const now = performance.now();
      sample(current, now);
      return {
        responseMs: Math.round(now - current.startedAt),
        activeResponseMs: Math.round(current.activeMs),
        systemWaitMs: Math.round(current.systemWaitMs),
      };
    },
  };
}
