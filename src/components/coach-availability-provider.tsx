"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

type CoachAvailabilityView = FunctionReturnType<typeof api.coachAvailability.getStatus>;

type CoachAvailabilityContextValue = {
  availability: CoachAvailabilityView | undefined;
  loading: boolean;
};

const CoachAvailabilityContext = createContext<CoachAvailabilityContextValue | null>(null);

function nextInvalidationAt(availability: CoachAvailabilityView) {
  const candidates = [
    availability.nextTransitionAt,
    availability.limitedChat.resetsAt,
    availability.freeConversation.endsAt,
  ].filter((value): value is number => value !== null && value > availability.presentationNow);
  return candidates.length > 0 ? Math.min(...candidates) : null;
}

export function CoachAvailabilityProvider({ children }: { children: ReactNode }) {
  const { learningProfileId, profile } = useLanguage();
  const profileKey = learningProfileId ? String(learningProfileId) : null;
  const [clock, setClock] = useState(() => ({ profileKey: null as string | null, presentationNow: Date.now() }));
  const queryEnabled = Boolean(learningProfileId && profile?.setupStatus === "completed");
  const queryReady = queryEnabled && clock.profileKey === profileKey;
  const availability = useQuery(
    api.coachAvailability.getStatus,
    queryReady && learningProfileId ? { learningProfileId, presentationNow: clock.presentationNow } : "skip",
  );

  useEffect(() => {
    setClock({ profileKey, presentationNow: Date.now() });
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
    <CoachAvailabilityContext.Provider value={value}>
      {children}
    </CoachAvailabilityContext.Provider>
  );
}

export function useCoachAvailability() {
  const context = useContext(CoachAvailabilityContext);
  if (!context) throw new Error("useCoachAvailability must be used within CoachAvailabilityProvider");
  return context;
}
