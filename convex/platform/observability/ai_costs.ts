import { v, type Infer } from "convex/values";
import { internalMutation, type MutationCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";

export const aiCostEntryValidator = v.object({
  actorId: v.string(),
  feature: v.string(),
  sessionId: v.optional(v.string()),
  operation: v.string(),
  provider: v.string(),
  model: v.string(),
  inputTokens: v.number(),
  cachedInputTokens: v.number(),
  outputTokens: v.number(),
  reasoningTokens: v.number(),
  costUsd: v.optional(v.number()),
  costSource: v.optional(v.union(v.literal("provider"), v.literal("estimate"))),
  failed: v.boolean(),
  latencyMs: v.number(),
  createdAt: v.optional(v.number()),
});

export type AiCostEntry = Infer<typeof aiCostEntryValidator>;

type CostOwner = {
  userId?: Id<"users">;
  learningProfileId?: Id<"learningProfiles">;
  conversation?: Doc<"chatSessions">;
  speakingSessionId?: Id<"speakingSessions">;
};

async function conversationOf(ctx: MutationCtx, sessionId: string) {
  const chatSessionId = ctx.db.normalizeId("chatSessions", sessionId);
  if (chatSessionId) return await ctx.db.get(chatSessionId);
  const roleplayId = ctx.db.normalizeId("roleplaySessions", sessionId);
  const sceneId = ctx.db.normalizeId("sceneDescriptionSessions", sessionId);
  const guidedId = ctx.db.normalizeId("guidedLearningSessions", sessionId);
  const readingId = ctx.db.normalizeId("readingLabPieces", sessionId);
  const activityConversationId = roleplayId ? (await ctx.db.get(roleplayId))?.chatSessionId
    : sceneId ? (await ctx.db.get(sceneId))?.chatSessionId
    : guidedId ? (await ctx.db.get(guidedId))?.chatSessionId
    : readingId ? (await ctx.db.get(readingId))?.sessionId
    : undefined;
  return activityConversationId ? await ctx.db.get(activityConversationId) : null;
}

async function ownerOfProfile(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">) {
  const profile = await ctx.db.get(learningProfileId);
  return profile ? { userId: profile.userId, learningProfileId: profile._id } : {};
}

async function costOwner(ctx: MutationCtx, actorId: string, sessionId?: string): Promise<CostOwner> {
  if (sessionId) {
    const conversation = await conversationOf(ctx, sessionId);
    if (conversation) return { ...await ownerOfProfile(ctx, conversation.learningProfileId), conversation };
    const speakingSessionId = ctx.db.normalizeId("speakingSessions", sessionId);
    const speaking = speakingSessionId ? await ctx.db.get(speakingSessionId) : null;
    if (speaking) return { userId: speaking.userId, learningProfileId: speaking.learningProfileId, speakingSessionId: speaking._id };
  }
  const learningProfileId = ctx.db.normalizeId("learningProfiles", actorId);
  if (learningProfileId) return await ownerOfProfile(ctx, learningProfileId);
  const userId = ctx.db.normalizeId("users", actorId);
  return userId && await ctx.db.get(userId) ? { userId } : {};
}

function bucketOf(owner: CostOwner, feature: string) {
  if (owner.conversation) return { bucket: `chat:${owner.conversation._id}`, kind: "conversation" as const, chatSessionId: owner.conversation._id };
  if (owner.speakingSessionId) return { bucket: `speaking:${owner.speakingSessionId}`, kind: "speaking" as const, speakingSessionId: owner.speakingSessionId };
  return { bucket: `feature:${feature}`, kind: "other" as const };
}

/** One ledger row per AI call, and a running total for the conversation (or feature) it belongs to. */
export async function recordAiCost(ctx: MutationCtx, entry: AiCostEntry) {
  const owner = await costOwner(ctx, entry.actorId, entry.sessionId);
  const { bucket, kind, ...bucketSession } = bucketOf(owner, entry.feature);
  const createdAt = entry.createdAt ?? Date.now();
  const costSource = entry.costUsd === undefined ? "unpriced" : entry.costSource ?? "provider";
  const costUsd = entry.costUsd ?? 0;
  await ctx.db.insert("aiGenerationCosts", {
    userId: owner.userId,
    learningProfileId: owner.learningProfileId,
    bucket,
    feature: entry.feature,
    sessionId: entry.sessionId,
    operation: entry.operation,
    provider: entry.provider,
    model: entry.model,
    inputTokens: entry.inputTokens,
    cachedInputTokens: entry.cachedInputTokens,
    outputTokens: entry.outputTokens,
    reasoningTokens: entry.reasoningTokens,
    costUsd: entry.costUsd,
    costSource,
    failed: entry.failed,
    latencyMs: entry.latencyMs,
    createdAt,
  });
  const total = await ctx.db
    .query("aiCostBuckets")
    .withIndex("by_userId_and_bucket", (q) => q.eq("userId", owner.userId).eq("bucket", bucket))
    .unique();
  const unpriced = costSource === "unpriced" ? 1 : 0;
  if (!total) {
    await ctx.db.insert("aiCostBuckets", {
      userId: owner.userId,
      bucket,
      kind,
      ...bucketSession,
      featureCosts: { [entry.feature]: costUsd },
      costUsd,
      calls: 1,
      unpricedCalls: unpriced,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      firstAt: createdAt,
      lastAt: createdAt,
    });
    return;
  }
  await ctx.db.patch(total._id, {
    featureCosts: { ...total.featureCosts, [entry.feature]: (total.featureCosts[entry.feature] ?? 0) + costUsd },
    costUsd: total.costUsd + costUsd,
    calls: total.calls + 1,
    unpricedCalls: total.unpricedCalls + unpriced,
    inputTokens: total.inputTokens + entry.inputTokens,
    outputTokens: total.outputTokens + entry.outputTokens,
    firstAt: Math.min(total.firstAt, createdAt),
    lastAt: Math.max(total.lastAt, createdAt),
  });
}

export function speakingCostEntry(
  session: Pick<Doc<"speakingSessions">, "_id" | "userId">,
  usage: Pick<Doc<"speakingBackendUsage">, "model" | "inputTokens" | "cachedInputTokens" | "outputTokens" | "reasoningTokens" | "estimatedCostUsd" | "outcome" | "createdAt">,
): AiCostEntry {
  return {
    actorId: String(session.userId),
    feature: "speaking_delegated_response",
    sessionId: String(session._id),
    operation: "speaking_delegated_response",
    provider: "openai",
    model: usage.model,
    inputTokens: usage.inputTokens,
    cachedInputTokens: usage.cachedInputTokens,
    outputTokens: usage.outputTokens,
    reasoningTokens: usage.reasoningTokens,
    costUsd: usage.estimatedCostUsd,
    costSource: "estimate",
    failed: usage.outcome === "failed",
    latencyMs: 0,
    createdAt: usage.createdAt,
  };
}

export const record = internalMutation({
  args: { entries: v.array(aiCostEntryValidator) },
  returns: v.null(),
  handler: async (ctx, args) => {
    for (const entry of args.entries) await recordAiCost(ctx, entry);
    return null;
  },
});
