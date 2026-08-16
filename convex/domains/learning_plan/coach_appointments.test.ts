import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import type { Doc } from "../../_generated/dataModel";
import schema from "../../schema";
import {
  reconcileMissedCoachAppointment,
  setLearningPlanAppointmentAvailability,
} from "./coach_appointments";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";

const modules = import.meta.glob("/convex/**/*.*s");

describe("Learning Plan coach appointments", () => {
  it("keeps coach-window work open until the final linked appointment is missed", async () => {
    const t = convexTest(schema, modules);
    const seeded = await t.run(async (ctx) => {
      const now = Date.UTC(2026, 7, 16, 12);
      const userId = await ctx.db.insert("users", {
        role: "learner",
        tokenIdentifier: "test|learning-plan-appointments",
        clerkUserId: "learning-plan-appointments",
        createdAt: now,
        updatedAt: now,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        proficiency: 2,
        createdAt: now,
        updatedAt: now,
      });
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "UTC",
        weeklySlots: [{ weekday: 7, startMinute: 12 * 60 }],
        status: "active",
        policyVersion: 1,
        revision: 1,
        notificationsEnabled: false,
        reminderOffsetMinutes: 30,
        recentPatternEdits: [],
        recentReschedules: [],
        createdAt: now,
        updatedAt: now,
      });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: "2026-08-16",
        timeZone: "UTC",
        status: "active",
        policyVersion: LEARNING_PLAN_POLICY_VERSION,
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      const activityId = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "coach-window-test",
        family: "production",
        title: "Coach practice",
        detail: "Practice with L2",
        reasonCode: "test",
        status: "pending",
        launch: {
          kind: "roleplay",
          situation: "A café",
          difficulty: "adaptive",
          pressure: "gentle",
          castMode: "one",
        },
        availability: "coach_window",
        slotKey: "capability:production:0",
        slotKind: "capability",
        selectionScore: 1,
        createdAt: now,
        updatedAt: now,
      });
      const appointments: Doc<"coachAppointmentOccurrences">[] = [];
      for (const [index, startAt] of [now - 2 * 60 * 60_000, now + 60 * 60_000].entries()) {
        const appointmentId = await ctx.db.insert("coachAppointmentOccurrences", {
          scheduleId,
          learningProfileId,
          sourceLocalDate: "2026-08-16",
          sourceStartMinute: (10 + index * 3) * 60,
          localDate: "2026-08-16",
          timeZone: "UTC",
          startAt,
          endAt: startAt + 2 * 60 * 60_000,
          scheduleRevision: 1,
          source: "recurring",
          status: index === 0 ? "missed" : "scheduled",
          missedAt: index === 0 ? now : undefined,
          createdAt: now,
          updatedAt: now,
        });
        await ctx.db.insert("learningPlanAppointments", {
          planId,
          learningProfileId,
          appointmentOccurrenceId: appointmentId,
          localDate: "2026-08-16",
          createdAt: now,
          updatedAt: now,
        });
        const appointment = await ctx.db.get(appointmentId);
        if (appointment) appointments.push(appointment);
      }
      return { activityId, appointments, now };
    });

    await t.run(async (ctx) => {
      expect(await reconcileMissedCoachAppointment(
        ctx,
        seeded.appointments[0]!,
        seeded.now,
      )).toBe(false);
    });
    expect((await t.run(async (ctx) => ctx.db.get(seeded.activityId)))?.status)
      .toBe("pending");

    await t.run(async (ctx) => {
      const finalAppointment = seeded.appointments[1]!;
      await ctx.db.patch(finalAppointment._id, {
        status: "missed",
        missedAt: seeded.now,
        updatedAt: seeded.now,
      });
      expect(await reconcileMissedCoachAppointment(
        ctx,
        finalAppointment,
        seeded.now,
      )).toBe(true);
    });
    expect((await t.run(async (ctx) => ctx.db.get(seeded.activityId)))?.status)
      .toBe("blocked");

    await t.run(async (ctx) => {
      expect(await setLearningPlanAppointmentAvailability(
        ctx,
        seeded.appointments[0]!._id,
        true,
        seeded.now,
      )).toBe(true);
    });
    expect((await t.run(async (ctx) => ctx.db.get(seeded.activityId)))?.status)
      .toBe("pending");
  });
});
