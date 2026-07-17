import { describe, expect, it } from "vitest";
import { coachAvailabilitySpeech } from "./availability-presentation";
import type { CoachAvailabilityView } from "@/types/coach-availability";

function availability(overrides: Partial<CoachAvailabilityView> = {}): CoachAvailabilityView {
  return {
    state: "limited",
    accessMode: "limited",
    scheduleRequired: false,
    timeZone: "UTC",
    presentationNow: Date.parse("2026-07-16T12:00:00Z"),
    nextTransitionAt: Date.parse("2026-07-16T19:00:00Z"),
    activeOccurrence: null,
    nextOccurrence: null,
    nextAvailabilityWindow: {
      startAt: Date.parse("2026-07-16T19:00:00Z"),
      endAt: Date.parse("2026-07-16T22:00:00Z"),
    },
    limitedChat: {
      limit: 30,
      used: 0,
      reserved: 0,
      remaining: 30,
      sessionLimit: 1,
      sessionsUsed: 0,
      sessionsRemaining: 1,
      resetsAt: Date.parse("2026-07-17T00:00:00Z"),
    },
    freeConversation: { startedAt: null, endsAt: null },
    capabilities: {} as CoachAvailabilityView["capabilities"],
    policy: {} as CoachAvailabilityView["policy"],
    ...overrides,
  };
}

describe("coach availability speech", () => {
  it("names a same-day availability window in first person", () => {
    expect(coachAvailabilitySpeech(availability()))
      .toBe("I’m resting. I’ll be fully here today, 7:00 PM–10:00 PM.");
  });

  it("distinguishes tomorrow from a later weekday", () => {
    expect(coachAvailabilitySpeech(availability({
      nextAvailabilityWindow: {
        startAt: Date.parse("2026-07-17T19:00:00Z"),
        endAt: Date.parse("2026-07-17T22:00:00Z"),
      },
    }))).toContain("tomorrow");
    expect(coachAvailabilitySpeech(availability({
      nextAvailabilityWindow: {
        startAt: Date.parse("2026-07-20T19:00:00Z"),
        endAt: Date.parse("2026-07-20T22:00:00Z"),
      },
    }))).toContain("Monday");
  });

  it("uses the setup invitation when no schedule exists", () => {
    expect(coachAvailabilitySpeech(availability({ scheduleRequired: true })))
      .toBe("Choose our times, and I’ll keep them open for you.");
  });
});
