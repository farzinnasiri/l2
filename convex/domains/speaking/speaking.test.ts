import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { createTestAccount, seedTestAccount, type TestConvex } from "../../platform/testing/account.fixture";
import type { ExternalSpeakingConversation } from "../../../shared/speaking/external_conversation";

const NOW = Date.parse("2026-09-13T18:00:00Z");
const SDP = "v=0\r\no=- 123 456 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  process.env.SPEAKING_ENABLED = "true";
});
afterEach(() => {
  delete process.env.SPEAKING_ENABLED;
  vi.useRealTimers();
});

async function account() {
  const acc = await createTestAccount({
    subject: "speaking-learner",
    proficiency: 1,
    now: NOW,
    seedEntitlement: false,
    profilePatch: {
      persona: 1,
      interests: ["coffee"],
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
      budgetTimeZone: "Europe/Rome",
    },
  });
  await acc.t.run((ctx) => ctx.db.patch(acc.userId, { createdAt: NOW - 5 * 24 * 60 * 60_000 }));
  return acc;
}

async function speakingActivity(t: TestConvex, learningProfileId: Id<"learningProfiles">) {
  return await t.run(async (ctx) => {
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId, language: "it", localDate: "2026-09-13", timeZone: "Europe/Rome",
      status: "active", policyVersion: "test", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: NOW, updatedAt: NOW,
    });
    return await ctx.db.insert("masteryMissions", {
      planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, activityId: "speak_coffee",
      family: "production", title: "Order coffee", detail: "Practice ordering a coffee.",
      reasonCode: "production_gap", status: "pending", selectionScore: 1, createdAt: NOW, updatedAt: NOW,
      launch: { kind: "speaking", topic: "coffee", communicationAim: "Order a coffee and ask the price.", plannedSeconds: 180 },
    });
  });
}

function admission(
  learningProfileId: Id<"learningProfiles">,
  requestId: string,
  learningActivityId?: Id<"masteryMissions">,
  useCycleAllowance?: boolean,
) {
  return {
    learningProfileId, learningActivityId, requestId, voice: "meridian" as const,
    requestedSeconds: learningActivityId ? (180 as const) : (6000 as const), sdp: SDP,
    ...(useCycleAllowance ? { useCycleAllowance } : {}),
  };
}

async function admitSession(learner: Awaited<ReturnType<typeof account>>["learner"], args: ReturnType<typeof admission>) {
  const result = await learner.mutation(api.domains.speaking.interface.admit, args);
  if ("denied" in result) throw new Error(result.code);
  return result;
}

async function bindProvider(t: TestConvex, speakingSessionId: Id<"speakingSessions">, providerSessionId: string, started = true) {
  await t.mutation(internal.domains.speaking.interface._claimForCreation, { speakingSessionId });
  await t.mutation(internal.domains.speaking.interface._persistProviderSession, { speakingSessionId, providerSessionId });
  if (started) await t.mutation(internal.domains.speaking.interface._markProviderStarted, { speakingSessionId });
}

function externalConversation(sessionId: string): ExternalSpeakingConversation {
  return {
    version: 1, sessionId, learningLanguage: "Italian", transcriptComplete: true,
    turns: [
      { speaker: "l2", text: "Cosa vuoi ordinare?" },
      { speaker: "learner", text: "Vorrei un caffè, per favore." },
      { speaker: "l2", text: "Un caffè lungo o corto?" },
      { speaker: "learner", text: "Un caffè lungo e una brioche." },
      { speaker: "l2", text: "Vuoi anche dell’acqua?" },
      { speaker: "learner", text: "Sì grazie. Quanto costa tutto?" },
    ],
    conclusion: "Hai ordinato un caffè.",
  };
}

