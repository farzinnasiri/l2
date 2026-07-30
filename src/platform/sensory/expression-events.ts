import type { L2Expression } from "@/platform/sensory/model";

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

export type L2ExpressionEventOptions = {
  target?: string;
  settleExpression?: L2Expression;
};

export const L2_EXPRESSION_EVENT_NAME = "l2:expression-event";
export const L2_MAX_SEQUENCE_LENGTH = 5;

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

export function expressionSequenceFor(
  event: L2ExpressionEvent,
  settleExpression?: L2Expression,
): L2ExpressionStep[] {
  const configured = L2_EXPRESSION_SEQUENCES[event].slice(0, L2_MAX_SEQUENCE_LENGTH);
  if (!settleExpression || configured.at(-1)?.expression === settleExpression) return [...configured];
  const sequence = configured.length >= L2_MAX_SEQUENCE_LENGTH ? configured.slice(0, -1) : configured;
  return [...sequence, { expression: settleExpression, holdMs: 0 }];
}

export function triggerL2Expression(
  event: L2ExpressionEvent,
  options: L2ExpressionEventOptions = {},
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(L2_EXPRESSION_EVENT_NAME, {
    detail: { event, ...options },
  }));
}

export type L2ExpressionEventDetail = L2ExpressionEventOptions & {
  event: L2ExpressionEvent;
};
