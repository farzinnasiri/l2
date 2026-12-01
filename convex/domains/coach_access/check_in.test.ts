import { makeFunctionReference } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import { createCoachAccessFixture } from "./access_claims.fixture";

vi.mock("../../../src/constants/features", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/constants/features")>();
  return { ...original, FEATURES: { ...original.FEATURES, CALENDAR_GATED_ACCESS_ENABLED: false } };
});

type UpsertArgs = Pick<Doc<"checkInPreferences">,
  "learningProfileId" | "enabled" | "weeklyDaysTarget" | "weekday" | "localMinute" | "timeZone" | "channel" | "pausedUntil"
>;

const upsertPreference = makeFunctionReference<"mutation", UpsertArgs, Doc<"checkInPreferences">>(
  "domains/coach_access/check_in_interface:upsertCheckInPreference",
);
const tick = makeFunctionReference<"mutation", Record<string, never>, { released: number; created: number }>(
  "domains/coach_access/check_in_interface:tick",
);
const listInApp = makeFunctionReference<
  "query",
  { learningProfileId: Id<"learningProfiles"> },
  { id: Id<"checkInDeliveries">; dueAt: number }[]
>("domains/coach_access/check_in_interface:listInAppCheckIns");
const dismiss = makeFunctionReference<"mutation", { deliveryId: Id<"checkInDeliveries"> }, null>(
  "domains/coach_access/check_in_interface:dismissCheckIn",
);

const NOW = Date.parse("2026-03-24T12:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("SPEAKING_ENABLED", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

async function learnerWithoutSchedule() {
  const learner = await createCoachAccessFixture();
  await learner.t.run(async (ctx) => {
    const schedule = await ctx.db.query("coachSchedules")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learner.learningProfileId))
      .unique();
    if (schedule) await ctx.db.delete(schedule._id);
  });
  return learner;
}

