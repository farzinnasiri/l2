import { describe, expect, it } from "vitest";
import { buildPlanAwarenessPrompt } from "./plan-awareness.prompt";
import { planAwareness } from "@/domains/learning-plan/plan-awareness";
import { coordinatedPlan } from "../../../../convex/domains/learning_plan/planning.fixture";

describe("plan awareness prompt", () => {
  it("omits the block when there is no plan", () => {
    expect(buildPlanAwarenessPrompt(undefined)).toBeUndefined();
    expect(buildPlanAwarenessPrompt(null)).toBeUndefined();
  });

  it("states facts quietly and privileges the nearest commitment", () => {
    const prompt = buildPlanAwarenessPrompt(
      planAwareness(coordinatedPlan(), new Set(), "2026-09-07"),
    );

    expect(prompt?.startsWith("THE LEARNER'S CURRENT PLAN")).toBe(true);
    expect(prompt).toContain("Handle work meetings by 26 Sep 2026");
    expect(prompt).toContain("Soon: Ask one Italian speaker a follow-up question about their day, 7 Sep 2026.");
    expect(prompt).toContain("due today");
    expect(prompt).not.toContain("local date");
    expect(prompt).not.toContain("CURRENT MOMENT");
    expect(prompt).not.toContain("Nearest real-world commitment");
    expect(prompt).not.toContain("Later commitments");
    expect(prompt).not.toContain("weeklyMinutes");
    expect(prompt).not.toContain("Understand films");
  });
});
