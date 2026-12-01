import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import type { MutationCtx } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import {
  readingLabNewsSourceValidator,
  readingLabOrientationValidator,
  readingLabRequestValidator,
  readingComprehensionEstimateValidator,
  readingLabScenarioValidator,
  readingLabStatusValidator,
  readingParagraphValidator,
} from "../../schemaValidators";
import { maybeUserId } from "../identity/interface";
import { completeLearningActivity } from "../learning_plan/evidence";
import { emitSuccess } from "../../platform/observability/wide_events";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "../learning_profile/interface";
import { markCoachResultPersisted } from "../coach_access/claims";
import { assertTimeZone, instantForLocal, localDateAt, nextLocalMidnight } from "../../platform/time/local_calendar";
import { coachSessionForGeneralConversation } from "../coaching/sessions";
import {
  readingLabWordStats,
  requireOwnedReadingLabSession,
} from "./lab_session";

const NEWS_DAILY_LIMIT = 3;
const LAB_STATUSES = ["queued", "planning", "drafting", "reviewing", "structuring", "ready", "failed"] as const;

function readingLabNewsTimeZone(timeZone: string | undefined) {
  try {
    return assertTimeZone(timeZone ?? "UTC");
  } catch {
    return "UTC";
  }
}

const newsCacheFields = {
  asOfDate: v.string(),
  sources: v.array(readingLabNewsSourceValidator),
  factsJson: v.string(),
};
const cachedNewsValidator = v.object(newsCacheFields);

export const getCachedNews = internalQuery({
  args: { cacheKey: v.string(), now: v.number() },
  returns: v.union(v.null(), cachedNewsValidator),
  handler: async (ctx, { cacheKey, now }) => {
    const entry = await ctx.db.query("newsEvidenceBundles")
      .withIndex("by_cacheKey", (q) => q.eq("cacheKey", cacheKey))
      .unique();
    if (!entry || entry.expiresAt <= now) return null;
    return { asOfDate: entry.asOfDate, sources: entry.sources, factsJson: entry.factsJson };
  },
});

export const cacheNews = internalMutation({
  args: {
    ...newsCacheFields,
    cacheKey: v.string(),
    language: v.string(),
    region: v.string(),
    topic: v.string(),
    policyVersion: v.number(),
    createdAt: v.number(),
    expiresAt: v.number(),
  },
  returns: cachedNewsValidator,
  handler: async (ctx, args) => {
    const entry = await ctx.db.query("newsEvidenceBundles")
      .withIndex("by_cacheKey", (q) => q.eq("cacheKey", args.cacheKey))
      .unique();
    if (!entry) {
      await ctx.db.insert("newsEvidenceBundles", args);
    } else if (entry.expiresAt <= Date.now()) {
      await ctx.db.replace(entry._id, args);
    } else {
      return { asOfDate: entry.asOfDate, sources: entry.sources, factsJson: entry.factsJson };
    }
    return { asOfDate: args.asOfDate, sources: args.sources, factsJson: args.factsJson };
  },
});

const READING_LAB_LIMITS = {
  listLimit: 20,
};

function comprehensionRecommendation(estimate: "main_idea" | "few_gaps" | "partial" | "mostly_lost") {
  return estimate === "partial" || estimate === "mostly_lost"
    ? "reread_with_support" as const
    : "continue" as const;
}

async function bindCanonicalCoachSession(
  ctx: MutationCtx,
  reading: Doc<"readingLabPieces">,
  now: number,
  required = true,
) {
  const canonical = await coachSessionForGeneralConversation(ctx, reading.sessionId);
  if (!canonical || canonical.learningProfileId !== reading.learningProfileId) {
    if (required) throw new ConvexError("Coach session not found");
    return null;
  }
  const latestReading = await ctx.db
    .query("readingLabPieces")
    .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", reading.sessionId))
    .order("desc")
    .first();
  await ctx.db.patch(canonical._id, {
    // The General Coach Session remains the stable conversation identity. Its
    // artifact pointer always follows the latest Reading Lab Session, so an
    // idempotent replay of an older request cannot rewind history.
    readingLabSessionId: latestReading?._id,
    historyVisible: latestReading?.status === "ready" ? true : canonical.historyVisible,
    updatedAt: now,
  });
  if (reading.coachSessionId !== canonical._id) {
    await ctx.db.patch(reading._id, { coachSessionId: canonical._id });
    if (reading.coachSessionId) {
      const legacy = await ctx.db.get(reading.coachSessionId);
      if (legacy?.mode === "reading_lab") await ctx.db.delete(legacy._id);
    }
  }
  return canonical;
}

const getForConversation = query({
  args: {
    generalConversationId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.generalConversationId);
    if (!session) throw new ConvexError("Session not found");
    const profile = await ctx.db.get(session.learningProfileId);
    if (!profile || profile.userId !== userId) throw new ConvexError("Session not found");

    return await ctx.db
      .query("readingLabPieces")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", args.generalConversationId))
      .order("desc")
      .first();
  },
});

