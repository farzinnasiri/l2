import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import { FEATURES } from "../../../src/constants/features";

const modules = import.meta.glob("/convex/**/*.*s");

installDeterministicTestClock();
const mutableFeatures = FEATURES as { CALENDAR_GATED_ACCESS_ENABLED: boolean };
const defaultCalendarGating = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
beforeEach(() => { mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = true; });
afterEach(() => { mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = defaultCalendarGating; });

async function account() {
  const t = convexTest(schema, modules);
  const identity = { subject: "coach-schedule", tokenIdentifier: "test|coach-schedule" };
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 2,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
      createdAt: now,
      updatedAt: now,
    });
    const definitionId = await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: "base",
      version: 1,
      status: "active",
      settings: SAFE_COACH_POLICY,
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachPolicyHeads", {
      policyKey: "base",
      activeDefinitionId: definitionId,
      version: 1,
      updatedAt: now,
    });
    const planDefinitionId = await ctx.db.insert("accessPlanDefinitions", {
      planKey: "base",
      version: 1,
      status: "active",
      coachPolicyKey: "base",
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("accessPlanHeads", {
      planKey: "base",
      activeDefinitionId: planDefinitionId,
      version: 1,
      updatedAt: now,
    });
    await ctx.db.insert("userPlanAssignments", {
      userId,
      planKey: "base",
      source: "default",
      assignedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachEntitlements", {
      userId,
      planKey: "base",
      planDefinitionId,
      planVersion: 1,
      policyKey: "base",
      source: "default",
      sourceDefinitionId: definitionId,
      sourceVersion: 1,
      effectivePolicy: SAFE_COACH_POLICY,
      accessMode: "standard",
      cacheUpdatedAt: now,
      updatedAt: now,
    });
    return { userId, learningProfileId };
  });
  return { t: t.withIdentity(identity), ...ids };
}

