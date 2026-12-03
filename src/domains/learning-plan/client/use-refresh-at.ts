"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

// Convex subscriptions react to data changes, not to time passing; this bumps a
// refresh key at `nextRefreshAt` so time-based state (an invitation reappearing) updates.
export function useRefreshAt(
  nextRefreshAt: number | null | undefined,
  refresh: Dispatch<SetStateAction<number>>,
) {
  const refreshedAt = useRef<number | null>(null);
  useEffect(() => {
    if (nextRefreshAt == null) return;
    const refreshIfDue = () => {
      if (
        document.visibilityState !== "hidden" &&
        Date.now() >= nextRefreshAt &&
        refreshedAt.current !== nextRefreshAt
      ) {
        refreshedAt.current = nextRefreshAt;
        refresh((key) => key + 1);
      }
    };
    const timer = setTimeout(refreshIfDue, Math.max(0, nextRefreshAt - Date.now()));
    document.addEventListener("visibilitychange", refreshIfDue);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshIfDue);
    };
  }, [nextRefreshAt, refresh]);
}
