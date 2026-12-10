import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import type { AiCostEntry } from "./ai_costs";

const modules = import.meta.glob("/convex/**/*.*s");
const NOW = Date.parse("2026-12-10T10:00:00Z");

function entry(overrides: Partial<AiCostEntry>): AiCostEntry {
  return {
    actorId: "unknown",
    feature: "coaching",
    operation: "general_conversation",
    provider: "openrouter",
    model: "google/gemini-4-neon",
    inputTokens: 1000,
    cachedInputTokens: 0,
    outputTokens: 200,
    reasoningTokens: 0,
    costUsd: 0.002,
    failed: false,
    latencyMs: 900,
    createdAt: NOW,
    ...overrides,
  };
}

async function learner() {
  const t = convexTest(schema, modules);
  const identity = { subject: "cost-learner", tokenIdentifier: "test|cost-learner" };
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: NOW,
      updatedAt: NOW,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 1,
      persona: 1,
      interests: [],
      desiredLanguageSelf: { contexts: [], qualities: [] },
      budgetTimeZone: "Europe/Rome",
      createdAt: NOW,
      updatedAt: NOW,
    });
    const chatSessionId = await ctx.db.insert("chatSessions", {
      learningProfileId,
      turnCount: 1,
      createdAt: NOW,
      updatedAt: NOW,
    });
    await ctx.db.insert("chatMessages", {
      sessionId: chatSessionId,
      role: "user",
      content: "Ciao, come   stai?",
      sequence: 1,
      createdAt: NOW,
    });
    return { userId, learningProfileId, chatSessionId };
  });
  return { t, me: t.withIdentity(identity), ...ids };
}

describe("AI cost ledger", () => {
  it("adds every call in a conversation to that conversation and the rest to its feature", async () => {
    const { t, me, learningProfileId, chatSessionId, userId } = await learner();
    await t.mutation(internal.platform.observability.ai_costs.record, {
      entries: [
        entry({ actorId: String(learningProfileId), sessionId: String(chatSessionId), costUsd: 0.002 }),
        entry({ actorId: "unknown", sessionId: String(chatSessionId), feature: "conversation_recall_index", costUsd: 0.0005 }),
        entry({ actorId: String(learningProfileId), feature: "translation", costUsd: 0.001 }),
        entry({ actorId: String(userId), feature: "translation", costUsd: undefined }),
      ],
    });

    const summary = await me.query(api.domains.identity.usage_costs_interface.summary, {});
    expect(summary.totalUsd).toBeCloseTo(0.0035, 6);
    expect(summary.calls).toBe(4);
    expect(summary.unpricedCalls).toBe(1);
    expect(summary.conversations).toHaveLength(1);
    expect(summary.conversations[0]).toMatchObject({
      kind: "conversation",
      preview: "Ciao, come stai?",
      calls: 2,
      features: [
        { label: "Chat replies", costUsd: 0.002 },
        { label: "Remembering conversations", costUsd: 0.0005 },
      ],
    });
    expect(summary.other).toEqual([{ label: "Translations", costUsd: 0.001, calls: 2 }]);
    expect(summary.appTotalUsd).toBeNull();
  });

  it("keeps calls it cannot attribute out of every learner's totals", async () => {
    const { t, me } = await learner();
    await t.mutation(internal.platform.observability.ai_costs.record, {
      entries: [entry({ actorId: "unknown", sessionId: "term-preparation:x:1" })],
    });
    const summary = await me.query(api.domains.identity.usage_costs_interface.summary, {});
    expect(summary.totalUsd).toBe(0);
    const rows = await t.run(async (ctx) => await ctx.db.query("aiGenerationCosts").collect());
    expect(rows.map((row) => [row.userId, row.bucket])).toEqual([[undefined, "feature:coaching"]]);
  });
});