describe("Always-open Coach Access", () => {
  it("completes onboarding with a pinned budget timezone and no calendar draft", async () => {
    const { t, learningProfileId } = await learnerWithoutSchedule();
    await t.run(async (ctx) => ctx.db.patch(learningProfileId, { setupStatus: "pending_setup" }));
    await t.mutation(api.domains.learning_profile.interface.completeSetup, {
      learningProfileId,
      proficiencyLevel: 2,
      interestAreas: [],
      interests: [],
      coachStyle: 1,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      budgetTimeZone: "Europe/Rome",
    });
    const state = await t.run(async (ctx) => ({
      profile: await ctx.db.get(learningProfileId),
      schedule: await ctx.db.query("coachSchedules").unique(),
    }));
    expect(state.profile).toMatchObject({ setupStatus: "completed", budgetTimeZone: "Europe/Rome" });
    expect(state.schedule).toBeNull();
  });

  it("admits structured activities on demand and exposes their daily reset when capped", async () => {
    const { t, learningProfileId } = await learnerWithoutSchedule();
    await t.run(async (ctx) => {
      const entitlement = await ctx.db.query("coachEntitlements").unique();
      if (!entitlement) throw new Error("Missing test entitlement");
      await ctx.db.patch(entitlement._id, {
        effectivePolicy: {
          ...SAFE_COACH_POLICY,
          operationalAiLimits: { ...SAFE_COACH_POLICY.operationalAiLimits, roleplay_turn: 1 },
        },
      });
    });

    const statusArgs = { learningProfileId, presentationNow: NOW };
    await expect(t.query(api.domains.coach_access.availability_interface.getStatus, statusArgs))
      .resolves.toMatchObject({
        accessMode: "available",
        scheduleRequired: false,
        activeAppointment: null,
        capabilities: {
          roleplay_start: { allowed: true },
          guided_learning_start: { allowed: true },
          life_episode_turn: { allowed: true },
        },
      });

    for (const capability of ["roleplay_start", "guided_learning_start", "life_episode_turn"] as const) {
      const args = { learningProfileId, capability, accessKey: capability };
      const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, args);
      expect(reservation).toMatchObject({ acquired: true, accessMode: "available" });
      await expect(t.mutation(internal.domains.coach_access.interface.reserve, args)).resolves.toMatchObject({
        claimId: reservation.claimId,
        acquired: false,
        accessMode: "available",
      });
    }

    const resetAt = Date.parse("2026-03-25T00:00:00Z");
    const denial = { code: "AI_DAILY_LIMIT_REACHED", availableAt: resetAt };
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId, capability: "life_episode_turn", accessKey: "another-life-turn",
    })).rejects.toMatchObject({ data: denial });
    await expect(t.query(api.domains.coach_access.availability_interface.getStatus, statusArgs))
      .resolves.toMatchObject({ capabilities: { life_episode_turn: { allowed: false, ...denial } } });

    vi.setSystemTime(resetAt);
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId, capability: "life_episode_turn", accessKey: "another-life-turn",
    })).resolves.toMatchObject({ acquired: true });
  });

  it("enforces Speaking reservations, usage and the daily cap without an appointment", async () => {
    const { t, learningProfileId } = await learnerWithoutSchedule();
    await t.mutation(upsertPreference, {
      learningProfileId, enabled: false, weekday: 0, localMinute: 540, timeZone: "Europe/Rome", channel: "in_app",
    });
    const request = {
      learningProfileId,
      voice: "meridian" as const,
      requestedSeconds: 6000 as const,
      sdp: "v=0\r\no=- 123 456 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n",
    };
    await expect(t.query(api.domains.speaking.interface.availability, { learningProfileId }))
      .resolves.toMatchObject({
        canStart: true, dailyResetsAt: Date.parse("2026-03-24T23:00:00Z"), maximumSeconds: 300,
      });
    const admitted = await t.mutation(api.domains.speaking.interface.admit, { ...request, requestId: "speaking-daily" });
    if ("denied" in admitted) throw new Error(admitted.code);
    const { speakingSessionId } = admitted;
    expect(admitted.reservedSeconds).toBe(300);
    const session = await t.run(async (ctx) => ctx.db.get(speakingSessionId));
    expect(session?.appointmentOccurrenceId).toBeUndefined();
    expect(session?.hardDeadlineAt).toBe(NOW + 300_000);

    await expect(t.mutation(api.domains.speaking.interface.admit, { ...request, requestId: "speaking-second-tab" }))
      .resolves.toMatchObject({ denied: true, code: "SPEAKING_SESSION_ALREADY_OPEN" });
    await expect(t.mutation(internal.domains.speaking.interface._claimForCreation, { speakingSessionId }))
      .resolves.toMatchObject({ lifecycle: "creating" });
    await expect(t.mutation(internal.domains.speaking.interface._markProviderStarted, { speakingSessionId }))
      .resolves.toMatchObject({ lifecycle: "active" });
    await t.mutation(internal.domains.speaking.interface._completeObservation, {
      speakingSessionId, finalSeconds: 300, reason: "client_end",
    });
    await expect(t.query(api.domains.speaking.interface.availability, { learningProfileId }))
      .resolves.toMatchObject({ canStart: false, reason: "daily_budget", dailyRemainingSeconds: 0, cycleRemainingSeconds: 5_700 });
    await expect(t.mutation(api.domains.speaking.interface.admit, { ...request, requestId: "speaking-capped" }))
      .resolves.toMatchObject({ denied: true, code: "SPEAKING_DAILY_BUDGET_EXHAUSTED" });
  });

  it("cleans up General Conversation claims even when there are no due check-ins", async () => {
    const { t, reserveGeneralTurn, expireClaim } = await learnerWithoutSchedule();
    const reservation = await reserveGeneralTurn("abandoned-turn");
    expect(reservation.accessMode).toBe("available");
    await expireClaim(reservation.claimId);
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ released: 1, created: 0 });
    const state = await t.run(async (ctx) => ({
      claim: await ctx.db.get(reservation.claimId),
      day: await ctx.db.query("coachUsageDays").unique(),
      ai: await ctx.db.query("aiUsage").unique(),
    }));
    expect(state.claim?.status).toBe("released");
    expect(state.day).toMatchObject({ limitedTurnsReserved: 0, limitedSessionsUsed: 0 });
    expect(state.ai?.count).toBe(0);
  });
});

