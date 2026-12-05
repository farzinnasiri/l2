import { describe, expect, it } from "vitest";
import { SAFE_COACH_POLICY } from "./coach_policy";
import { validateCoachPolicy } from "./policy";

describe("coach policy safety bounds", () => {
  it("accepts the shipped policy", () => {
    expect(validateCoachPolicy(SAFE_COACH_POLICY)).toStrictEqual(SAFE_COACH_POLICY);
  });

  it("rejects policies that remove scarcity bounds", () => {
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      limitedGeneralTurnsPerSession: SAFE_COACH_POLICY.limitedGeneralTurnsPerLocalDay + 1,
    })).toThrow("Per-session limited turns");
    expect(() => validateCoachPolicy({ ...SAFE_COACH_POLICY, limitedSessionsPerLocalDay: 11 })).toThrow("Limited session allowance");
    expect(() => validateCoachPolicy({ ...SAFE_COACH_POLICY, coachActivityCounts: { pulse: 1.5, flow: 1, immersion: 2 } }))
      .toThrow("non-negative integers");
  });
});