const getSession = query({
  args: { id: v.id("readingLabPieces") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.id);
    return session;
  },
});

const listRecent = query({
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

const listReadySessions = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await ctx.db
      .query("readingLabPieces")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", "ready"))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

const markFailed = mutation({
  args: {
    id: v.id("readingLabPieces"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status === "ready" || session.status === "failed") throw new ConvexError("Reading generation is already finished");
    await ctx.db.patch(args.id, {
      status: "failed",
      error: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.id);
  },
});

const createPending = internalMutation({
  args: {
    generalConversationId: v.id("chatSessions"),
    request: readingLabRequestValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    retryIncomplete: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.generalConversationId);
    if (!session) throw new ConvexError("Session not found");
    const { learningProfile } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
    const existing = await ctx.db.query("readingLabPieces")
      .withIndex("by_sessionId_and_clientRequestId", (q) => q.eq("sessionId", args.generalConversationId).eq("clientRequestId", args.clientRequestId))
      .unique();
    if (existing) {
      const now = Date.now();
      const coachSession = await bindCanonicalCoachSession(ctx, existing, now);
      if (!coachSession) throw new ConvexError("Coach session not found");
      await ctx.db.patch(coachSession._id, {
        appointmentOccurrenceId: args.appointmentOccurrenceId,
        accessLeaseExpiresAt: args.accessLeaseExpiresAt,
        updatedAt: now,
      });
      if (args.retryIncomplete && existing.status !== "ready") {
        if (existing.request.topicSource === "news") {
          if (existing.status !== "failed") {
            await ctx.db.patch(existing._id, {
              status: "failed",
              error: "News generation was interrupted. Start a new news reading to try again.",
              updatedAt: now,
            });
          }
          return { session: await ctx.db.get(existing._id), created: false };
        }
        await ctx.db.patch(existing._id, {
          status: "queued",
          error: undefined,
          completedAt: null,
          updatedAt: now,
        });
        return { session: await ctx.db.get(existing._id), created: true };
      }
      return { session: await ctx.db.get(existing._id), created: false };
    }

    const now = Date.now();
    const request = { ...args.request };
    let newsLocalMidnight: number | undefined;
    if (request.topicSource === "news") {
      const schedule = learningProfile.budgetTimeZone ? null : await ctx.db.query("coachSchedules")
        .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id))
        .unique();
      const timeZone = readingLabNewsTimeZone(learningProfile.budgetTimeZone ?? schedule?.timeZone);
      const localDate = localDateAt(now, timeZone);
      const dayStart = instantForLocal(localDate, 0, timeZone);
      const attempts = await Promise.all(LAB_STATUSES.map((status) => ctx.db
        .query("readingLabPieces")
        .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q
          .eq("learningProfileId", session.learningProfileId)
          .eq("status", status)
          .gte("createdAt", dayStart))
        .filter((q) => q.eq(q.field("request.topicSource"), "news"))
        .take(NEWS_DAILY_LIMIT)));
      if (attempts.reduce((count, pieces) => count + pieces.length, 0) >= NEWS_DAILY_LIMIT) {
        throw new ConvexError("You've reached your daily limit of three news readings. Try a Reading Lab story or come back tomorrow.");
      }
      request.newsDate = localDate;
      newsLocalMidnight = nextLocalMidnight(now, timeZone);
    }
    const id = await ctx.db.insert("readingLabPieces", {
      learningProfileId: session.learningProfileId,
      sessionId: args.generalConversationId,
      clientRequestId: args.clientRequestId,
      status: "queued",
      request,
      readProgress: 0,
      masteryMissionId: args.learningActivityId,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const reading = await ctx.db.get(id);
    if (!reading) throw new ConvexError("Reading Lab session not found");
    const coachSession = await bindCanonicalCoachSession(ctx, reading, now);
    if (!coachSession) throw new ConvexError("Coach session not found");
    await ctx.db.patch(coachSession._id, {
      appointmentOccurrenceId: args.appointmentOccurrenceId,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      updatedAt: now,
    });
    return { session: await ctx.db.get(id), created: true, newsLocalMidnight };
  },
});

const markRead = mutation({
  args: { id: v.id("readingLabPieces") },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status !== "ready") throw new ConvexError("Reading is not ready");
    if (session.consumedAt) return { markedRead: false };

    const now = Date.now();
    await ctx.db.patch(args.id, {
      readProgress: 100,
      startedReadingAt: session.startedReadingAt ?? now,
      consumedAt: now,
      updatedAt: now,
    });
    await completeLearningActivity(ctx, {
      userId,
      learningProfileId: session.learningProfileId,
      activityId: session.masteryMissionId,
      family: "input",
      launchKind: "reading_lab",
      sourceKind: "reading_lab_session",
      sourceId: String(session._id),
      credits: session.request.length === "long" ? 5 : session.request.length === "medium" ? 4 : 3,
      occurredAt: now,
    });
    await emitSuccess(ctx, "reading_lab_consume", String(userId), {
      "reading.id": String(session._id),
      "reading.format": session.request.format,
      "reading.length": session.request.length,
      "reading.difficulty": session.request.difficulty,
    });
    return { markedRead: true };
  },
});