describe("Teacher Agreement check-ins", () => {
  it("uses the first valid spring minute, skips missed weeks, and deduplicates repeat ticks", async () => {
    const { t, learningProfileId } = await learnerWithoutSchedule();
    const args = {
      learningProfileId, enabled: true, weeklyDaysTarget: 3,
      weekday: 0, localMinute: 150, timeZone: "Europe/Rome", channel: "in_app" as const,
    };
    const preference = await t.mutation(upsertPreference, args);
    expect(preference.nextDueAt).toBe(Date.parse("2026-03-29T01:00:00Z"));

    vi.setSystemTime(preference.nextDueAt);
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ created: 1 });
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ created: 0 });
    const [first] = await t.query(listInApp, { learningProfileId });
    expect(first.dueAt).toBe(preference.nextDueAt);
    await t.mutation(dismiss, { deliveryId: first.id });
    await expect(t.query(listInApp, { learningProfileId })).resolves.toEqual([]);

    const changed = await t.mutation(upsertPreference, { ...args, localMinute: 240, channel: "email" });
    vi.setSystemTime(changed.nextDueAt);
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ created: 0 });
    await t.mutation(upsertPreference, args);

    vi.setSystemTime(Date.parse("2026-04-19T03:00:00Z"));
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ created: 1 });
    const state = await t.run(async (ctx) => ({
      deliveries: await ctx.db.query("checkInDeliveries").collect(),
      preference: await ctx.db.get(preference._id),
      profile: await ctx.db.get(learningProfileId),
    }));
    expect(state.deliveries.map((row) => row.localWeekKey)).toEqual(["2026-03-23", "2026-04-13"]);
    expect(state.preference?.nextDueAt).toBe(Date.parse("2026-04-26T00:30:00Z"));
    expect(state.profile?.budgetTimeZone).toBe("Europe/Rome");
  });

  it("skips a pending external check-in when the learner pauses before dispatch", async () => {
    const { t, learningProfileId } = await learnerWithoutSchedule();
    const args = {
      learningProfileId, enabled: true, weekday: 3, localMinute: 720, timeZone: "UTC", channel: "email" as const,
    };
    const preference = await t.mutation(upsertPreference, args);
    vi.setSystemTime(preference.nextDueAt);
    const deliveryId = await t.run(async (ctx) => ctx.db.insert("checkInDeliveries", {
      learningProfileId,
      localWeekKey: "2026-03-23",
      channel: "email",
      prefRevision: preference.revision,
      dueAt: preference.nextDueAt,
      status: "pending",
      attempt: 0,
      nextAttemptAt: preference.nextDueAt,
      createdAt: preference.nextDueAt,
      updatedAt: preference.nextDueAt,
    }));
    await t.mutation(upsertPreference, { ...args, pausedUntil: preference.nextDueAt + 86_400_000 });
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ created: 0 });
    const delivery = await t.run(async (ctx) => ctx.db.get(deliveryId));
    expect(delivery).toMatchObject({ status: "skipped", attempt: 0 });
  });

  it("chooses the first repeated fall hour and waits past a paused occurrence", async () => {
    vi.setSystemTime(Date.parse("2026-10-24T00:00:00Z"));
    const { t, learningProfileId } = await learnerWithoutSchedule();
    const args = {
      learningProfileId, enabled: true, weekday: 0, localMinute: 150, timeZone: "Europe/Rome", channel: "in_app" as const,
    };
    const preference = await t.mutation(upsertPreference, args);
    expect(preference.nextDueAt).toBe(Date.parse("2026-10-25T00:30:00Z"));
    const paused = await t.mutation(upsertPreference, { ...args, pausedUntil: Date.parse("2026-10-25T01:00:00Z") });
    expect(paused.nextDueAt).toBe(Date.parse("2026-11-01T01:30:00Z"));
    vi.setSystemTime(Date.parse("2026-10-25T01:30:00Z"));
    await expect(t.mutation(tick, {})).resolves.toMatchObject({ created: 0 });
  });
});
