"use client";

import { createWideEvent } from "@/platform/observability/wide-events";

export type EverydayJourneyInteraction =
  | "discovery_shown"
  | "activation_opened"
  | "activation_started"
  | "activation_dismissed"
  | "activation_failed"
  | "unlock_prompted"
  | "unlock_opened"
  | "unlock_dismissed"
  | "unlock_failed"
  | "first_practice_started"
  | "first_practice_deferred"
  | "library_filter_selected";

type InteractionProperty = string | number | boolean | string[];

export function captureEverydayJourneyInteraction(
  learningProfileId: string,
  action: EverydayJourneyInteraction,
  properties: Record<string, InteractionProperty> = {},
) {
  const event = createWideEvent("everyday_1000_interaction")
    .set("event.source", "client")
    .set("learning_profile.id", learningProfileId)
    .set("everyday.action", action);

  for (const [key, value] of Object.entries(properties)) event.set(key, value);
  event.success().emit();
}

export function captureEverydayJourneyFailure(
  learningProfileId: string,
  action: Extract<EverydayJourneyInteraction, "activation_failed" | "unlock_failed">,
  error: unknown,
  properties: Record<string, InteractionProperty> = {},
) {
  const event = createWideEvent("everyday_1000_interaction")
    .set("event.source", "client")
    .set("learning_profile.id", learningProfileId)
    .set("everyday.action", action);

  for (const [key, value] of Object.entries(properties)) event.set(key, value);
  event
    .failure(
      error instanceof Error ? error : "Everyday 1000 interaction failed",
      action.replaceAll("_", "-"),
    )
    .emit();
}