const startReading = mutation({
  args: { id: v.id("readingLabPieces") },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status !== "ready") throw new ConvexError("Reading is not ready");
    if (session.startedReadingAt) return { started: false };

    const now = Date.now();
    await ctx.db.patch(args.id, { startedReadingAt: now, updatedAt: now });
    await emitSuccess(ctx, "reading_lab_start_reading", String(userId), {
      "reading.id": String(session._id),
    });
    return { started: true };
  },
});

const recordComprehension = mutation({
  args: {
    id: v.id("readingLabPieces"),
    estimate: readingComprehensionEstimateValidator,
  },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status !== "ready" || !session.consumedAt) {
      throw new ConvexError("Finish the reading before reflecting on comprehension");
    }
    if (session.comprehensionEstimate === args.estimate && session.comprehensionRecordedAt) {
      return {
        estimate: args.estimate,
        recommendedAction: comprehensionRecommendation(args.estimate),
        recorded: false,
      };
    }
    const now = Date.now();
    await ctx.db.patch(args.id, {
      comprehensionEstimate: args.estimate,
      comprehensionRecordedAt: now,
      updatedAt: now,
    });
    await emitSuccess(ctx, "reading_lab_comprehension_reflect", String(userId), {
      "reading.id": String(session._id),
      "reading.comprehension_estimate": args.estimate,
      "reading.recommended_action": comprehensionRecommendation(args.estimate),
    });
    return {
      estimate: args.estimate,
      recommendedAction: comprehensionRecommendation(args.estimate),
      recorded: true,
    };
  },
});

const updateProgress = internalMutation({
  args: {
    id: v.id("readingLabPieces"),
    status: readingLabStatusValidator,
    scenario: v.optional(readingLabScenarioValidator),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status === "ready" || session.status === "failed") throw new ConvexError("Reading generation is already finished");
    const patch = {
      status: args.status,
      updatedAt: Date.now(),
      ...(args.scenario ? { scenario: args.scenario } : {}),
    };
    await ctx.db.patch(args.id, patch);
    return await ctx.db.get(args.id);
  },
});

const complete = internalMutation({
  args: {
    id: v.id("readingLabPieces"),
    title: v.string(),
    topic: v.string(),
    hook: v.string(),
    paragraphs: v.array(readingParagraphValidator),
    orientation: readingLabOrientationValidator,
    coachPrompt: v.string(),
    scenario: readingLabScenarioValidator,
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
    newsSources: v.optional(v.array(readingLabNewsSourceValidator)),
    newsAsOfDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status === "ready" || session.status === "failed") throw new ConvexError("Reading generation is already finished");

    if (session.request.topicSource === "news" && (
      !args.newsSources?.length || !args.newsAsOfDate || args.newsAsOfDate !== session.request.newsDate
    )) {
      throw new ConvexError("Verified news evidence is required to complete this reading.");
    }

    const stats = readingLabWordStats(args.paragraphs);
    const now = Date.now();
    await ctx.db.patch(args.id, {
      status: "ready",
      title: args.title,
      topic: args.topic,
      hook: args.hook,
      paragraphs: args.paragraphs,
      orientation: args.orientation,
      coachPrompt: args.coachPrompt,
      newsSources: args.newsSources,
      newsAsOfDate: args.newsAsOfDate,
      scenario: args.scenario,
      wordCount: stats.wordCount,
      estimatedReadTime: stats.estimatedReadTime,
      completedAt: now,
      updatedAt: now,
    });
    const historySession = await bindCanonicalCoachSession(ctx, session, now, false);
    if (historySession) {
      await ctx.db.patch(historySession._id, {
        historyVisible: true,
        updatedAt: now,
      });
    }
    await ctx.db.patch(session.sessionId, { updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["reading_lab_start"],
      accessKey: `reading-lab:${session.sessionId}:${session.clientRequestId ?? ""}`,
    });
    return await ctx.db.get(args.id);
  },
});

const fail = internalMutation({
  args: {
    id: v.id("readingLabPieces"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.id);
    if (session.status === "ready" || session.status === "failed") return session;
    await ctx.db.patch(args.id, {
      status: "failed",
      error: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.id);
  },
});

export {
  getForConversation,
  getSession,
  listRecent,
  listReadySessions,
  markFailed,
  createPending,
  markRead,
  startReading,
  recordComprehension,
  updateProgress,
  complete,
  fail,
};
