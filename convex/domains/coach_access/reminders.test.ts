import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { internal } from "../../_generated/api";
import schema from "../../schema";
import { FEATURES } from "../../../src/constants/features";

const modules = import.meta.glob("/convex/**/*.*s");
const mutableFeatures = FEATURES as { CALENDAR_GATED_ACCESS_ENABLED: boolean };
const defaultCalendarGating = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
beforeEach(() => { mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = true; });
afterEach(() => { mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = defaultCalendarGating; });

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
        desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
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
    const prepared = await t.query(
      internal.domains.coach_access.reminders_interface.prepareEmail,
      { appointmentId, offsetMinutes: 30, presentationNow },
    );
    expect(prepared).toMatchObject({
      send: true,
      kind: "steady",
      reason: "insufficient_history",
    });
  });

  it("sends one final notice, stays quiet, and resumes after meaningful activity", async () => {
    const t = convexTest(schema, modules);
    const presentationNow = Date.UTC(2026, 6, 28, 12);
    const ids = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: "test|adaptive-email",
        clerkUserId: "adaptive-email",
        email: "learner@example.com",
        role: "learner",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        trainingRhythm: "flow",
        desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "UTC",
        weeklySlots: [{ weekday: 1, startMinute: 12 * 60 }],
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
      for (let index = 1; index <= 3; index += 1) {
        const startAt = presentationNow - (11 + index * 3) * 86_400_000;
        await ctx.db.insert("coachAppointmentOccurrences", {
          scheduleId,
          learningProfileId,
          sourceLocalDate: `2026-07-${28 - index * 3}`,
          sourceStartMinute: 12 * 60,
          localDate: `2026-07-${28 - index * 3}`,
          timeZone: "UTC",
          startAt,
          endAt: startAt + 3 * 60 * 60_000,
          scheduleRevision: 1,
          source: "recurring",
          status: "missed",
          missedAt: startAt + 3 * 60 * 60_000,
          createdAt: startAt,
          updatedAt: startAt + 3 * 60 * 60_000,
        });
      }
      const appointmentId = await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId,
        learningProfileId,
        sourceLocalDate: "2026-07-28",
        sourceStartMinute: 12 * 60 + 30,
        localDate: "2026-07-28",
        timeZone: "UTC",
        startAt: presentationNow + 30 * 60_000,
        endAt: presentationNow + 210 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "scheduled",
        createdAt: presentationNow,
        updatedAt: presentationNow,
      });
      return { userId, learningProfileId, scheduleId, appointmentId };
    });
    const args = {
      appointmentId: ids.appointmentId,
      offsetMinutes: 30,
      presentationNow,
    };

    const finalNotice = await t.query(
      internal.domains.coach_access.reminders_interface.prepareEmail,
      args,
    );
    expect(finalNotice).toMatchObject({ send: true, kind: "final_notice" });

    const finalNoticeAt = presentationNow - 12 * 86_400_000;
    await t.run(async (ctx) => {
      await ctx.db.insert("coachEmailReminderDeliveries", {
        occurrenceId: ids.appointmentId,
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        offsetMinutes: 30,
        recipient: "learner@example.com",
        resendEmailId: "final-notice",
        kind: "final_notice",
        createdAt: finalNoticeAt,
      });
    });
    const quiet = await t.query(
      internal.domains.coach_access.reminders_interface.prepareEmail,
      args,
    );
    expect(quiet).toEqual({ send: false, reason: "quiet_after_final_notice" });

    const attendedAppointmentId = await t.run(async (ctx) => {
      const startAt = presentationNow - 10 * 86_400_000;
      return await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId: ids.scheduleId,
        learningProfileId: ids.learningProfileId,
        sourceLocalDate: "2026-07-28",
        sourceStartMinute: 12 * 60 + 1,
        localDate: "2026-07-28",
        timeZone: "UTC",
        startAt,
        endAt: startAt + 3 * 60 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "attended",
        arrivedAt: startAt,
        createdAt: startAt,
        updatedAt: startAt,
      });
    });
    const returning = await t.query(
      internal.domains.coach_access.reminders_interface.prepareEmail,
      args,
    );
    expect(returning).toMatchObject({
      send: true,
      kind: "returning",
      reason: "meaningful_activity_after_final_notice",
    });

    const returningAt = presentationNow - 9 * 86_400_000;
    await t.run(async (ctx) => {
      await ctx.db.insert("coachEmailReminderDeliveries", {
        occurrenceId: attendedAppointmentId,
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        offsetMinutes: 30,
        recipient: "learner@example.com",
        resendEmailId: "returning",
        kind: "returning",
        createdAt: returningAt,
      });
    });
    const recovered = await t.query(
      internal.domains.coach_access.reminders_interface.prepareEmail,
      args,
    );
    expect(recovered).toMatchObject({
      send: true,
      kind: "reduced_pressure",
      reason: "momentum_below_baseline",
    });

    await t.run(async (ctx) => {
      for (const daysAgo of [7, 5, 3]) {
        const startAt = presentationNow - daysAgo * 86_400_000;
        await ctx.db.insert("coachAppointmentOccurrences", {
          scheduleId: ids.scheduleId,
          learningProfileId: ids.learningProfileId,
          sourceLocalDate: `2026-07-${28 - daysAgo}`,
          sourceStartMinute: 12 * 60 + daysAgo,
          localDate: `2026-07-${28 - daysAgo}`,
          timeZone: "UTC",
          startAt,
          endAt: startAt + 3 * 60 * 60_000,
          scheduleRevision: 1,
          source: "recurring",
          status: "missed",
          missedAt: startAt + 3 * 60 * 60_000,
          createdAt: startAt,
          updatedAt: startAt + 3 * 60 * 60_000,
        });
      }
    });
    const newDisengagementEpisode = await t.query(
      internal.domains.coach_access.reminders_interface.prepareEmail,
      args,
    );
    expect(newDisengagementEpisode).toMatchObject({
      send: true,
      kind: "final_notice",
      reason: "sustained_disengagement",
    });
  });
});
