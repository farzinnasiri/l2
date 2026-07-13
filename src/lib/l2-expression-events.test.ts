import { describe, expect, it } from "vitest";
import {
  expressionSequenceFor,
  L2_EXPRESSION_SEQUENCES,
  L2_MAX_SEQUENCE_LENGTH,
} from "./l2-expression-events";

describe("L2 expression events", () => {
  it("appends the contextual settling expression", () => {
    expect(expressionSequenceFor("home_arrival", "neutral").map((step) => step.expression))
      .toEqual(["happy", "winking", "neutral"]);
  });

  it("does not duplicate an existing final expression", () => {
    const sequence = expressionSequenceFor("mission_completed", "happy");
    expect(sequence.filter((step) => step.expression === "happy")).toHaveLength(1);
  });

  it("keeps every configured sequence within the supported limit", () => {
    for (const event of Object.keys(L2_EXPRESSION_SEQUENCES) as Array<keyof typeof L2_EXPRESSION_SEQUENCES>) {
      expect(expressionSequenceFor(event, "neutral").length).toBeLessThanOrEqual(L2_MAX_SEQUENCE_LENGTH);
    }
  });
});
