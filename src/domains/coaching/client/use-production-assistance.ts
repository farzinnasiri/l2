"use client";

import { createContext, useCallback, useContext } from "react";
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

/** Scoped adapters let mock surfaces reuse the production composer without live AI calls. */
export type ProductionAssistanceServices = {
  request: (request: ProductionAssistanceClientRequest) => Promise<ProductionAssistanceResult>;
  transcribe: (audio: { base64Audio: string; mimeType: string }) => Promise<string>;
};
export const ProductionAssistanceServicesContext = createContext<ProductionAssistanceServices | null>(null);

export function useProductionTranscription() {
  const services = useContext(ProductionAssistanceServicesContext);
  const action = useAction(api.platform.ai.interface.transcribe);
  return services?.transcribe ?? action;
}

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
  const services = useContext(ProductionAssistanceServicesContext);
  const requestAction = useAction(
    api.domains.coaching.production_assistance_actions_interface.request,
  );

  return useCallback(async (
    request: ProductionAssistanceClientRequest,
  ): Promise<ProductionAssistanceResult> => {
    if (services) return services.request(request);
    return await requestAction({
      learningProfileId,
      surface,
      conversationContext,
      learningTarget,
      ...request,
    });
  }, [conversationContext, learningProfileId, learningTarget, requestAction, services, surface]);
}
