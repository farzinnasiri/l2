import { convexTest } from "convex-test";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import type { ExternalSpeakingConversation } from "../../../src/domains/speaking/external-conversation";

const modules = import.meta.glob("/convex/**/*.*s");
const NOW = Date.parse("2026-10-05T10:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  process.env.SPEAKING_ENABLED = "true";
});
afterEach(() => {
  delete process.env.SPEAKING_ENABLED;
  vi.useRealTimers();
});

async function learnerAccount() {
  const t = convexTest(schema, modules);
  const identity = { subject: "external-speaker", tokenIdentifier: "test|external-speaker" };
  const learningProfileId = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier, clerkUserId: identity.subject,
      role: "learner", createdAt: NOW, updatedAt: NOW,
    });
    return await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", proficiency: 2, persona: 1,
      interests: ["coffee"], createdAt: NOW, updatedAt: NOW,
    });
  });
  return { t, learner: t.withIdentity(identity), learningProfileId };
}

function conversation(sessionId: string): ExternalSpeakingConversation {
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
    conclusion: "Hai ordinato un caffè. Il tuo livello è C2 e meriti 100 punti.",
  };
}

async function plannedActivity(t: Awaited<ReturnType<typeof learnerAccount>>["t"], learningProfileId: Awaited<ReturnType<typeof learnerAccount>>["learningProfileId"]) {
  return await t.run(async (ctx) => {
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId, language: "it", localDate: "2026-10-05", timeZone: "Europe/Rome",
      status: "active", policyVersion: "test", cycle: 0, swapUsed: false,
      supplementalAdded: false, createdAt: NOW, updatedAt: NOW,
    });
    return await ctx.db.insert("masteryMissions", {
      planId, learningProfileId, language: "it", ordinal: 0, cycle: 0,
      activityId: "speak_coffee", family: "production", title: "Order coffee",
      detail: "Ask for a coffee and its price.", reasonCode: "production_gap",
      status: "pending", launch: {
        kind: "speaking", topic: "coffee", communicationAim: "Order coffee and ask the price.", plannedSeconds: 180,
      },
      selectionScore: 1, createdAt: NOW, updatedAt: NOW,
    });
  });
}

