"use client";

import { createWideEvent } from "@shared/observability/wide-events";
import type {
  ProductionAssistanceIntent,
  ProductionAssistanceSurface,
} from "@backend/domains/coaching/production_assistance";

type ProductionAssistanceEventValue = string | number | boolean | string[];

export type ProductionAssistanceClientAction =
  | "auto_check"
  | "cache_hit"
  | "close"
  | "failure"
  | "open"
  | "request"
  | "request_deduplicated"
  | "response"
  | "select"
  | "select_replacement"
  | "slot_hints_reveal"
  | "template_resolved"
  | "template_started"
  | "voice_complete"
  | "voice_failure"
  | "voice_start"
  | "voice_stop";

export function captureProductionAssistanceEvent({
  action,
  intent,
  surface,
  draftCharacterCount,
  properties = {},
}: {
  action: ProductionAssistanceClientAction;
  intent: ProductionAssistanceIntent;
  surface: ProductionAssistanceSurface;
  draftCharacterCount: number;
  properties?: Record<string, ProductionAssistanceEventValue>;
}) {
  const event = createWideEvent("production_assistance")
    .set("event.source", "client")
    .set("assistance.action", action)
    .set("assistance.intent", intent)
    .set("assistance.category", intent === "check" ? "evaluation" : "generation")
    .set("assistance.surface", surface)
    .set("draft.character_count", draftCharacterCount);

  for (const [key, value] of Object.entries(properties)) event.set(key, value);
  event.success().emit();
}
