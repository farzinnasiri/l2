import { describe, expect, it } from "vitest";
import {
  speakingCycleBounds,
  speakingDayBounds,
  speakingEffectiveDayBounds,
  speakingReservationSeconds,
} from "./speaking_budget";

const DAY_MS = 24 * 60 * 60 * 1_000;

describe("speaking allowance periods", () => {
  it("uses fixed 30-day cycles anchored to the original L2 user creation", () => {
    const anchor = Date.parse("2026-01-15T12:34:56Z");
    expect(speakingCycleBounds(anchor, anchor + 30 * DAY_MS - 1)).toEqual({
      startAt: anchor,
      endAt: anchor + 30 * DAY_MS,
    });
    expect(speakingCycleBounds(anchor, anchor + 30 * DAY_MS)).toEqual({
      startAt: anchor + 30 * DAY_MS,
      endAt: anchor + 60 * DAY_MS,
    });
  });

  it("uses local calendar days across daylight-saving changes", () => {
    const spring = speakingDayBounds(Date.parse("2026-03-29T10:00:00Z"), "Europe/Rome");
    const autumn = speakingDayBounds(Date.parse("2026-10-25T10:00:00Z"), "Europe/Rome");
    expect(spring.endAt - spring.startAt).toBe(23 * 60 * 60 * 1_000);
    expect(autumn.endAt - autumn.startAt).toBe(25 * 60 * 60 * 1_000);
  });

  it("does not reset the daily allowance early when a new cycle adopts another timezone", () => {
    const now = Date.parse("2026-09-14T12:00:00Z");
    const previousDay = speakingDayBounds(now, "Europe/Rome");
    const newTimeZoneDay = speakingDayBounds(now, "America/New_York");

    expect(speakingEffectiveDayBounds(now, "America/New_York", previousDay)).toEqual({
      ...newTimeZoneDay,
      startAt: previousDay.startAt,
      endAt: Math.max(previousDay.endAt, newTimeZoneDay.endAt),
    });
  });

  it("starts a normal local day after the overlapping timezone window has ended", () => {
    const previousDay = speakingDayBounds(
      Date.parse("2026-09-14T12:00:00Z"),
      "Europe/Rome",
    );
    const later = Date.parse("2026-09-15T12:00:00Z");

    expect(speakingEffectiveDayBounds(later, "America/New_York", previousDay))
      .toEqual(speakingDayBounds(later, "America/New_York"));
  });

  it("caps a reservation at every live boundary and leaves unusable final seconds unspent", () => {
    const now = Date.parse("2026-09-13T18:00:00Z");
    const base = {
      dailyRemainingSeconds: 300,
      cycleRemainingSeconds: 6_000,
      appointmentEndsAt: now + 10 * 60_000,
      dayEndsAt: now + 6 * 60 * 60_000,
      cycleEndsAt: now + 10 * DAY_MS,
      requestedSeconds: 6_000,
      allowDailyOverage: false,
      now,
    };
    expect(speakingReservationSeconds(base)).toBe(300);
    expect(speakingReservationSeconds({ ...base, dailyRemainingSeconds: 179 })).toBe(179);
    expect(speakingReservationSeconds({ ...base, appointmentEndsAt: now + 59_999 })).toBe(59);
    expect(speakingReservationSeconds({ ...base, cycleEndsAt: now - 1 })).toBe(0);
  });

  it("uses the cycle balance after an explicit daily overage choice", () => {
    const now = Date.parse("2026-09-13T18:00:00Z");
    expect(speakingReservationSeconds({
      dailyRemainingSeconds: 0,
      cycleRemainingSeconds: 4_200,
      appointmentEndsAt: now + 3 * 60 * 60_000,
      dayEndsAt: now + 6 * 60 * 60_000,
      cycleEndsAt: now + 10 * DAY_MS,
      requestedSeconds: 6_000,
      allowDailyOverage: true,
      now,
    })).toBe(4_200);
  });
});
