import { describe, expect, it } from "vitest";
import {
  FRONTEND_PREVIEW_ALLOWANCE,
  coachDraftFromScheduleDraft,
  scheduleDraftFromCoachDraft,
  scheduleFromSlots,
} from "./schedule-draft";

describe("coach schedule draft", () => {
  it("round-trips multiple exact appointments per day through the durable draft", () => {
    const schedule = {
      1: { ...scheduleFromSlots(["am", "eve"]), customStarts: { eve: 17 * 60 + 30 } },
      3: scheduleFromSlots(["noon", "night"]),
    };
    const durable = coachDraftFromScheduleDraft(schedule, FRONTEND_PREVIEW_ALLOWANCE, {
      timeZone: "Europe/Rome",
      notificationsEnabled: true,
      reminderOffsetMinutes: 30,
    });

    expect(durable.weeklySlots).toEqual([
      { weekday: 1, startMinute: 8 * 60 },
      { weekday: 1, startMinute: 17 * 60 + 30 },
      { weekday: 3, startMinute: 11 * 60 },
      { weekday: 3, startMinute: 23 * 60 },
    ]);
    expect(scheduleDraftFromCoachDraft(durable, FRONTEND_PREVIEW_ALLOWANCE)).toEqual(schedule);
  });
});