describe("coach schedule persistence", () => {
  it("opens a newly saved late-night appointment after midnight and closes it at its end", async () => {
    vi.setSystemTime(Date.parse("2026-07-13T22:30:00Z"));
    const { t, learningProfileId } = await account();
    await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
      learningProfileId,
      draft: {
        timeZone: "Europe/Rome",
        weeklySlots: [
          { weekday: 1, startMinute: 23 * 60 },
          { weekday: 3, startMinute: 23 * 60 },
        ],
        notificationsEnabled: true,
        reminderOffsetMinutes: 30,
      },
    });
    const status = await t.query(api.domains.coach_access.availability_interface.getStatus, {
      learningProfileId,
      presentationNow: Date.now(),
    });
    expect(status).toMatchObject({
      state: "available",
      activeAppointment: {
        localDate: "2026-07-13",
        startAt: Date.parse("2026-07-13T21:00:00Z"),
        endAt: Date.parse("2026-07-14T00:00:00Z"),
      },
      capabilities: { reading_lab_start: { allowed: true } },
    });
    const ended = await t.query(api.domains.coach_access.availability_interface.getStatus, {
      learningProfileId,
      presentationNow: Date.parse("2026-07-14T00:00:00Z"),
    });
    expect(ended).toMatchObject({
      state: "limited",
      activeAppointment: null,
      capabilities: { reading_lab_start: { allowed: false } },
    });
  });

  it("presents adjacent appointments as one continuous availability window", async () => {
    const { t, userId, learningProfileId } = await account();
    const now = Date.parse("2026-07-16T12:00:00Z");
    await t.run(async (ctx) => {
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "UTC",
        weeklySlots: [{ weekday: 4, startMinute: 19 * 60 }],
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
      for (const [index, startAt] of [
        Date.parse("2026-07-16T19:00:00Z"),
        Date.parse("2026-07-16T22:00:00Z"),
        Date.parse("2026-07-17T08:00:00Z"),
      ].entries()) {
        await ctx.db.insert("coachAppointmentOccurrences", {
          scheduleId,
          learningProfileId,
          sourceLocalDate: index < 2 ? "2026-07-16" : "2026-07-17",
          sourceStartMinute: index < 2 ? (19 + index * 3) * 60 : 8 * 60,
          localDate: index < 2 ? "2026-07-16" : "2026-07-17",
          timeZone: "UTC",
          startAt,
          endAt: startAt + 3 * 60 * 60_000,
          scheduleRevision: 1,
          source: "recurring",
          status: "scheduled",
          createdAt: now,
          updatedAt: now,
        });
      }
      await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    });

    const status = await t.query(api.domains.coach_access.availability_interface.getStatus, {
      learningProfileId,
      presentationNow: now,
    });
    expect(status.nextAvailabilityWindow).toEqual({
      startAt: Date.parse("2026-07-16T19:00:00Z"),
      endAt: Date.parse("2026-07-17T01:00:00Z"),
    });
  });

  it("persists multiple blocks per day and avoids writes for an identical retry", async () => {
    const { t, learningProfileId } = await account();
    const draft = {
      timeZone: "Europe/Rome",
      weeklySlots: [
        { weekday: 1, startMinute: 8 * 60 },
        { weekday: 1, startMinute: 17 * 60 },
        { weekday: 3, startMinute: 11 * 60 },
      ],
      notificationsEnabled: true,
      reminderOffsetMinutes: 30,
    };

    const scheduleId = await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
      learningProfileId,
      draft,
    });
    await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
      learningProfileId,
      expectedRevision: 1,
      draft,
    });

    const state = await t.run(async (ctx) => ({
      schedule: await ctx.db.get(scheduleId),
      appointments: await ctx.db.query("coachAppointmentOccurrences").collect(),
    }));
    expect(state.schedule).toMatchObject({
      revision: 1,
      weeklySlots: draft.weeklySlots,
      reminderOffsetMinutes: 30,
      recentPatternEdits: [],
    });
    expect(state.appointments.length).toBeGreaterThan(0);
    const appointmentsPerDate = new Map<string, number>();
    for (const appointment of state.appointments) {
      appointmentsPerDate.set(
        appointment.sourceLocalDate,
        (appointmentsPerDate.get(appointment.sourceLocalDate) ?? 0) + 1,
      );
    }
    expect([...appointmentsPerDate.values()]).toContain(2);
  });

  it("does not spend a pattern edit when only reminder preferences change", async () => {
    const { t, learningProfileId } = await account();
    const draft = {
      timeZone: "Europe/Rome",
      weeklySlots: [
        { weekday: 1, startMinute: 8 * 60 },
        { weekday: 3, startMinute: 17 * 60 },
      ],
      notificationsEnabled: true,
      reminderOffsetMinutes: 30,
    };
    const scheduleId = await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
      learningProfileId,
      draft,
    });

    await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
      learningProfileId,
      expectedRevision: 1,
      draft: { ...draft, reminderOffsetMinutes: 15 },
    });

    const schedule = await t.run(async (ctx) => ctx.db.get(scheduleId));
    expect(schedule).toMatchObject({
      revision: 2,
      reminderOffsetMinutes: 15,
      recentPatternEdits: [],
    });
  });

  it("keeps one active appointment per recurring source after extensive edits", async () => {
    const { t, userId, learningProfileId } = await account();
    await t.run(async (ctx) => {
      const now = Date.now();
      await ctx.db.insert("accessGrants", {
        userId,
        scope: "coach",
        mode: "unrestricted",
        reason: "Test extensive schedule edits",
        createdAt: now,
        updatedAt: now,
      });
      const entitlement = await ctx.db.query("coachEntitlements")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();
      if (entitlement) await ctx.db.patch(entitlement._id, { accessMode: "unrestricted" });
    });
    const baseDraft = {
      timeZone: "Europe/Rome",
      weeklySlots: [
        { weekday: 1, startMinute: 0 },
        { weekday: 3, startMinute: 0 },
        { weekday: 5, startMinute: 0 },
      ],
      notificationsEnabled: false,
      reminderOffsetMinutes: 30,
    };
    await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
      learningProfileId,
      draft: baseDraft,
    });
    for (let index = 1; index <= 40; index += 1) {
      const startMinute = index * 30;
      await t.mutation(api.domains.coach_access.availability_interface.saveRecurringSchedule, {
        learningProfileId,
        expectedRevision: index,
        draft: {
          ...baseDraft,
          weeklySlots: [
            { weekday: 1, startMinute },
            { weekday: 3, startMinute },
            { weekday: 5, startMinute },
          ],
        },
      });
    }

    const scheduled = await t.run(async (ctx) => ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .eq("status", "scheduled"))
      .collect());
    const keys = scheduled.map((appointment) => `${appointment.sourceLocalDate}:${appointment.sourceStartMinute}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("requires the explicit override to open a coach-window Mission", async () => {
    const { t, userId, learningProfileId } = await account();
    const missionId = await t.run(async (ctx) => {
      const now = Date.now();
      await ctx.db.patch(userId, { role: "admin" });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: "2026-07-16",
        timeZone: "UTC",
        status: "active",
        policyVersion: "mastery_v1",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now,
        updatedAt: now,
      });
      return await ctx.db.insert("masteryMissions", {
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
        launch: { kind: "roleplay", situation: "A café", difficulty: "adaptive", pressure: "gentle", castMode: "one" },
        availability: "coach_window",
        selectionScore: 1,
        createdAt: now,
        updatedAt: now,
      });
    });

    await expect(t.mutation(api.domains.learning_plan.interface.openActivity, { learningProfileId, activityId: missionId }))
      .rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
    await t.run(async (ctx) => {
      const entitlement = await ctx.db.query("coachEntitlements").withIndex("by_userId", (q) => q.eq("userId", userId)).unique();
      if (entitlement) await ctx.db.patch(entitlement._id, { accessMode: "unrestricted" });
    });
    await expect(t.mutation(api.domains.learning_plan.interface.openActivity, { learningProfileId, activityId: missionId }))
      .resolves.toMatchObject({ kind: "roleplay" });
  });

  it("does not append coach work when an appointment appears after publication", async () => {
    const { t, learningProfileId } = await account();
    const { appointmentId, localDate } = await t.run(async (ctx) => {
      const now = Date.now();
      const localDate = new Date(now).toISOString().slice(0, 10);
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "UTC",
        weeklySlots: [{ weekday: 1, startMinute: 12 * 60 }],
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
        localDate,
        timeZone: "UTC",
        status: "active",
        policyVersion: "learning_plan_v5_capability_preferences",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "practice_overdue",
        family: "retrieval",
        title: "Review due terms",
        detail: "Retrieve due vocabulary.",
        reasonCode: "terms_due",
        status: "pending",
        launch: { kind: "practice", mode: "smart", size: 5, sessionPurpose: "Recover due vocabulary" },
        availability: "anytime",
        slotKey: "capability:retrieval:0",
        slotKind: "capability",
        selectionScore: 1,
        createdAt: now,
        updatedAt: now,
      });
      const appointmentId = await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId,
        learningProfileId,
        sourceLocalDate: localDate,
        localDate,
        timeZone: "UTC",
        startAt: now + 60 * 60_000,
        endAt: now + 2 * 60 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "scheduled",
        sourceStartMinute: 12 * 60,
        createdAt: now,
        updatedAt: now,
      });
      return { appointmentId, localDate };
    });

    const beforePublication = await t.query(
      api.domains.learning_plan.interface.getOverview,
      { learningProfileId, localDate, timeZone: "UTC" },
    );
    expect(beforePublication.plan?.needsPublish).toBe(true);
    await t.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });

    await t.mutation(internal.domains.learning_plan.interface.ensureForAppointment, {
      appointmentId,
    });
    await t.mutation(internal.domains.learning_plan.interface.ensureForAppointment, {
      appointmentId,
    });

    const result = await t.run(async (ctx) => ({
      missions: await ctx.db.query("masteryMissions").collect(),
      links: await ctx.db.query("learningPlanAppointments").collect(),
    }));
    expect(result.missions).toHaveLength(1);
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.appointmentOccurrenceId).toBe(appointmentId);
  });

  it("reopens blocked coach work when another appointment becomes available", async () => {
    const { t, learningProfileId } = await account();
    const seeded = await t.run(async (ctx) => {
      const now = Date.now();
      const localDate = new Date(now).toISOString().slice(0, 10);
      const scheduleId = await ctx.db.insert("coachSchedules", {
        learningProfileId,
        timeZone: "UTC",
        weeklySlots: [{ weekday: 1, startMinute: 12 * 60 }],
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
        localDate,
        timeZone: "UTC",
        status: "active",
        policyVersion: "learning_plan_v5_capability_preferences",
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
        status: "blocked",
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
      const appointmentId = await ctx.db.insert("coachAppointmentOccurrences", {
        scheduleId,
        learningProfileId,
        sourceLocalDate: localDate,
        localDate,
        timeZone: "UTC",
        startAt: now + 60 * 60_000,
        endAt: now + 2 * 60 * 60_000,
        scheduleRevision: 1,
        source: "recurring",
        status: "scheduled",
        sourceStartMinute: 12 * 60,
        createdAt: now,
        updatedAt: now,
      });
      return { activityId, appointmentId };
    });

    await t.mutation(internal.domains.learning_plan.interface.ensureForAppointment, {
      appointmentId: seeded.appointmentId,
    });

    const activity = await t.run(async (ctx) => ctx.db.get(seeded.activityId));
    expect(activity?.status).toBe("pending");
  });
});
