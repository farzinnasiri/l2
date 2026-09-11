"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import type { PlanningCommitmentRequest } from "@/domains/learning-plan/ui/plan-with-l2";

function stripPlanParams(pathname: string, searchParams: URLSearchParams) {
  const params = new URLSearchParams(searchParams.toString());
  params.delete("planCommitment");
  params.delete("planGoal");
  params.delete("planIntent");
  params.delete("planProfile");
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}`;
}

export function usePlanCommitmentLink() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { learningProfileId, profiles, loading, activateLearningProfile } = useLanguage();
  const [commitmentRequest, setCommitmentRequest] = useState<PlanningCommitmentRequest | null>(null);
  const handledLink = useRef<string | null>(null);

  const clearLink = useCallback(() => {
    router.replace(stripPlanParams(pathname, new URLSearchParams(searchParams.toString())), { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (loading) return;
    const commitmentId = searchParams.get("planCommitment");
    const goalId = searchParams.get("planGoal");
    const intentRaw = searchParams.get("planIntent");
    const planProfile = searchParams.get("planProfile");
    if (!commitmentId || !goalId) return;
    const intent = intentRaw === "report" || intentRaw === "adjust" ? intentRaw : "check_in";
    const linkKey = `${planProfile ?? ""}:${goalId}:${commitmentId}:${intent}`;
    if (handledLink.current === linkKey) return;

    if (planProfile) {
      const ownedProfile = profiles.find(
        (profile) => profile.learningProfileId === planProfile,
      );
      if (!ownedProfile) {
        handledLink.current = linkKey;
        toast.error("That plan is no longer available.");
        clearLink();
        return;
      }
      if (learningProfileId !== planProfile) {
        void activateLearningProfile(ownedProfile.learningProfileId).catch(() => {
          handledLink.current = linkKey;
          toast.error("That plan could not be opened.");
          clearLink();
        });
        return;
      }
    }

    if (!learningProfileId) return;
    handledLink.current = linkKey;
    setCommitmentRequest({
      key: linkKey,
      learningProfileId,
      goalId,
      commitmentId,
      intent,
    });
  }, [
    activateLearningProfile,
    clearLink,
    learningProfileId,
    loading,
    profiles,
    searchParams,
  ]);

  const openCommitment = useCallback((
    goalId: string,
    commitmentId: string,
    intent: PlanningCommitmentRequest["intent"],
  ) => {
    if (!learningProfileId) return;
    setCommitmentRequest({
      key: crypto.randomUUID(),
      learningProfileId,
      goalId,
      commitmentId,
      intent,
    });
  }, [learningProfileId]);

  const onCommitmentRequestHandled = useCallback(() => {
    setCommitmentRequest(null);
    clearLink();
  }, [clearLink]);

  return { commitmentRequest, openCommitment, onCommitmentRequestHandled };
}
