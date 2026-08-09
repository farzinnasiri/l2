"use client";

import { createWideEvent } from "@/platform/observability/wide-events";

type ReadingLabInteraction =
  | "focus_enter"
  | "focus_exit"
  | "orientation_open"
  | "quick_action"
  | "gloss_open"
  | "term_saved"
  | "ask_l2"
  | "selection_listen"
  | "reflection_support"
  | "practice_saved_terms";

type InteractionProperty = string | number | boolean | string[];

export function captureReadingLabInteraction(
  sessionId: string,
  action: ReadingLabInteraction,
  properties: Record<string, InteractionProperty> = {},
) {
  const event = createWideEvent("reading_lab_interaction")
    .set("event.source", "client")
    .set("reading.session_id", sessionId)
    .set("reading.action", action);

  for (const [key, value] of Object.entries(properties)) event.set(key, value);
  event.success().emit();
}
