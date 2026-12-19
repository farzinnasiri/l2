import type { L2Expression } from "@shared/sensory/model";

export type L2ExpressionEvent =
  | "home_arrival"
  | "chat_response"
  | "activity_started"
  | "activity_completed"
  | "day_completed"
  | "activity_blocked";

export type L2ExpressionStep = {
  expression: L2Expression;
  holdMs: number;
};

export const L2_EXPRESSION_SEQUENCES: Record<L2ExpressionEvent, readonly L2ExpressionStep[]> = {
  home_arrival: [
    { expression: "happy", holdMs: 900 },
    { expression: "winking", holdMs: 850 },
  ],
  chat_response: [
    { expression: "wideEyed", holdMs: 320 },
  ],
  activity_started: [
    { expression: "wideEyed", holdMs: 550 },
    { expression: "thinking", holdMs: 900 },
  ],
  activity_completed: [
    { expression: "surprised", holdMs: 450 },
    { expression: "excited", holdMs: 1_300 },
    { expression: "happy", holdMs: 0 },
  ],
  day_completed: [
    { expression: "surprised", holdMs: 320 },
    { expression: "excited", holdMs: 1_050 },
    { expression: "winking", holdMs: 650 },
    { expression: "happy", holdMs: 0 },
  ],
  activity_blocked: [
    { expression: "confused", holdMs: 750 },
    { expression: "thinking", holdMs: 0 },
  ],
};

