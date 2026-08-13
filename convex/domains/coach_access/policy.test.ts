import { describe, expect, it } from "vitest";
import { COACH_POLICY_VERSION, SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import { validateCoachPolicy } from "./policy";

describe("coach policy safety bounds", () => {
  it("allows three recurring edits and three one-day moves per rolling week", () => {
    expect(COACH_POLICY_VERSION).toBe(4);
    expect(SAFE_COACH_POLICY.recurringEditsPerRollingWeek).toBe(3);
    expect(SAFE_COACH_POLICY.reschedulesPerRollingWeek).toBe(3);
  });

  it("accepts the shipped database seed", () => {
    expect(validateCoachPolicy(SAFE_COACH_POLICY)).toStrictEqual(SAFE_COACH_POLICY);
  });

  it("does not allow a policy to turn coach access into 24/7 availability", () => {
    expect(() => validateCoachPolicy({ ...SAFE_COACH_POLICY, maxRecurringDays: 7 })).toThrow("unrestricted weekly access");
  });

  it("keeps per-session scarcity within the daily allowance", () => {
    expect(() => validateCoachPolicy({ ...SAFE_COACH_POLICY, limitedGeneralTurnsPerSession: SAFE_COACH_POLICY.limitedGeneralTurnsPerLocalDay + 1 })).toThrow("Per-session limited turns");
  });

  it("keeps the offered parts of the day continuous", () => {
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      offeredStartMinutes: [8 * 60, 11 * 60, 15 * 60, 18 * 60, 21 * 60],
    })).toThrow("continuous sequence");
  });
});
