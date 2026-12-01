import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import { FEATURES } from "../../../src/constants/features";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");
const NOW = Date.parse("2026-09-13T18:00:00Z");
const SDP = "v=0\r\no=- 123 456 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n";
const mutableFeatures = FEATURES as { CALENDAR_GATED_ACCESS_ENABLED: boolean };
const defaultCalendarGating = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  process.env.SPEAKING_ENABLED = "true";
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = true;
});

afterEach(() => {
  delete process.env.SPEAKING_ENABLED;
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = defaultCalendarGating;
  vi.useRealTimers();
});

async function account() {
  const t = convexTest(schema, modules);
  const identity = { subject: "speaking-learner", tokenIdentifier: "test|speaking-learner" };
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: NOW - 5 * 24 * 60 * 60_000,
      updatedAt: NOW,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 1,
      persona: 1,
      interests: ["coffee"],
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
      createdAt: NOW,
      updatedAt: NOW,
    });
    const scheduleId = await ctx.db.insert("coachSchedules", {
      learningProfileId,
      timeZone: "Europe/Rome",
      weeklySlots: [{ weekday: 0, startMinute: 20 * 60 }],
      status: "active",
      policyVersion: 1,
      revision: 1,
      notificationsEnabled: false,
      reminderOffsetMinutes: 30,
      recentPatternEdits: [],
      recentReschedules: [],
      createdAt: NOW,
      updatedAt: NOW,
    });
    const appointmentId = await ctx.db.insert("coachAppointmentOccurrences", {
      scheduleId,
      learningProfileId,
      sourceLocalDate: "2026-09-13",
      sourceStartMinute: 19 * 60,
      localDate: "2026-09-13",
      timeZone: "Europe/Rome",
      startAt: NOW - 60_000,
      endAt: NOW + 30 * 60_000,
      scheduleRevision: 1,
      source: "recurring",
      status: "scheduled",
      createdAt: NOW,
      updatedAt: NOW,
    });
    return { userId, learningProfileId, appointmentId };
  });
  return { t, learner: t.withIdentity(identity), ...ids };
}

async function speakingActivity(
  t: Awaited<ReturnType<typeof account>>["t"],
  learningProfileId: Awaited<ReturnType<typeof account>>["learningProfileId"],
) {
  return await t.run(async (ctx) => {
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId,
      language: "it",
      localDate: "2026-09-13",
      timeZone: "Europe/Rome",
      status: "active",
      policyVersion: "test",
      cycle: 0,
      swapUsed: false,
      supplementalAdded: false,
      createdAt: NOW,
      updatedAt: NOW,
    });
    return await ctx.db.insert("masteryMissions", {
      planId,
      learningProfileId,
      language: "it",
      ordinal: 0,
      cycle: 0,
      activityId: "speak_coffee",
      family: "production",
      title: "Order coffee",
      detail: "Practice ordering a coffee.",
      reasonCode: "production_gap",
      status: "pending",
      launch: {
        kind: "speaking",
        topic: "coffee",
        communicationAim: "Order a coffee and ask the price.",
        plannedSeconds: 180,
      },
      selectionScore: 1,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });
}

function admission(
  learningProfileId: Awaited<ReturnType<typeof account>>["learningProfileId"],
  requestId: string,
  learningActivityId?: Awaited<ReturnType<typeof speakingActivity>>,
) {
  return {
    learningProfileId,
    learningActivityId,
    requestId,
    voice: "meridian" as const,
    requestedSeconds: learningActivityId ? 180 as const : 6000 as const,
    sdp: SDP,
  };
}

async function admitSession(
  learner: Awaited<ReturnType<typeof account>>["learner"],
  args: ReturnType<typeof admission>,
) {
  const result = await learner.mutation(api.domains.speaking.interface.admit, args);
  if ("denied" in result) throw new Error(result.code);
  return result;
}

