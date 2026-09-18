import { describe, expect, it } from "vitest";
import { coordinatedPlan } from "../../../convex/domains/learning_plan/planning.fixture";
import { planAwareness } from "./plan-awareness";

describe("plan awareness projection", () => {
  it("keeps only active goals and the next unreported commitment", () => {
    const awareness = planAwareness(coordinatedPlan(), new Set(), "2026-09-07");

    expect(awareness?.goals.map((goal) => goal.title)).toEqual([
      "Handle work meetings",
      "Make Italian friends",
    ]);
    expect(awareness?.nearest).toMatchObject({
      title: "Ask one Italian speaker a follow-up question about their day",
      timing: "due",
    });
    expect(awareness?.later).toEqual([
      {
        title: "Ask a colleague for one unprepared presentation question",
        targetDate: "2026-09-20",
      },
    ]);
  });

  it("omits a plan with no active goals", () => {
    const plan = coordinatedPlan();
    plan.goals = plan.goals.map((goal) => ({ ...goal, priority: "waiting" as const }));
    expect(planAwareness(plan, new Set(), "2026-09-07")).toBeNull();
  });
});
