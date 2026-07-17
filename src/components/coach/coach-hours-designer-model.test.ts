import { describe, expect, it } from "vitest";
import {
  compactRange,
  createDefaultSchedule,
  deriveCoachHoursPresentation,
  FRONTEND_PREVIEW_ALLOWANCE,
  coachDraftFromScheduleDraft,
  scheduleFromSlots,
  scheduleSummary,
  scheduleDraftFromCoachDraft,
} from "./coach-hours-designer-model";

describe("coach-hours designer presentation", () => {
  it("formats compact touch labels without repeating AM and PM", () => {
    expect(compactRange(19 * 60, 120)).toBe("7–9");
    expect(compactRange(8 * 60 + 30, 90)).toBe("8:30–10");
  });

  it("describes the default three-day evening schedule", () => {
    const schedule = createDefaultSchedule(3);

    expect(deriveCoachHoursPresentation(3, schedule, FRONTEND_PREVIEW_ALLOWANCE)).toEqual({
      dayPhrase: "3 days a week",
      durationPhrase: "3 hours each time",
      timePhrase: "usually in the evening",
      coachLine: "Three days. I’ll keep it steady with you.",
      selectedDayCount: 3,
      complete: true,
    });
  });

  it("uses a neutral time phrase for mixed day parts", () => {
    const schedule = {
      1: scheduleFromSlots(["am"]),
      3: scheduleFromSlots(["eve"]),
      5: scheduleFromSlots(["late"]),
    };

    expect(deriveCoachHoursPresentation(3, schedule, FRONTEND_PREVIEW_ALLOWANCE).timePhrase)
      .toBe("at the times you choose");
  });

  it("keeps exact overrides attached to their broad selected slot", () => {
    const schedule = {
      ...scheduleFromSlots(["eve", "late"]),
      customStarts: { eve: 16 * 60 + 30 },
    };

    expect(scheduleSummary(schedule, FRONTEND_PREVIEW_ALLOWANCE)).toEqual([
      "Evening · 4:30 PM–7:30 PM",
      "Late · 8:00 PM–11:00 PM",
    ]);
  });

  it("round-trips multiple exact times per day through the durable draft", () => {
    const schedule = {
      1: { ...scheduleFromSlots(["am", "eve"]), customStarts: { eve: 17 * 60 + 30 } },
      3: scheduleFromSlots(["noon"]),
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
    ]);
    expect(scheduleDraftFromCoachDraft(durable, FRONTEND_PREVIEW_ALLOWANCE)).toEqual(schedule);
  });
});
