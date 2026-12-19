import { createTestAccount, seedTestAccount } from "../testing/account.fixture";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import type { AiCostEntry } from "./ai_costs";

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

describe("AI cost ledger", () => {
  it("attributes session and feature costs without charging other learners or counting unknown prices as paid", async () => {
    const { t, learner, learningProfileId, userId } = await createTestAccount({ now: NOW, seedEntitlement: false });
    const other = await seedTestAccount(t, { subject: "other", now: NOW, seedEntitlement: false });
    const sessionId = await t.run((ctx) => ctx.db.insert("chatSessions", {
      learningProfileId, turnCount: 1, createdAt: NOW, updatedAt: NOW,
    }));
    await t.mutation(internal.platform.observability.ai_costs.record, {
      entries: [
        entry({ actorId: learningProfileId, sessionId }),
        entry({ sessionId, feature: "conversation_recall_index", costUsd: 0.0005 }),
        entry({ actorId: learningProfileId, feature: "translation", costUsd: 0.001 }),
        entry({ actorId: userId, feature: "translation", costUsd: undefined }),
        entry({ sessionId: "term-preparation:x:1" }),
      ],
    });

    const summary = api.domains.identity.usage_costs_interface.summary;
    const own = await learner.query(summary, {});
    expect(own.totalUsd).toBeCloseTo(0.0035, 6);
    expect(own).toMatchObject({
      calls: 4, unpricedCalls: 1, appTotalUsd: null,
      conversations: [{ calls: 2, costUsd: 0.0025 }],
      other: [{ calls: 2, costUsd: 0.001 }],
    });
    expect(await other.learner.query(summary, {})).toMatchObject({ calls: 0, totalUsd: 0, appTotalUsd: null });
  });
});
