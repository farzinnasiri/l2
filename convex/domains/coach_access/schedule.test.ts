import { describe, expect, it } from "vitest";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import type { CoachScheduleDraft } from "../../../src/domains/coach-access/model";
import { validateScheduleDraft } from "./schedule";

function draft(weeklySlots: CoachScheduleDraft["weeklySlots"]): CoachScheduleDraft {
  return {
    timeZone: "Europe/Rome",
    weeklySlots,
    notificationsEnabled: true,
    reminderOffsetMinutes: 30,
  };
}

describe("coach recurring schedule validation", () => {
  it("accepts multiple non-overlapping blocks on the same selected day", () => {
    const value = validateScheduleDraft(draft([
      { weekday: 3, startMinute: 11 * 60 },
      { weekday: 1, startMinute: 17 * 60 },
      { weekday: 1, startMinute: 8 * 60 },
    ]), SAFE_COACH_POLICY);

    expect(value.weeklySlots).toEqual([
      { weekday: 1, startMinute: 8 * 60 },
      { weekday: 1, startMinute: 17 * 60 },
      { weekday: 3, startMinute: 11 * 60 },
    ]);
  });

  it("enforces the cached tier allowance per day", () => {
    expect(() => validateScheduleDraft(draft([
      { weekday: 1, startMinute: 8 * 60 },
      { weekday: 1, startMinute: 11 * 60 },
      { weekday: 1, startMinute: 14 * 60 },
      { weekday: 3, startMinute: 17 * 60 },
    ]), SAFE_COACH_POLICY)).toThrow("Choose up to 2 times per day");
  });

  it("unlocks all days and all offered blocks only for an unrestricted grant", () => {
    const weeklySlots = Array.from({ length: 7 }, (_, index) => index + 1).flatMap((weekday) => (
      SAFE_COACH_POLICY.offeredStartMinutes!.map((startMinute) => ({ weekday, startMinute }))
    ));

    expect(() => validateScheduleDraft(
      draft(weeklySlots),
      SAFE_COACH_POLICY,
      true,
    )).not.toThrow();
    expect(() => validateScheduleDraft(
      draft(weeklySlots),
      SAFE_COACH_POLICY,
      false,
    )).toThrow();
  });

  it("rejects overlapping custom blocks and unsupported reminder offsets", () => {
    expect(() => validateScheduleDraft(draft([
      { weekday: 1, startMinute: 8 * 60 },
      { weekday: 1, startMinute: 10 * 60 },
      { weekday: 3, startMinute: 17 * 60 },
    ]), SAFE_COACH_POLICY)).toThrow("cannot overlap");

    expect(() => validateScheduleDraft({
      ...draft([
        { weekday: 1, startMinute: 8 * 60 },
        { weekday: 3, startMinute: 17 * 60 },
      ]),
      reminderOffsetMinutes: 45,
    }, SAFE_COACH_POLICY)).toThrow("available reminder time");
  });

  it("keeps late-night blocks on their starting day and rejects overlap into the next week", () => {
    const weeklySlots = [
      { weekday: 1, startMinute: 2 * 60 },
      { weekday: 7, startMinute: 23 * 60 },
    ];
    expect(validateScheduleDraft(draft(weeklySlots), SAFE_COACH_POLICY).weeklySlots).toEqual(weeklySlots);
    expect(() => validateScheduleDraft(draft([
      { weekday: 1, startMinute: 60 },
      { weekday: 7, startMinute: 23 * 60 },
    ]), SAFE_COACH_POLICY)).toThrow("cannot overlap");
    expect(() => validateScheduleDraft(draft([
      { weekday: 1, startMinute: 23 * 60 },
      { weekday: 2, startMinute: 60 },
    ]), SAFE_COACH_POLICY)).toThrow("cannot overlap");
    expect(() => validateScheduleDraft(draft([
      { weekday: 1, startMinute: 24 * 60 },
      { weekday: 3, startMinute: 23 * 60 },
    ]), SAFE_COACH_POLICY)).toThrow("start within the selected day");
  });
});
