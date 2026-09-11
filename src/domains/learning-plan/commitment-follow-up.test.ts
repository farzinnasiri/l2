import { describe, expect, it } from "vitest";
import { coordinatedPlan } from "../../../convex/domains/learning_plan/planning.fixture";
import {
  dueCommitment,
  nextUnaddressedCommitment,
} from "./commitment-follow-up";

describe("Real-world Commitment follow-up", () => {
  it("surfaces only the earliest unreported commitment when it becomes due", () => {
    const plan = coordinatedPlan();

    expect(dueCommitment(plan, [], "2026-09-06")).toBeNull();
    expect(dueCommitment(plan, [], "2026-09-07")).toMatchObject({
      id: "ask-one-question",
      timing: "due",
    });
    expect(dueCommitment(plan, [], "2026-09-08")).toMatchObject({
      id: "ask-one-question",
      timing: "overdue",
    });

    const attempts = [{ commitmentId: "ask-one-question" }];
    expect(nextUnaddressedCommitment(plan, attempts)?.id).toBe(
      "answer-live-question",
    );
    expect(dueCommitment(plan, attempts, "2026-09-08")).toBeNull();
  });
});
