"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type PaceClock = {
  promptId: string;
  targetMs: number;
  wallStartedAt: number;
  activeMs: number;
  activeStartedAt: number | null;
  systemWaitMs: number;
  systemWaitStartedAt: number | null;
  usedTranslation: boolean;
  submitted: boolean;
};

type PaceView = {
  elapsedMs: number;
  targetMs: number;
  submitted: boolean;
};

function activeElapsed(clock: PaceClock) {
  if (clock.activeStartedAt === null || clock.submitted) return clock.activeMs;
  return clock.activeMs + (performance.now() - clock.activeStartedAt);
}

export function useRoleplayPace({
  enabled,
  promptId,
  targetMs,
}: {
  enabled: boolean;
  promptId?: string;
  targetMs?: number;
}) {
  const clockRef = useRef<PaceClock | null>(null);
  const [view, setView] = useState<PaceView | null>(null);

  const syncView = useCallback(() => {
    const clock = clockRef.current;
    if (!clock) {
      setView(null);
      return;
    }
    setView({
      elapsedMs: Math.round(activeElapsed(clock)),
      targetMs: clock.targetMs,
      submitted: clock.submitted,
    });
  }, []);

  useEffect(() => {
    if (!enabled || !promptId || !targetMs) {
      clockRef.current = null;
      setView(null);
      return;
    }

    const now = performance.now();
    clockRef.current = {
      promptId,
      targetMs,
      wallStartedAt: Date.now(),
      activeMs: 0,
      activeStartedAt: document.visibilityState === "visible" ? now : null,
      systemWaitMs: 0,
      systemWaitStartedAt: null,
      usedTranslation: false,
      submitted: false,
    };
    syncView();

    const handleVisibilityChange = () => {
      const clock = clockRef.current;
      if (!clock || clock.submitted) return;
      const current = performance.now();
      if (document.visibilityState === "hidden" && clock.activeStartedAt !== null) {
        clock.activeMs += current - clock.activeStartedAt;
        clock.activeStartedAt = null;
      } else if (
        document.visibilityState === "visible"
        && clock.activeStartedAt === null
        && clock.systemWaitStartedAt === null
      ) {
        clock.activeStartedAt = current;
      }
      syncView();
    };

    const intervalId = window.setInterval(syncView, 500);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, promptId, syncView, targetMs]);

  const markTranslationUsed = useCallback(() => {
    if (clockRef.current) clockRef.current.usedTranslation = true;
  }, []);

  const setSystemWaiting = useCallback((waiting: boolean) => {
    const clock = clockRef.current;
    if (!clock || clock.submitted) return;
    const now = performance.now();
    if (waiting && clock.systemWaitStartedAt === null) {
      if (clock.activeStartedAt !== null) {
        clock.activeMs += now - clock.activeStartedAt;
        clock.activeStartedAt = null;
      }
      clock.systemWaitStartedAt = now;
    } else if (!waiting && clock.systemWaitStartedAt !== null) {
      clock.systemWaitMs += now - clock.systemWaitStartedAt;
      clock.systemWaitStartedAt = null;
      clock.activeStartedAt = document.visibilityState === "visible" ? now : null;
    }
    syncView();
  }, [syncView]);

  const capture = useCallback(() => {
    const clock = clockRef.current;
    if (!clock) return undefined;
    const elapsedMs = Math.round(activeElapsed(clock));
    const systemWaitMs = Math.round(
      clock.systemWaitMs
        + (clock.systemWaitStartedAt === null ? 0 : performance.now() - clock.systemWaitStartedAt),
    );
    clock.activeMs = elapsedMs;
    clock.activeStartedAt = null;
    clock.submitted = true;
    syncView();
    return {
      responseMs: Math.max(0, Date.now() - clock.wallStartedAt),
      activeResponseMs: elapsedMs,
      systemWaitMs,
      usedTranslation: clock.usedTranslation,
    };
  }, [syncView]);

  const resume = useCallback(() => {
    const clock = clockRef.current;
    if (!clock || !clock.submitted) return;
    clock.submitted = false;
    clock.activeStartedAt = document.visibilityState === "visible" && clock.systemWaitStartedAt === null
      ? performance.now()
      : null;
    syncView();
  }, [syncView]);

  return {
    view,
    capture,
    resume,
    markTranslationUsed,
    setSystemWaiting,
  };
}
