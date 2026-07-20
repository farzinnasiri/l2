import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import {
  readingLabRequestValidator,
  readingLabScenarioValidator,
  readingLabStatusValidator,
  contentParagraphValidator,
} from "./validators";
import { maybeUserId } from "./users";
import { completeLearningActivity } from "./domains/learning_plan/evidence";
import { emitSuccess } from "./lib/observability";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "./learningProfiles";
import { markCoachResultPersisted } from "./lib/coachAvailability/claims";

const READING_LAB_LIMITS = {
  listLimit: 20,
};

function wordStats(paragraphs: Array<{ sentences: Array<{ text: string }> }>) {
  let wordCount = 0;
  for (const paragraph of paragraphs) {
    for (const sentence of paragraph.sentences) {
      wordCount += sentence.text.split(/\s+/).filter(Boolean).length;
    }
  }
  return {
    wordCount,
    estimatedReadTime: Math.max(60, Math.ceil((wordCount / 120) * 60)),
  };
}

async function requireOwnedPiece(ctx: Parameters<typeof requireOwnedLearningProfile>[0], id: Id<"readingLabPieces">) {
  const piece = await ctx.db.get(id);
  if (!piece) throw new ConvexError("Reading not found");
  const { userId } = await requireOwnedLearningProfile(ctx, piece.learningProfileId);
  return { piece, userId };
}

export const getForSession = query({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new ConvexError("Session not found");
    const profile = await ctx.db.get(session.learningProfileId);
    if (!profile || profile.userId !== userId) throw new ConvexError("Session not found");

    return await ctx.db
      .query("readingLabPieces")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", args.sessionId))
      .order("desc")
      .first();
  },
});

export const listRecent = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await ctx.db
      .query("readingLabPieces")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", "ready"))
      .order("desc")
      .take(READING_LAB_LIMITS.listLimit);
  },
});

export const markFailed = mutation({
  args: {
    id: v.id("readingLabPieces"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const { piece } = await requireOwnedPiece(ctx, args.id);
    if (piece.status === "ready" || piece.status === "failed") throw new ConvexError("Reading generation is already finished");
    await ctx.db.patch(args.id, {
      status: "failed",
      error: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.id);
  },
});

export const createPending = internalMutation({
  args: {
    sessionId: v.id("chatSessions"),
    request: readingLabRequestValidator,
    masteryMissionId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    retryIncomplete: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new ConvexError("Session not found");
    await requireOwnedLearningProfile(ctx, session.learningProfileId);
    const existing = await ctx.db.query("readingLabPieces")
      .withIndex("by_sessionId_and_clientRequestId", (q) => q.eq("sessionId", args.sessionId).eq("clientRequestId", args.clientRequestId))
      .unique();
    if (existing) {
      if (args.retryIncomplete && existing.status !== "ready") {
        const now = Date.now();
        await ctx.db.patch(existing._id, {
          status: "queued",
          error: undefined,
          completedAt: null,
          updatedAt: now,
        });
        return { item: await ctx.db.get(existing._id), created: true };
      }
      return { item: existing, created: false };
    }

    const now = Date.now();
    const id = await ctx.db.insert("readingLabPieces", {
      learningProfileId: session.learningProfileId,
      sessionId: args.sessionId,
      clientRequestId: args.clientRequestId,
      status: "queued",
      request: args.request,
      readProgress: 0,
      masteryMissionId: args.masteryMissionId,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId: session.learningProfileId,
      mode: "reading_lab",
      historyVisible: false,
      legacyChatSessionId: args.sessionId,
      readingLabSessionId: id,
      appointmentOccurrenceId: args.appointmentOccurrenceId,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(id, { coachSessionId });
    return { item: await ctx.db.get(id), created: true };
  },
});

export const recordConsumption = mutation({
  args: {
    id: v.id("readingLabPieces"),
    progress: v.number(),
  },
  handler: async (ctx, args) => {
    const { piece, userId } = await requireOwnedPiece(ctx, args.id);
    if (piece.status !== "ready") throw new ConvexError("Reading is not ready");

    const now = Date.now();
    const progress = Math.max(piece.readProgress ?? 0, Math.min(100, Math.round(args.progress)));
    await ctx.db.patch(args.id, {
      readProgress: progress,
      startedReadingAt: piece.startedReadingAt ?? now,
      consumedAt: progress >= 100 ? piece.consumedAt ?? now : piece.consumedAt,
      updatedAt: now,
    });
    if (progress >= 100 && !piece.consumedAt) {
      await completeLearningActivity(ctx, {
        userId,
        learningProfileId: piece.learningProfileId,
        activityId: piece.masteryMissionId,
        sourceId: String(piece._id),
      });
      await emitSuccess(ctx, "reading_lab_consume", String(userId), {
        "reading.id": String(piece._id),
        "reading.format": piece.request.format,
        "reading.length": piece.request.length,
        "reading.difficulty": piece.request.difficulty,
      });
    }
    return { progress };
  },
});

export const updateProgress = internalMutation({
  args: {
    id: v.id("readingLabPieces"),
    status: readingLabStatusValidator,
    scenario: v.optional(readingLabScenarioValidator),
  },
  handler: async (ctx, args) => {
    const { piece } = await requireOwnedPiece(ctx, args.id);
    if (piece.status === "ready" || piece.status === "failed") throw new ConvexError("Reading generation is already finished");
    const patch = {
      status: args.status,
      updatedAt: Date.now(),
      ...(args.scenario ? { scenario: args.scenario } : {}),
    };
    await ctx.db.patch(args.id, patch);
    return await ctx.db.get(args.id);
  },
});

export const complete = internalMutation({
  args: {
    id: v.id("readingLabPieces"),
    title: v.string(),
    topic: v.string(),
    hook: v.string(),
    paragraphs: v.array(contentParagraphValidator),
    coachPrompt: v.string(),
    scenario: readingLabScenarioValidator,
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { piece } = await requireOwnedPiece(ctx, args.id);
    if (piece.status === "ready" || piece.status === "failed") throw new ConvexError("Reading generation is already finished");

    const stats = wordStats(args.paragraphs);
    const now = Date.now();
    await ctx.db.patch(args.id, {
      status: "ready",
      title: args.title,
      topic: args.topic,
      hook: args.hook,
      paragraphs: args.paragraphs,
      coachPrompt: args.coachPrompt,
      scenario: args.scenario,
      wordCount: stats.wordCount,
      estimatedReadTime: stats.estimatedReadTime,
      completedAt: now,
      updatedAt: now,
    });
    if (piece.coachSessionId) {
      await ctx.db.patch(piece.coachSessionId, { historyVisible: true, updatedAt: now });
    }
    await ctx.db.patch(piece.sessionId, { updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: piece.learningProfileId,
      capabilities: ["reading_lab_start"],
      accessKey: `reading-lab:${piece.sessionId}:${piece.clientRequestId ?? ""}`,
    });
    return await ctx.db.get(args.id);
  },
});

export const fail = internalMutation({
  args: {
    id: v.id("readingLabPieces"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const { piece } = await requireOwnedPiece(ctx, args.id);
    if (piece.status === "ready" || piece.status === "failed") return piece;
    await ctx.db.patch(args.id, {
      status: "failed",
      error: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.id);
  },
});
