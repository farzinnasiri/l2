import { describe, expect, it } from "vitest";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import { validateCoachPolicy } from "./policy";

describe("coach policy safety bounds", () => {
  it("accepts the shipped policy", () => {
    expect(validateCoachPolicy(SAFE_COACH_POLICY)).toStrictEqual(SAFE_COACH_POLICY);
  });

  it("rejects policies that remove scarcity or continuity bounds", () => {
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      maxRecurringDays: 7,
    })).toThrow("unrestricted weekly access");
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      limitedGeneralTurnsPerSession: SAFE_COACH_POLICY.limitedGeneralTurnsPerLocalDay + 1,
    })).toThrow("Per-session limited turns");
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      offeredStartMinutes: [8 * 60, 11 * 60, 15 * 60, 18 * 60, 21 * 60, 23 * 60],
    })).toThrow("continuous sequence");
  });
});
