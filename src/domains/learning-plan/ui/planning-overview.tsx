"use client";

import { useEffect } from "react";
import { useQuery } from "convex/react";
import { Target } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { PlanningDraftView } from "./planning-draft-view";
import type { PlanningConversationRequest } from "./plan-with-l2";

export function PlanningOverview({
  learningProfileId,
  languageLabel,
  onOpen,
  onPlanStatusChange,
}: {
  learningProfileId: Id<"learningProfiles">;
  languageLabel: string;
  onOpen: (request: PlanningConversationRequest) => void;
  onPlanStatusChange?: (
    learningProfileId: Id<"learningProfiles">,
    hasAgreedPlan: boolean | undefined,
  ) => void;
}) {
  const snapshot = useQuery(api.domains.learning_plan.planning_interface.get, {
    learningProfileId,
    includeConversation: false,
  });
  const agreement = snapshot?.agreement;
  const agreed = agreement?.agreed;
  const hasAgreedPlan = snapshot === undefined ? undefined : Boolean(agreed);

  useEffect(() => {
    onPlanStatusChange?.(learningProfileId, hasAgreedPlan);
  }, [hasAgreedPlan, learningProfileId, onPlanStatusChange]);

  function open(
    intent: PlanningConversationRequest["intent"],
    goalId?: string,
    commitmentId?: string,
  ) {
    onOpen({
      key: crypto.randomUUID(),
      learningProfileId,
      intent,
      goalId,
      commitmentId,
    });
  }

  if (agreed) {
    return (
      <PlanningDraftView
        plan={agreed}
        mode="home"
        onReport={(goalId, commitmentId) =>
          open("check_in", goalId, commitmentId)
        }
        onNeedHelp={(goalId, commitmentId) =>
          open("help", goalId, commitmentId)
        }
        onTalk={() => open("conversation")}
        attempts={snapshot?.attempts ?? []}
      />
    );
  }

  return (
    <section className="border-t border-border/60 px-4 py-4 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Target className="size-4 text-primary" />
          {`What should ${languageLabel} make possible?`}
        </h2>
        <Button
          size="sm"
          disabled={!snapshot}
          onClick={() => open("conversation")}
        >
          {agreement ? "Continue planning" : "Plan with L2"}
        </Button>
      </div>
    </section>
  );
}
