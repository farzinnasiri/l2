"use client";

import { useEffect, useState } from "react";
import type { LanguageCode } from "@shared/learning-profile/languages";
import type { ProactiveInvitation } from "@backend/domains/coaching/presence/model";
import {
  proactiveHomeInvitationDelay,
  selectProactiveInvitation,
  shouldPlanProactiveHomeInvitation,
} from "@backend/domains/coaching/presence/proactive_invitations";

type StoredInvitationPlan =
  | { status: "skipped" | "shown" }
  | { status: "pending"; showAt: number; invitation: ProactiveInvitation };

function storageKey(learningProfileId: string) {
  return `l2:proactive-home-invitation:${learningProfileId}`;
}

function readPlan(key: string): StoredInvitationPlan | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as StoredInvitationPlan | null;
    if (value?.status === "skipped" || value?.status === "shown") return value;
    if (value?.status === "pending"
      && Number.isFinite(value.showAt)
      && typeof value.invitation?.templateId === "string"
      && typeof value.invitation?.text === "string") {
      return value;
    }
  } catch {
    // A blocked or malformed session preference should not break Home.
  }
  return null;
}

function writePlan(key: string, plan: StoredInvitationPlan) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(plan));
  } catch {
    // Session persistence is optional; the current timer can still run.
  }
}

export function useProactiveHomeInvitation(input: {
  enabled: boolean;
  learningProfileId: string | null;
  language: LanguageCode;
  proficiencyLevel: number;
  learnerName?: string | null;
}) {
  const [invitation, setInvitation] = useState<ProactiveInvitation | null>(null);

  useEffect(() => {
    setInvitation(null);
    if (!input.enabled || !input.learningProfileId) return;

    const key = storageKey(input.learningProfileId);
    let plan = readPlan(key);
    if (plan?.status === "shown" || plan?.status === "skipped") return;

    if (!plan) {
      if (!shouldPlanProactiveHomeInvitation()) {
        writePlan(key, { status: "skipped" });
        return;
      }
      plan = {
        status: "pending",
        showAt: Date.now() + proactiveHomeInvitationDelay(),
        invitation: selectProactiveInvitation({
          language: input.language,
          proficiencyLevel: input.proficiencyLevel,
          localHour: new Date().getHours(),
          name: input.learnerName,
        }),
      };
      writePlan(key, plan);
    }

    if (plan.status !== "pending") return;

    const pendingPlan = plan;
    const show = () => {
      writePlan(key, { status: "shown" });
      setInvitation(pendingPlan.invitation);
    };
    const showWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", showWhenVisible);
      show();
    };
    const remaining = Math.max(0, pendingPlan.showAt - Date.now());
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") show();
      else document.addEventListener("visibilitychange", showWhenVisible);
    }, remaining);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", showWhenVisible);
    };
  }, [
    input.enabled,
    input.language,
    input.learnerName,
    input.learningProfileId,
    input.proficiencyLevel,
  ]);

  return invitation;
}
