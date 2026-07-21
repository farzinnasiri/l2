import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { internal } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

describe("coach appointment reminders", () => {
  it("selects only notification-enabled appointments at their configured lead time", async () => {
    const t = convexTest(schema, modules);
    const presentationNow = Date.UTC(2026, 6, 20, 16, 30);
    const appointmentId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: "test|email-reminder",
        clerkUserId: "email-reminder",
        email: "learner@example.com",
        role: "learner",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "Europe/Rome",
        weeklySlots: [{ weekday: 1, startMinute: 19 * 60 }],
        status: "active",
        policyVersion: 3,
        revision: 1,
        notificationsEnabled: true,
        reminderOffsetMinutes: 30,
        recentPatternEdits: [],
        recentReschedules: [],
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      return await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId,
        learningProfileId,
        sourceLocalDate: "2026-07-20",
        sourceStartMinute: 19 * 60,
        localDate: "2026-07-20",
        timeZone: "Europe/Rome",
        startAt: presentationNow + 30 * 60_000,
        endAt: presentationNow + 210 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "scheduled",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
    });

    const page = await t.query(internal.domains.coach_access.reminders_interface.due, { presentationNow });

    expect(page.items).toEqual([expect.objectContaining({
      appointmentId,
      offsetMinutes: 30,
      startAt: presentationNow + 30 * 60_000,
    })]);
  });
});