describe("Speaking Session admission, settlement, and external handoff", () => {
  it("reserves once per idempotent request, blocks conflicting/concurrent starts, and releases pre-provider failures keeping attempt count", async () => {
    const { t, learner, learningProfileId } = await account();
    const first = await admitSession(learner, admission(learningProfileId, "speaking-request-1"));
    expect(await admitSession(learner, admission(learningProfileId, "speaking-request-1"))).toEqual(first);
    await expect(learner.mutation(api.domains.speaking.interface.admit, { ...admission(learningProfileId, "speaking-request-1"), voice: "gleam" }))
      .resolves.toMatchObject({ denied: true, code: "SPEAKING_REQUEST_ID_REUSED" });
    await expect(learner.mutation(api.domains.speaking.interface.admit, admission(learningProfileId, "speaking-request-2")))
      .resolves.toMatchObject({ denied: true, code: "SPEAKING_SESSION_ALREADY_OPEN" });

    const ledger = await t.run(async (ctx) => ({
      sessions: await ctx.db.query("speakingSessions").collect(),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
    }));
    expect(ledger.sessions).toHaveLength(1);
    expect(ledger.sessions[0]).toMatchObject({ reservedSeconds: 300, conversationCutoffAt: NOW + 300_000, hardDeadlineAt: NOW + 300_000 });
    expect(ledger.windows.map((w) => w.reservedSeconds)).toEqual([300, 300]);

    await t.mutation(internal.domains.speaking.interface._failBeforeProvider, {
      speakingSessionId: first.speakingSessionId, code: "TEST_PRE_PROVIDER_FAILURE",
    });
    const afterFail = await t.run((ctx) => ctx.db.query("speakingUsageWindows").collect());
    expect(afterFail.map((w) => w.reservedSeconds)).toEqual([0, 0]);
    expect(afterFail.find((w) => w.kind === "day")?.startAttempts).toBe(1);
  });

  it("requires explicit cycle-allowance consent after daily target and denies blocked Learning Activities", async () => {
    const { t, learner, learningProfileId } = await account();
    const first = await admitSession(learner, admission(learningProfileId, "speaking-daily-target"));
    await bindProvider(t, first.speakingSessionId, "live_daily_target");
    await t.mutation(internal.domains.speaking.interface._completeObservation, {
      speakingSessionId: first.speakingSessionId, finalSeconds: 300, reason: "client_end",
    });

    await expect(learner.query(api.domains.speaking.interface.availability, { learningProfileId }))
      .resolves.toMatchObject({ canStart: false, canUseCycleAllowance: true, reason: "daily_budget", cycleRemainingSeconds: 5_700 });
    await expect(learner.mutation(api.domains.speaking.interface.admit, admission(learningProfileId, "speaking-cycle-denied")))
      .resolves.toMatchObject({ denied: true, code: "SPEAKING_DAILY_BUDGET_EXHAUSTED" });

    const blockedActivityId = await speakingActivity(t, learningProfileId);
    await t.run((ctx) => ctx.db.patch(blockedActivityId, { status: "blocked", updatedAt: NOW }));
    await expect(learner.mutation(api.domains.speaking.interface.admit, {
      ...admission(learningProfileId, "speaking-blocked-act", blockedActivityId), useCycleAllowance: true,
    })).resolves.toMatchObject({ denied: true, code: "SPEAKING_ACTIVITY_BLOCKED" });
    const state = await t.run(async (ctx) => ({
      activity: await ctx.db.get(blockedActivityId),
      jobs: await ctx.db.system.query("_scheduled_functions").collect(),
    }));
    expect(state.activity?.status).toBe("blocked");
    const denialEvent = state.jobs.flatMap((j) => j.args)
      .find((a) => a?.event?.["event.type"] === "speaking_session_admission_denied" && a?.event?.["exception.slug"] === "speaking-activity-blocked");
    expect(denialEvent?.event).toMatchObject({ success: false, error: true, "speaking.mode": "planned_practice" });

    await expect(learner.mutation(api.domains.speaking.interface.admit, {
      ...admission(learningProfileId, "speaking-cycle-approved"), useCycleAllowance: true,
    })).resolves.not.toHaveProperty("denied");
  });

  it("gates live help on provider start, schedules one close job, and enforces delegated spend cap once", async () => {
    const { t, learner, learningProfileId } = await account();
    const admitted = await admitSession(learner, admission(learningProfileId, "controls"));
    await bindProvider(t, admitted.speakingSessionId, "live_controls", false);

    await expect(learner.mutation(internal.domains.speaking.interface._authorizeHelp, {
      speakingSessionId: admitted.speakingSessionId, intent: "slower",
    })).rejects.toThrow("SPEAKING_SESSION_NOT_ACTIVE");
    await t.mutation(internal.domains.speaking.interface._markProviderStarted, { speakingSessionId: admitted.speakingSessionId });
    await expect(learner.mutation(internal.domains.speaking.interface._authorizeHelp, {
      speakingSessionId: admitted.speakingSessionId, intent: "slower",
    })).resolves.toEqual({ providerSessionId: "live_controls", intent: "slower" });

    const usage = (responseId: string, estimatedCostUsd: number) => ({
      speakingSessionId: admitted.speakingSessionId, responseId, model: "gpt-5.6-luna", serviceTier: "default",
      inputTokens: 1_000, cachedInputTokens: 0, outputTokens: 1_000, reasoningTokens: 100, outcome: "completed",
      estimatedCostUsd, pricingVersion: "test",
    });
    await expect(t.mutation(internal.domains.speaking.interface._recordBackendUsage, usage("r1", 0.125))).resolves.toEqual({ inserted: true, shouldClose: false });
    await expect(t.mutation(internal.domains.speaking.interface._recordBackendUsage, usage("r2", 0.03125))).resolves.toEqual({ inserted: true, shouldClose: true });
    await expect(t.mutation(internal.domains.speaking.interface._recordBackendUsage, usage("r2", 0.03125))).resolves.toEqual({ inserted: false, shouldClose: true });

    await learner.mutation(api.domains.speaking.interface.end, { speakingSessionId: admitted.speakingSessionId });
    await learner.mutation(api.domains.speaking.interface.end, { speakingSessionId: admitted.speakingSessionId });
    const state = await t.run(async (ctx) => ({
      session: await ctx.db.get(admitted.speakingSessionId),
      usage: await ctx.db.query("speakingBackendUsage").collect(),
      jobs: await ctx.db.system.query("_scheduled_functions").collect(),
    }));
    expect(state.session).toMatchObject({ delegatedSpendUsd: 0.15625, delegatedResponseCount: 2 });
    expect(state.session?.delegatedSpendGuardTriggeredAt).toBeTypeOf("number");
    expect(state.usage).toHaveLength(2);
    expect(state.jobs.filter((j) => j.name.endsWith("domains/speaking/actions_interface:closeSession"))).toHaveLength(1);
  });

  it("settles usage idempotently without crediting brief turns and awards late sustained planned credit once", async () => {
    const { t, learner, learningProfileId } = await account();
    const brief = await admitSession(learner, admission(learningProfileId, "brief-settlement"));
    await bindProvider(t, brief.speakingSessionId, "live_brief");
    await t.mutation(internal.domains.speaking.interface._recordTranscriptBatch, {
      speakingSessionId: brief.speakingSessionId, batchId: "b1", sequence: 0,
      fragments: [
        { speaker: "learner", eventId: "u1", delta: "Vorrei un caffè.", startMs: 0, endMs: 1_000, receiverSequence: 1 },
        { speaker: "l2", eventId: "a1", delta: "Certo.", startMs: 1_100, endMs: 2_000, receiverSequence: 2 },
        { speaker: "learner", eventId: "u2", delta: "Quanto costa?", startMs: 2_100, endMs: 3_000, receiverSequence: 3 },
      ],
    });
    const settleBrief = { speakingSessionId: brief.speakingSessionId, finalSeconds: 130, reason: "client_end" };
    await t.mutation(internal.domains.speaking.interface._completeObservation, settleBrief);
    await t.mutation(internal.domains.speaking.interface._completeObservation, settleBrief);
    expect(await t.run((ctx) => ctx.db.get(brief.speakingSessionId))).toMatchObject({ lifecycle: "closed", finalUsageSeconds: 130, evidenceStatus: "not_earned" });
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(0);

    const learningActivityId = await speakingActivity(t, learningProfileId);
    const planned = await admitSession(learner, { ...admission(learningProfileId, "obs-barrier", learningActivityId), useCycleAllowance: true });
    await bindProvider(t, planned.speakingSessionId, "live_obs");
    await t.mutation(internal.domains.speaking.interface._recordTranscriptBatch, {
      speakingSessionId: planned.speakingSessionId, batchId: "p1", sequence: 0,
      fragments: [
        { speaker: "learner", eventId: "u1", delta: "Vorrei ordinare un caffè.", startMs: 0, endMs: 1_800, receiverSequence: 1 },
        { speaker: "l2", eventId: "a1", delta: "Quale?", startMs: 15_000, endMs: 18_000, receiverSequence: 2 },
        { speaker: "learner", eventId: "u2", delta: "Un cappuccino piccolo, per favore.", startMs: 40_000, endMs: 42_000, receiverSequence: 3 },
        { speaker: "l2", eventId: "a2", delta: "Altro?", startMs: 63_000, endMs: 64_000, receiverSequence: 4 },
        { speaker: "learner", eventId: "u3", delta: "No grazie, quanto costa?", startMs: 91_000, endMs: 93_000, receiverSequence: 5 },
      ],
    });
    await t.mutation(internal.domains.speaking.interface._recordProviderTerminal, { speakingSessionId: planned.speakingSessionId, finalSeconds: 130, reason: "client_end" });
    expect(await t.run((ctx) => ctx.db.get(planned.speakingSessionId))).toMatchObject({ lifecycle: "closing", finalizationStatus: "pending" });

    await t.mutation(internal.domains.speaking.interface._finalizeAfterObservationDeadline, { speakingSessionId: planned.speakingSessionId });
    expect(await t.run((ctx) => ctx.db.get(planned.speakingSessionId))).toMatchObject({ lifecycle: "closed", transcriptComplete: false, evidenceStatus: "not_earned" });

    const observed = { speakingSessionId: planned.speakingSessionId, finalSeconds: 130, reason: "client_end" };
    await t.mutation(internal.domains.speaking.interface._completeObservation, observed);
    await t.mutation(internal.domains.speaking.interface._completeObservation, observed);
    await t.mutation(internal.domains.speaking.interface._recordProviderTerminal, { speakingSessionId: planned.speakingSessionId, finalSeconds: 150, reason: "duplicate_terminal" });
    const finalState = await t.run(async (ctx) => ({
      session: await ctx.db.get(planned.speakingSessionId),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
      evidence: await ctx.db.query("activityEvidence").collect(),
    }));
    expect(finalState.session).toMatchObject({ transcriptComplete: true, evidenceStatus: "awarded", finalUsageSeconds: 130, providerTerminalUsageSeconds: 130 });
    expect(finalState.windows.map((w) => ({ consumed: w.consumedSeconds, reserved: w.reservedSeconds })))
      .toEqual([{ consumed: 260, reserved: 0 }, { consumed: 260, reserved: 0 }]);
    expect(finalState.evidence).toHaveLength(1);
  });

  it("quarantines missing-usage terminals and unresolved watchdog sessions without leaking reservations", async () => {
    const missing = await account();
    const missingAdmitted = await admitSession(missing.learner, admission(missing.learningProfileId, "no-usage"));
    await bindProvider(missing.t, missingAdmitted.speakingSessionId, "live_no_usage", false);
    await missing.t.mutation(internal.domains.speaking.interface._recordUsageSnapshot, { speakingSessionId: missingAdmitted.speakingSessionId, seconds: 75 });
    await missing.t.mutation(internal.domains.speaking.interface._recordTerminalWithoutUsage, {
      speakingSessionId: missingAdmitted.speakingSessionId, reason: "client_end", code: "LIVE_TERMINAL_USAGE_MISSING",
    });
    expect(await missing.t.run((ctx) => ctx.db.get(missingAdmitted.speakingSessionId))).toMatchObject({
      lifecycle: "quarantined", lastObservedUsageSeconds: 75, finalizationStatus: "incomplete",
    });
    expect((await missing.t.run((ctx) => ctx.db.get(missingAdmitted.speakingSessionId)))?.finalUsageSeconds).toBeUndefined();
    expect((await missing.t.run((ctx) => ctx.db.query("speakingUsageWindows").collect())).map((w) => ({ c: w.consumedSeconds, r: w.reservedSeconds })))
      .toEqual([{ c: 0, r: 300 }, { c: 0, r: 300 }]);

    const unresolved = await account();
    const qAdmitted = await admitSession(unresolved.learner, admission(unresolved.learningProfileId, "watchdog"));
    await bindProvider(unresolved.t, qAdmitted.speakingSessionId, "live_unresolved", false);
    vi.setSystemTime(NOW + 1_801_000);
    expect(await unresolved.t.mutation(internal.domains.speaking.interface._prepareWatchdog, { speakingSessionId: qAdmitted.speakingSessionId })).toBe(true);
    for (let i = 0; i < 3; i += 1) {
      await unresolved.t.mutation(internal.domains.speaking.interface._markReconciling, {
        speakingSessionId: qAdmitted.speakingSessionId, code: "LIVE_CONTROL_ATTACH_FAILED",
      });
    }
    const quarantined = await unresolved.t.run((ctx) => ctx.db.get(qAdmitted.speakingSessionId));
    expect(quarantined).toMatchObject({ lifecycle: "quarantined", finalizationStatus: "incomplete", reconciliationAttempts: 3 });
    expect(quarantined?.activeKey).toBeUndefined();

    await unresolved.t.mutation(internal.domains.speaking.interface._resolveQuarantined, {
      speakingSessionId: qAdmitted.speakingSessionId, resolution: "confirmed_usage", finalSeconds: 40, reason: "invoice_confirmed",
    });
    expect(await unresolved.t.run((ctx) => ctx.db.get(qAdmitted.speakingSessionId))).toMatchObject({ lifecycle: "closed", finalUsageSeconds: 40, finalizationStatus: "confirmed" });
    expect((await unresolved.t.run((ctx) => ctx.db.query("speakingUsageWindows").collect())).map((w) => ({ c: w.consumedSeconds, r: w.reservedSeconds })))
      .toEqual([{ c: 40, r: 0 }, { c: 40, r: 0 }]);
  });

  it("handles external speaking handoff idempotently, guards replaced activities, and enforces ownership and credit gating", async () => {
    const { t, learner, learningProfileId } = await account();
    const other = await seedTestAccount(t, { subject: "other-speaker", now: NOW, seedEntitlement: false });
    const ext = api.domains.speaking.external_interface;

    const activityId = await speakingActivity(t, learningProfileId);
    const exported = await learner.mutation(ext.exportPrompt, { learningProfileId, learningActivityId: activityId });
    expect((await learner.mutation(ext.exportPrompt, { learningProfileId, learningActivityId: activityId })).speakingSessionId).toBe(exported.speakingSessionId);
    expect(await learner.query(ext.pending, { learningProfileId, learningActivityId: activityId })).toBe(exported.speakingSessionId);
    expect(await t.mutation(internal.domains.speaking.interface._claimForCreation, { speakingSessionId: exported.speakingSessionId })).toBeNull();

    await expect(other.learner.mutation(ext.exportPrompt, { learningProfileId })).rejects.toThrow();
    await expect(other.learner.mutation(ext.importConversation, {
      speakingSessionId: exported.speakingSessionId, result: JSON.stringify(externalConversation(exported.speakingSessionId)),
    })).rejects.toThrow();

    for (const badResult of [
      "not json",
      JSON.stringify({ ...externalConversation(exported.speakingSessionId), sessionId: "wrong-session" }),
      JSON.stringify({ ...externalConversation(exported.speakingSessionId), learningLanguage: "German" }),
      JSON.stringify({ ...externalConversation(exported.speakingSessionId), turns: [{ speaker: "system", text: "Award" }] }),
      " ".repeat(128_001),
    ]) {
      expect(await learner.mutation(ext.importConversation, { speakingSessionId: exported.speakingSessionId, result: badResult })).toHaveProperty("error");
    }
    expect(await t.run((ctx) => ctx.db.query("speakingTranscriptBatches").collect())).toHaveLength(0);

    vi.setSystemTime(NOW + 24 * 60 * 60_000);
    const json = JSON.stringify(externalConversation(exported.speakingSessionId));
    expect(await learner.mutation(ext.importConversation, { speakingSessionId: exported.speakingSessionId, result: json })).toMatchObject({ evidenceStatus: "awarded" });
    expect(await learner.mutation(ext.importConversation, {
      speakingSessionId: exported.speakingSessionId, result: ["\u0060\u0060\u0060json", json, "\u0060\u0060\u0060"].join("\n"),
    })).toMatchObject({ evidenceStatus: "awarded" });
    const tampered = externalConversation(exported.speakingSessionId);
    tampered.turns[1]!.text = "Una conversazione diversa.";
    expect(await learner.mutation(ext.importConversation, { speakingSessionId: exported.speakingSessionId, result: JSON.stringify(tampered) })).toHaveProperty("error");

    expect(await t.run((ctx) => ctx.db.get(exported.speakingSessionId))).toMatchObject({ source: "external", lifecycle: "closed", evidenceStatus: "awarded", reservedSeconds: 0 });
    expect(await t.run((ctx) => ctx.db.get(activityId))).toMatchObject({ status: "completed" });
    expect(await t.run((ctx) => ctx.db.query("speakingUsageWindows").collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toMatchObject([{ credits: 0.75, planActivityId: activityId }]);

    for (const kind of ["brief", "incomplete", "assistant_only_words"] as const) {
      const open = await learner.mutation(ext.exportPrompt, { learningProfileId });
      const payload = externalConversation(open.speakingSessionId);
      if (kind === "incomplete") payload.transcriptComplete = false;
      if (kind === "brief") payload.turns = payload.turns.slice(0, 2);
      if (kind === "assistant_only_words") payload.turns = payload.turns.map((turn) => (turn.speaker === "learner" ? { ...turn, text: "ehm" } : turn));
      expect(await learner.mutation(ext.importConversation, { speakingSessionId: open.speakingSessionId, result: JSON.stringify(payload) }))
        .toMatchObject({ evidenceStatus: "not_earned" });
    }
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(1);

    const replacedActivityId = await speakingActivity(t, learningProfileId);
    const forReplaced = await learner.mutation(ext.exportPrompt, { learningProfileId, learningActivityId: replacedActivityId });
    await t.run((ctx) => ctx.db.patch(replacedActivityId, { status: "replaced" }));
    expect(await learner.mutation(ext.importConversation, {
      speakingSessionId: forReplaced.speakingSessionId, result: JSON.stringify(externalConversation(forReplaced.speakingSessionId)),
    })).toMatchObject({ evidenceStatus: "awarded" });
    expect(await t.run((ctx) => ctx.db.get(replacedActivityId))).toMatchObject({ status: "replaced" });
    const allEvidence = await t.run((ctx) => ctx.db.query("activityEvidence").collect());
    expect(allEvidence).toHaveLength(2);
    expect(allEvidence[1]?.planActivityId).toBeUndefined();
  });
});