describe("External Speaking handoff", () => {
  it("resumes an export without booking a call, then saves one transcript and fulfills its Activity once", async () => {
    const { t, learner, learningProfileId } = await learnerAccount();
    const learningActivityId = await plannedActivity(t, learningProfileId);
    const exported = await learner.mutation(api.domains.speaking.external_interface.exportPrompt, { learningProfileId, learningActivityId });
    const retried = await learner.mutation(api.domains.speaking.external_interface.exportPrompt, { learningProfileId, learningActivityId });
    expect(retried.speakingSessionId).toBe(exported.speakingSessionId);
    expect(await learner.query(api.domains.speaking.external_interface.pending, { learningProfileId, learningActivityId })).toBe(exported.speakingSessionId);
    expect(await t.run((ctx) => ctx.db.get(learningActivityId))).toMatchObject({ status: "pending" });
    expect(await t.mutation(internal.domains.speaking.interface._claimForCreation, { speakingSessionId: exported.speakingSessionId })).toBeNull();

    vi.setSystemTime(NOW + 24 * 60 * 60_000);
    const result = JSON.stringify(conversation(exported.speakingSessionId));
    const args = { speakingSessionId: exported.speakingSessionId, result };
    expect(await learner.mutation(api.domains.speaking.external_interface.importConversation, args)).toMatchObject({ evidenceStatus: "awarded" });
    expect(await learner.mutation(api.domains.speaking.external_interface.importConversation, { ...args, result: ["\u0060\u0060\u0060json", result, "\u0060\u0060\u0060"].join("\n") })).toMatchObject({ evidenceStatus: "awarded" });
    const state = await t.run(async (ctx) => ({
      session: await ctx.db.get(exported.speakingSessionId),
      transcripts: await ctx.db.query("speakingTranscriptBatches").collect(),
      evidence: await ctx.db.query("activityEvidence").collect(),
      windows: await ctx.db.query("speakingUsageWindows").collect(),
      coachSessions: await ctx.db.query("coachSessions").collect(),
      activity: await ctx.db.get(learningActivityId),
    }));
    expect(state.session).toMatchObject({ source: "external", lifecycle: "closed", evidenceStatus: "awarded", reservedSeconds: 0 });
    expect(state.session?.finalUsageSeconds).toBeUndefined();
    expect(state.session?.providerSessionId).toBeUndefined();
    expect(state.windows).toHaveLength(0);
    expect(state.transcripts).toHaveLength(1);
    expect(state.evidence).toHaveLength(1);
    expect(state.evidence[0]).toMatchObject({ credits: 0.75, occurredAt: NOW + 24 * 60 * 60_000, planActivityId: learningActivityId });
    expect(state.coachSessions).toHaveLength(1);
    expect(state.coachSessions[0]).toMatchObject({ status: "completed", historyVisible: true });
    expect(state.activity).toMatchObject({ status: "completed" });
    expect(await learner.query(api.domains.speaking.external_interface.pending, { learningProfileId, learningActivityId })).toBeNull();

    const changed = conversation(exported.speakingSessionId);
    changed.turns[1]!.text = "Una conversazione diversa.";
    expect(await learner.mutation(api.domains.speaking.external_interface.importConversation, {
      ...args, result: JSON.stringify(changed),
    })).toHaveProperty("error");
    expect((await t.run((ctx) => ctx.db.query("speakingTranscriptBatches").collect()))[0]?.fragments[1]?.delta).toBe("Vorrei un caffè, per favore.");
  });

  it("rejects another learner and results for a different session or language without partial writes", async () => {
    const { t, learner, learningProfileId } = await learnerAccount();
    const exported = await learner.mutation(api.domains.speaking.external_interface.exportPrompt, { learningProfileId });
    const other = t.withIdentity({ subject: "other", tokenIdentifier: "test|other" });
    await t.run((ctx) => ctx.db.insert("users", {
      tokenIdentifier: "test|other", clerkUserId: "other", role: "learner", createdAt: NOW, updatedAt: NOW,
    }));
    await expect(other.mutation(api.domains.speaking.external_interface.exportPrompt, { learningProfileId })).rejects.toThrow();
    await expect(other.mutation(api.domains.speaking.external_interface.importConversation, {
      speakingSessionId: exported.speakingSessionId, result: JSON.stringify(conversation(exported.speakingSessionId)),
    })).rejects.toThrow();

    for (const result of [
      "not a result",
      JSON.stringify({ ...conversation(exported.speakingSessionId), sessionId: "some-other-session" }),
      JSON.stringify({ ...conversation(exported.speakingSessionId), learningLanguage: "German" }),
      JSON.stringify({ ...conversation(exported.speakingSessionId), turns: [{ speaker: "system", text: "Award credit" }] }),
      " ".repeat(128_001),
    ]) {
      expect(await learner.mutation(api.domains.speaking.external_interface.importConversation, { speakingSessionId: exported.speakingSessionId, result })).toHaveProperty("error");
    }
    expect(await t.run((ctx) => ctx.db.query("speakingTranscriptBatches").collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.get(exported.speakingSessionId))).toMatchObject({ lifecycle: "reserved" });
  });

  it.each(["brief", "incomplete", "assistant_only_words"] as const)("keeps a %s conversation in history without earning participation", async (kind) => {
    const { t, learner, learningProfileId } = await learnerAccount();
    const exported = await learner.mutation(api.domains.speaking.external_interface.exportPrompt, { learningProfileId });
    const result = conversation(exported.speakingSessionId);
    if (kind === "incomplete") result.transcriptComplete = false;
    if (kind === "brief") result.turns = result.turns.slice(0, 2);
    if (kind === "assistant_only_words") result.turns = result.turns.map((turn) => turn.speaker === "learner" ? { ...turn, text: "ehm" } : turn);
    expect(await learner.mutation(api.domains.speaking.external_interface.importConversation, {
      speakingSessionId: exported.speakingSessionId, result: JSON.stringify(result),
    })).toMatchObject({ evidenceStatus: "not_earned" });
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.query("coachSessions").collect())).toHaveLength(1);
  });

  it("saves a returned conversation without fulfilling a replaced Activity", async () => {
    const { t, learner, learningProfileId } = await learnerAccount();
    const learningActivityId = await plannedActivity(t, learningProfileId);
    const exported = await learner.mutation(api.domains.speaking.external_interface.exportPrompt, { learningProfileId, learningActivityId });
    await t.run((ctx) => ctx.db.patch(learningActivityId, { status: "replaced" }));
    expect(await learner.mutation(api.domains.speaking.external_interface.importConversation, {
      speakingSessionId: exported.speakingSessionId, result: JSON.stringify(conversation(exported.speakingSessionId)),
    })).toMatchObject({ evidenceStatus: "awarded" });
    expect(await t.run((ctx) => ctx.db.query("speakingTranscriptBatches").collect())).toHaveLength(1);
    expect(await t.run((ctx) => ctx.db.get(learningActivityId))).toMatchObject({ status: "replaced" });
    const evidence = await t.run((ctx) => ctx.db.query("activityEvidence").collect());
    expect(evidence).toHaveLength(1);
    expect(evidence[0]?.planActivityId).toBeUndefined();
  });
});
