"use client";

import { useCallback } from "react";
import { useAction } from "convex/react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { api } from "../../../../convex/_generated/api";
import type {
  ProductionAssistanceRequest,
  ProductionAssistanceResult,
  ProductionAssistanceSurface,
} from "@/domains/coaching/production-assistance";

type ProductionAssistanceClientRequest = Omit<
  ProductionAssistanceRequest,
  "surface" | "conversationContext" | "learningTarget"
>;

export function useProductionAssistance({
  learningProfileId,
  surface,
  conversationContext,
  learningTarget,
}: {
  learningProfileId: Id<"learningProfiles">;
  surface: ProductionAssistanceSurface;
  conversationContext?: string;
  learningTarget?: string;
}) {
  const requestAction = useAction(
    api.domains.coaching.production_assistance_actions_interface.request,
  );

  return useCallback(async (
    request: ProductionAssistanceClientRequest,
  ): Promise<ProductionAssistanceResult> => {
    return await requestAction({
      learningProfileId,
      surface,
      conversationContext,
      learningTarget,
      ...request,
    });
  }, [conversationContext, learningProfileId, learningTarget, requestAction, surface]);
}