describe("Speaking Session admission and settlement", () => {
  it("reserves once for an idempotent request and rejects a changed retry or second tab", async () => {
    const { t, learner, learningProfileId } = await account();
    const first = await admitSession(learner, admission(learningProfileId, "speaking-request-one"));
    const retry = await admitSession(learner, admission(learningProfileId, "speaking-request-one"));
    expect(retry).toEqual(first);

    await expect(learner.mutation(api.domains.speaking.interface.admit, {
      ...admission(learningProfileId, "speaking-request-one"),
      voice: "gleam",
    })).resolves.toMatchObject({ denied: true, code: "SPEAKING_REQUEST_ID_REUSED" });
    await expect(learner.mutation(
      api.domains.speaking.interface.admit,
      admission(learningProfileId, "speaking-request-two"),
    )).resolves.toMatchObject({ denied: true, code: "SPEAKING_SESSION_ALREADY_OPEN" });

    const ledger = await t.run(async (ctx) => ({
      sessions: await ctx.db.query("speakingSessions").collect(),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
    }));
    expect(ledger.sessions).toHaveLength(1);
    expect(ledger.windows).toHaveLength(2);
    expect(ledger.sessions[0]).toMatchObject({
      reservedSeconds: 1_800,
      conversationCutoffAt: NOW + 300_000,
      hardDeadlineAt: NOW + 1_800_000,
    });
    expect(ledger.windows.map((window) => window.reservedSeconds)).toEqual([1_800, 1_800]);
  });

  it("releases definite pre-provider failures without erasing the start-attempt limit", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "speaking-release"));
    await t.mutation(internal.domains.speaking.interface._failBeforeProvider, {
      speakingSessionId: admitted.speakingSessionId,
      code: "TEST_PRE_PROVIDER_FAILURE",
    });
    const windows = await t.run(async (ctx) => ctx.db.query("speakingUsageWindows").collect());
    expect(windows.map((window) => window.reservedSeconds)).toEqual([0, 0]);
    expect(windows.find((window) => window.kind === "day")?.startAttempts).toBe(1);
  });

  it("requires an explicit choice before using cycle time after the daily target", async () => {
    const { t, learner, learningProfileId } = await account();
    const first = await admitSession(
      learner,
      admission(learningProfileId, "speaking-daily-target"),
    );
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: first.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: first.speakingSessionId,
      providerSessionId: "live_daily_target",
    });
    await t.mutation(internal.domains.speaking.interface._markProviderStarted, {
      speakingSessionId: first.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._completeObservation, {
      speakingSessionId: first.speakingSessionId,
      finalSeconds: 300,
      reason: "client_end",
    });

    await expect(learner.query(api.domains.speaking.interface.availability, {
      learningProfileId,
    })).resolves.toMatchObject({
      canStart: false,
      canUseCycleAllowance: true,
      reason: "daily_budget",
      cycleRemainingSeconds: 5_700,
    });
    await expect(learner.mutation(api.domains.speaking.interface.admit, {
      ...admission(learningProfileId, "speaking-cycle-denied"),
    })).resolves.toMatchObject({
      denied: true,
      code: "SPEAKING_DAILY_BUDGET_EXHAUSTED",
    });
    await expect(learner.mutation(api.domains.speaking.interface.admit, {
      ...admission(learningProfileId, "speaking-cycle-approved"),
      useCycleAllowance: true,
    })).resolves.not.toHaveProperty("denied");
  });

  it("does not launch a blocked Learning Activity and records the admission outcome", async () => {
    const { t, learner, learningProfileId } = await account();
    const learningActivityId = await speakingActivity(t, learningProfileId);
    await t.run(async (ctx) => {
      await ctx.db.patch(learningActivityId, { status: "blocked", updatedAt: NOW });
    });

    await expect(learner.mutation(
      api.domains.speaking.interface.admit,
      admission(learningProfileId, "speaking-blocked-activity", learningActivityId),
    )).resolves.toMatchObject({ denied: true, code: "SPEAKING_ACTIVITY_BLOCKED" });

    const state = await t.run(async (ctx) => ({
      activity: await ctx.db.get(learningActivityId),
      sessions: await ctx.db.query("speakingSessions").collect(),
      coachSessions: await ctx.db.query("coachSessions").collect(),
      jobs: await ctx.db.system.query("_scheduled_functions").collect(),
    }));
    expect(state.activity?.status).toBe("blocked");
    expect(state.sessions).toHaveLength(0);
    expect(state.coachSessions).toHaveLength(0);
    const denialEvent = state.jobs
      .flatMap((job) => job.args)
      .find((args) => args?.event?.["event.type"] === "speaking_session_admission_denied");
    expect(denialEvent?.event).toMatchObject({
      success: false,
      error: true,
      "exception.slug": "speaking-activity-blocked",
      "speaking.mode": "planned_practice",
    });
  });

  it("schedules only one close control job for repeated End requests", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "speaking-close-once"));
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: admitted.speakingSessionId,
      providerSessionId: "live_close_once",
    });

    await learner.mutation(api.domains.speaking.interface.end, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await learner.mutation(api.domains.speaking.interface.end, {
      speakingSessionId: admitted.speakingSessionId,
    });

    const jobs = await t.run(async (ctx) =>
      await ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs.filter((job) => job.name.endsWith("domains/speaking/actions_interface:closeSession")))
      .toHaveLength(1);
  });

  it("allows live help only after the provider-start event activates the session", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "speaking-help-lifecycle"));
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: admitted.speakingSessionId,
      providerSessionId: "live_help_session",
    });

    await expect(learner.mutation(internal.domains.speaking.interface._authorizeHelp, {
      speakingSessionId: admitted.speakingSessionId,
      intent: "slower",
    })).rejects.toThrow("SPEAKING_SESSION_NOT_ACTIVE");

    await t.mutation(internal.domains.speaking.interface._markProviderStarted, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await expect(learner.mutation(internal.domains.speaking.interface._authorizeHelp, {
      speakingSessionId: admitted.speakingSessionId,
      intent: "slower",
    })).resolves.toEqual({ providerSessionId: "live_help_session", intent: "slower" });
  });

  it("settles final usage once without turning two brief utterances into practice credit", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "speaking-settlement"));
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: admitted.speakingSessionId,
      providerSessionId: "live_test_session",
    });
    await t.mutation(internal.domains.speaking.interface._markProviderStarted, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._recordTranscriptBatch, {
      speakingSessionId: admitted.speakingSessionId,
      batchId: "batch-1",
      sequence: 0,
      fragments: [
        { speaker: "learner", eventId: "u1", delta: "Vorrei un caffè.", startMs: 0, endMs: 1_000, receiverSequence: 1 },
        { speaker: "l2", eventId: "a1", delta: "Certo. Altro?", startMs: 1_100, endMs: 2_000, receiverSequence: 2 },
        { speaker: "learner", eventId: "u2", delta: "Quanto costa?", startMs: 2_100, endMs: 3_000, receiverSequence: 3 },
      ],
    });
    const usage = {
      speakingSessionId: admitted.speakingSessionId,
      responseId: "resp_1",
      model: "gpt-5.6-luna",
      serviceTier: "default",
      inputTokens: 100,
      cachedInputTokens: 20,
      outputTokens: 25,
      reasoningTokens: 10,
      outcome: "completed",
      estimatedCostUsd: 0.0000486,
      pricingVersion: "2026-09-13-standard",
    };
    await t.mutation(internal.domains.speaking.interface._recordBackendUsage, usage);
    await t.mutation(internal.domains.speaking.interface._recordBackendUsage, usage);
    const settled = { speakingSessionId: admitted.speakingSessionId, finalSeconds: 130, reason: "client_end" };
    await t.mutation(internal.domains.speaking.interface._completeObservation, settled);
    await t.mutation(internal.domains.speaking.interface._completeObservation, settled);

    const state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
      evidence: await ctx.db.query("activityEvidence").collect(),
      backendUsage: await ctx.db.query("speakingBackendUsage").collect(),
    }));
    expect(state.session).toMatchObject({ lifecycle: "closed", finalUsageSeconds: 130, evidenceStatus: "not_earned" });
    expect(state.windows.map((window) => window.consumedSeconds)).toEqual([130, 130]);
    expect(state.windows.map((window) => window.reservedSeconds)).toEqual([0, 0]);
    expect(state.evidence).toHaveLength(0);
    expect(state.backendUsage).toHaveLength(1);
  });

  it("deduplicates delegated usage and closes before one more response can exceed the session cap", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "speaking-spend-guard"));
    const usage = (responseId: string, estimatedCostUsd: number) => ({
      speakingSessionId: admitted.speakingSessionId,
      responseId,
      model: "gpt-5.6-luna",
      serviceTier: "default",
      inputTokens: 1_000,
      cachedInputTokens: 0,
      outputTokens: 1_000,
      reasoningTokens: 100,
      outcome: "completed",
      estimatedCostUsd,
      pricingVersion: "test",
    });

    await expect(t.mutation(
      internal.domains.speaking.interface._recordBackendUsage,
      usage("resp-spend-1", 0.125),
    )).resolves.toEqual({ inserted: true, shouldClose: false });
    await expect(t.mutation(
      internal.domains.speaking.interface._recordBackendUsage,
      usage("resp-spend-2", 0.03125),
    )).resolves.toEqual({ inserted: true, shouldClose: true });
    await expect(t.mutation(
      internal.domains.speaking.interface._recordBackendUsage,
      usage("resp-spend-2", 0.03125),
    )).resolves.toEqual({ inserted: false, shouldClose: true });

    const state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      usage: await ctx.db.query("speakingBackendUsage").collect(),
    }));
    expect(state.session).toMatchObject({
      delegatedSpendUsd: 0.15625,
      delegatedResponseCount: 2,
    });
    expect(state.session?.delegatedSpendGuardTriggeredAt).toBeTypeOf("number");
    expect(state.usage).toHaveLength(2);
  });

  it("waits for observation before settlement and can award late, sustained planned participation once", async () => {
    const { t, learner, learningProfileId } = await account();
    const learningActivityId = await speakingActivity(t, learningProfileId);
    const admitted = await admitSession(
      learner,
      admission(learningProfileId, "speaking-observation-barrier", learningActivityId),
    );
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: admitted.speakingSessionId,
      providerSessionId: "live_observation_session",
    });
    await t.mutation(internal.domains.speaking.interface._markProviderStarted, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._recordTranscriptBatch, {
      speakingSessionId: admitted.speakingSessionId,
      batchId: "participation",
      sequence: 0,
      fragments: [
        { speaker: "learner", eventId: "u1", delta: "Vorrei ordinare un caffè.", startMs: 0, endMs: 1_800, receiverSequence: 1 },
        { speaker: "l2", eventId: "a1", delta: "Quale caffè?", startMs: 15_000, endMs: 18_000, receiverSequence: 2 },
        { speaker: "learner", eventId: "u2", delta: "Un cappuccino piccolo, per favore.", startMs: 40_000, endMs: 42_000, receiverSequence: 3 },
        { speaker: "l2", eventId: "a2", delta: "Altro?", startMs: 63_000, endMs: 64_000, receiverSequence: 4 },
        { speaker: "learner", eventId: "u3", delta: "No grazie, quanto costa?", startMs: 91_000, endMs: 93_000, receiverSequence: 5 },
      ],
    });
    await t.mutation(internal.domains.speaking.interface._recordProviderTerminal, {
      speakingSessionId: admitted.speakingSessionId,
      finalSeconds: 130,
      reason: "client_end",
    });

    let state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
      evidence: await ctx.db.query("activityEvidence").collect(),
    }));
    expect(state.session).toMatchObject({ lifecycle: "closing", finalizationStatus: "pending" });
    expect(state.windows.map((window) => window.reservedSeconds)).toEqual([180, 180]);
    expect(state.evidence).toHaveLength(0);

    await t.mutation(internal.domains.speaking.interface._finalizeAfterObservationDeadline, {
      speakingSessionId: admitted.speakingSessionId,
    });
    state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
      evidence: await ctx.db.query("activityEvidence").collect(),
    }));
    expect(state.session).toMatchObject({ lifecycle: "closed", transcriptComplete: false, evidenceStatus: "not_earned" });
    expect(state.windows.map((window) => window.consumedSeconds)).toEqual([130, 130]);

    const observed = {
      speakingSessionId: admitted.speakingSessionId,
      finalSeconds: 130,
      reason: "client_end",
    };
    await t.mutation(internal.domains.speaking.interface._completeObservation, observed);
    await t.mutation(internal.domains.speaking.interface._completeObservation, observed);
    await t.mutation(internal.domains.speaking.interface._recordProviderTerminal, {
      speakingSessionId: admitted.speakingSessionId,
      finalSeconds: 150,
      reason: "duplicate_terminal_event",
    });
    state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
      evidence: await ctx.db.query("activityEvidence").collect(),
    }));
    expect(state.session).toMatchObject({
      transcriptComplete: true,
      evidenceStatus: "awarded",
      finalUsageSeconds: 130,
      providerTerminalUsageSeconds: 130,
    });
    expect(state.windows.map((window) => window.consumedSeconds)).toEqual([130, 130]);
    expect(state.evidence).toHaveLength(1);
  });

  it("does not confirm stale usage when the terminal event omits final usage", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(
      learner,
      admission(learningProfileId, "speaking-terminal-without-usage"),
    );
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: admitted.speakingSessionId,
      providerSessionId: "live_missing_terminal_usage",
    });
    await t.mutation(internal.domains.speaking.interface._recordUsageSnapshot, {
      speakingSessionId: admitted.speakingSessionId,
      seconds: 75,
    });
    await t.mutation(internal.domains.speaking.interface._recordTerminalWithoutUsage, {
      speakingSessionId: admitted.speakingSessionId,
      reason: "client_end",
      code: "LIVE_TERMINAL_USAGE_MISSING",
    });

    const state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
    }));
    expect(state.session).toMatchObject({
      lifecycle: "quarantined",
      lastObservedUsageSeconds: 75,
      finalizationStatus: "incomplete",
    });
    expect(state.session?.finalUsageSeconds).toBeUndefined();
    expect(state.windows.map((window) => ({ consumed: window.consumedSeconds, reserved: window.reservedSeconds })))
      .toEqual([{ consumed: 0, reserved: 1_800 }, { consumed: 0, reserved: 1_800 }]);
  });

  it("quarantines bounded unresolved execution without refunding its reservation or holding pilot capacity", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "speaking-quarantine"));
    await t.mutation(internal.domains.speaking.interface._claimForCreation, {
      speakingSessionId: admitted.speakingSessionId,
    });
    await t.mutation(internal.domains.speaking.interface._persistProviderSession, {
      speakingSessionId: admitted.speakingSessionId,
      providerSessionId: "live_unresolved_session",
    });
    vi.setSystemTime(NOW + 1_801_000);
    expect(await t.mutation(internal.domains.speaking.interface._prepareWatchdog, {
      speakingSessionId: admitted.speakingSessionId,
    })).toBe(true);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await t.mutation(internal.domains.speaking.interface._markReconciling, {
        speakingSessionId: admitted.speakingSessionId,
        code: "LIVE_CONTROL_ATTACH_FAILED",
      });
    }

    const quarantined = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
    }));
    expect(quarantined.session).toMatchObject({
      lifecycle: "quarantined",
      finalizationStatus: "incomplete",
      reconciliationAttempts: 3,
    });
    expect(quarantined.session?.activeKey).toBeUndefined();
    expect(quarantined.windows.map((window) => window.reservedSeconds)).toEqual([1_800, 1_800]);

    await t.mutation(internal.domains.speaking.interface._resolveQuarantined, {
      speakingSessionId: admitted.speakingSessionId,
      resolution: "confirmed_usage",
      finalSeconds: 40,
      reason: "provider_invoice_confirmed",
    });
    const resolved = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
    }));
    expect(resolved.session).toMatchObject({ lifecycle: "closed", finalUsageSeconds: 40, finalizationStatus: "confirmed" });
    expect(resolved.windows.map((window) => ({ consumed: window.consumedSeconds, reserved: window.reservedSeconds })))
      .toEqual([{ consumed: 40, reserved: 0 }, { consumed: 40, reserved: 0 }]);
  });
});
