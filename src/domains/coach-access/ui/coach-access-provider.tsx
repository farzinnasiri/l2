"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

type CoachAccessView = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getStatus>;

type CoachAccessContextValue = {
  availability: CoachAccessView | undefined;
  loading: boolean;
};

const CoachAccessContext = createContext<CoachAccessContextValue | null>(null);

function nextInvalidationAt(availability: CoachAccessView) {
  const candidates = [
    availability.nextTransitionAt,
    availability.limitedChat.resetsAt,
  ].filter((value): value is number => value !== null && value > availability.presentationNow);
  return candidates.length > 0 ? Math.min(...candidates) : null;
}

export function CoachAccessProvider({ children }: { children: ReactNode }) {
  const { learningProfileId, profile } = useLanguage();
  const profileKey = learningProfileId ? String(learningProfileId) : null;
  const [clock, setClock] = useState(() => ({ profileKey: null as string | null, presentationNow: 0 }));
  const queryEnabled = Boolean(learningProfileId && profile?.setupStatus === "completed");
  const queryReady = queryEnabled && clock.profileKey === profileKey;
  const availability = useQuery(
    api.domains.coach_access.availability_interface.getStatus,
    queryReady && learningProfileId ? { learningProfileId, presentationNow: clock.presentationNow } : "skip",
  );

  useEffect(() => {
    // Appointments and local-day resets fall on minute boundaries. Refreshes
    // within that minute can reuse a query result; exact transitions below
    // still invalidate immediately, including access-grant expiry.
    setClock({ profileKey, presentationNow: Math.floor(Date.now() / 60_000) * 60_000 });
  }, [profileKey]);

  const invalidationAt = availability ? nextInvalidationAt(availability) : null;
  useEffect(() => {
    if (invalidationAt === null) return;
    const delay = Math.max(0, invalidationAt - Date.now() + 250);
    const timer = window.setTimeout(() => {
      setClock((current) => ({ ...current, presentationNow: Date.now() }));
    }, Math.min(delay, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [invalidationAt]);

  useEffect(() => {
    if (invalidationAt === null) return;
    const refreshAfterBoundary = () => {
      if (document.visibilityState === "visible" && Date.now() >= invalidationAt) {
        setClock((current) => ({ ...current, presentationNow: Date.now() }));
      }
    };
    document.addEventListener("visibilitychange", refreshAfterBoundary);
    window.addEventListener("focus", refreshAfterBoundary);
    return () => {
      document.removeEventListener("visibilitychange", refreshAfterBoundary);
      window.removeEventListener("focus", refreshAfterBoundary);
    };
  }, [invalidationAt]);

  const value = useMemo(() => ({
    availability,
    loading: queryEnabled && (!queryReady || availability === undefined),
  }), [availability, queryEnabled, queryReady]);

  return (
    <CoachAccessContext.Provider value={value}>
      {children}
    </CoachAccessContext.Provider>
  );
}

export function useCoachAccess() {
  const context = useContext(CoachAccessContext);
  if (!context) throw new Error("useCoachAccess must be used within CoachAccessProvider");
  return context;
}
