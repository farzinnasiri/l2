import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import {
  contentMetaValidator,
  contentParagraphValidator,
  contentSourceValidator,
  contentStatusValidator,
} from "./validators";
import { maybeUserId } from "./users";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "./learningProfiles";
import { FEED_CONFIG } from "../src/constants/feed";
import { digestEligibility } from "../src/lib/digest-policy";
import { completeMasteryMission } from "./lib/mastery/evidence_adapters";
import { emitSuccess } from "./lib/observability";

const DIGEST_LIMITS = {
  listLimit: 100,
};

const filterValidator = v.union(
  v.literal("all"),
  v.literal("unread"),
  v.literal("imports"),
  v.literal("bookmarked"),
  v.literal("archived"),
);

const generatedContentInputValidator = v.object({
  title: v.string(),
  topic: v.string(),
  hook: v.optional(v.string()),
  medium: v.optional(v.string()),
  sources: v.optional(v.array(contentSourceValidator)),
  paragraphs: v.array(contentParagraphValidator),
  generatedForDate: v.string(),
  meta: v.optional(contentMetaValidator),
});

function localDateString(timezoneOffsetMinutes = 0, now = Date.now()) {
  const localTime = new Date(now - timezoneOffsetMinutes * 60_000);
  const year = localTime.getUTCFullYear();
  const month = String(localTime.getUTCMonth() + 1).padStart(2, "0");
  const day = String(localTime.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function wordStats(paragraphs: Array<{ sentences: Array<{ text: string }> }>) {
  let wordCount = 0;
  for (const paragraph of paragraphs) {
    for (const sentence of paragraph.sentences) {
      wordCount += sentence.text.split(/\s+/).filter(Boolean).length;
    }
  }
  return {
    wordCount,
    estimatedReadTime: Math.ceil((wordCount / 100) * 60 * 1.5),
  };
}

type DigestCtx = QueryCtx | MutationCtx;
type LearningProfileId = Id<"learningProfiles">;

async function requireOwnedContent(ctx: MutationCtx, id: Id<"digestItems">) {
  const item = await ctx.db.get(id);
  if (!item) throw new ConvexError("Content not found");
  const { userId } = await requireOwnedLearningProfile(ctx, item.learningProfileId);
  return { item, userId };
}

async function unreadItems(ctx: DigestCtx, learningProfileId: LearningProfileId) {
  const unread = await ctx.db
    .query("digestItems")
    .withIndex("by_learningProfileId_and_isDeleted_and_status_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("isDeleted", false).eq("status", "unread"),
    )
    .order("desc")
    .take(DIGEST_LIMITS.listLimit);
  const inProgress = await ctx.db
    .query("digestItems")
    .withIndex("by_learningProfileId_and_isDeleted_and_status_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("isDeleted", false).eq("status", "in_progress"),
    )
    .order("desc")
    .take(DIGEST_LIMITS.listLimit);
  return [...unread, ...inProgress]
    .filter((item) => item.origin !== "imported")
    .sort((a, b) => b.createdAt - a.createdAt);
}

async function currentGenerationState(
  ctx: DigestCtx,
  learningProfileId: LearningProfileId,
  timezoneOffsetMinutes = 0,
) {
  const today = localDateString(timezoneOffsetMinutes);
  const unread = await unreadItems(ctx, learningProfileId);
  const hasStale = unread.some((item) => item.generatedForDate < today);
  const log = await ctx.db
    .query("digestLogs")
    .withIndex("by_learningProfileId_and_date", (q) => q.eq("learningProfileId", learningProfileId).eq("date", today))
    .unique();
  return {
    today,
    unread,
    hasStale,
    generatedCount: log?.generatedCount ?? 0,
    log,
  };
}

async function insertGeneratedItem(
  ctx: MutationCtx,
  learningProfileId: LearningProfileId,
  input: {
    title: string;
    topic: string;
    hook?: string;
    medium?: string;
    sources?: Array<{ title: string; url: string; publisher?: string }>;
    paragraphs: Array<{ text: string; translation: string; sentences: Array<{ text: string; translation: string; index: number }>; index: number }>;
    generatedForDate: string;
    meta?: {
      pipelineVersion: "story_v1" | "daily_digest_v2";
      writerAgent: "storyteller" | "source_editor";
      storyLength: "short" | "medium" | "long";
      ideaDomainId: string;
      isExploration: boolean;
      vocabularySeeds: string[];
      entropyNonce: string;
    };
  },
) {
  const stats = wordStats(input.paragraphs);
  const id = await ctx.db.insert("digestItems", {
    learningProfileId,
    title: input.title,
    topic: input.topic,
    hook: input.hook,
    medium: input.medium,
    sources: input.sources,
    paragraphs: input.paragraphs,
    meta: input.meta,
    origin: "daily",
    wordCount: stats.wordCount,
    estimatedReadTime: stats.estimatedReadTime,
    status: "unread",
    readProgress: 0,
    currentSentenceIndex: 0,
    isBookmarked: false,
    isDeleted: false,
    generatedForDate: input.generatedForDate,
    lastReadAt: null,
    completedAt: null,
    createdAt: Date.now(),
  });
  return await ctx.db.get(id);
}

export const list = query({
  args: { learningProfileId: v.id("learningProfiles"), filter: v.optional(filterValidator) },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const filter = args.filter ?? "all";
    if (filter === "unread") return unreadItems(ctx, learningProfile._id);
    if (filter === "imports") {
      const items = await ctx.db
        .query("digestItems")
        .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
        )
        .order("desc")
        .take(DIGEST_LIMITS.listLimit);
      return items.filter((item) => item.origin === "imported");
    }
    if (filter === "bookmarked") {
      return await ctx.db
        .query("digestItems")
        .withIndex("by_profile_and_isDeleted_and_isBookmarked_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false).eq("isBookmarked", true),
        )
        .order("desc")
        .take(DIGEST_LIMITS.listLimit);
    }
    if (filter === "archived") {
      return await ctx.db
        .query("digestItems")
        .withIndex("by_learningProfileId_and_isDeleted_and_status_and_completedAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false).eq("status", "complete"),
        )
        .order("desc")
        .take(DIGEST_LIMITS.listLimit);
    }
    return await ctx.db
      .query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
      )
      .order("desc")
      .take(DIGEST_LIMITS.listLimit);
  },
});

export const get = query({
  args: { id: v.id("digestItems"), learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) return null;
    const item = await ctx.db.get(args.id);
    if (!item || item.learningProfileId !== args.learningProfileId) return null;
    return item;
  },
});

export const unreadCount = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return (await unreadItems(ctx, learningProfile._id)).length;
  },
});

export const navigationStatus = query({
  args: { learningProfileId: v.id("learningProfiles"), localDate: v.string() },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(ctx, args.learningProfileId);
    if (learningProfile.setupStatus !== "completed") {
      return { unreadCount: 0, hasStale: false };
    }
    const unread = await unreadItems(ctx, learningProfile._id);
    return {
      unreadCount: unread.length,
      hasStale: unread.some((item) => item.generatedForDate < args.localDate),
    };
  },
});

export const generationStatus = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const user = await ctx.db.get(userId);
    const state = await currentGenerationState(ctx, learningProfile._id, user?.timezoneOffsetMinutes);
    const unreadCount = state.unread.length;

    if (unreadCount >= FEED_CONFIG.maxUnfinishedItems) {
      return {
        shouldGenerate: false,
        reason: `You have ${unreadCount} unread items. Read some first!`,
        hasStale: state.hasStale,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }
    const dailyAllocation = FEED_CONFIG.dailyItemsByLevel[learningProfile.proficiency ?? 3];
    if (state.generatedCount >= dailyAllocation) {
      return {
        shouldGenerate: false,
        reason: "Daily content already generated.",
        hasStale: state.hasStale,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }
    return {
      shouldGenerate: true,
      reason: "There is room for fresh content.",
      hasStale: state.hasStale,
      unreadCount,
      generatedCount: state.generatedCount,
    };
  },
});

export const prepareGeneration = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    date: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile) return { shouldGenerate: false as const, reason: "profile_missing" };
    const user = await ctx.db.get(learningProfile.userId);
    if (!user) return { shouldGenerate: false as const, reason: "user_missing" };

    const date = args.date ?? localDateString(user.timezoneOffsetMinutes);
    const existingLog = await ctx.db
      .query("digestLogs")
      .withIndex("by_learningProfileId_and_date", (q) => q.eq("learningProfileId", learningProfile._id).eq("date", date))
      .unique();
    const runningClaimIsFresh = existingLog?.status === "running"
      && Date.now() - existingLog.triggeredAt < FEED_CONFIG.generationLeaseMs;
    if (existingLog?.status === "complete" || runningClaimIsFresh) {
      return { shouldGenerate: false as const, reason: "already_claimed" };
    }
    if (existingLog && !existingLog.status && existingLog.generatedCount > 0) {
      return { shouldGenerate: false as const, reason: "already_generated" };
    }
    const attemptCount = existingLog?.attemptCount ?? 0;
    if (attemptCount >= FEED_CONFIG.maxGenerationAttempts) {
      return { shouldGenerate: false as const, reason: "attempts_exhausted" };
    }

    const unfinished = await unreadItems(ctx, learningProfile._id);
    const eligibility = digestEligibility({
      onboardingCompleted: learningProfile.setupStatus === "completed",
      hasLearningProfile: !!learningProfile.proficiency && !!learningProfile.persona,
      proficiency: learningProfile.proficiency ?? 3,
      unfinishedCount: unfinished.length,
    });
    if (eligibility.requestedCount === 0) {
      return { shouldGenerate: false as const, reason: eligibility.reason };
    }

    const recentItems = await ctx.db
      .query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
      )
      .order("desc")
      .take(12);
    const now = Date.now();
    if (existingLog) {
      await ctx.db.patch(existingLog._id, {
        status: "running",
        requestedCount: eligibility.requestedCount,
        attemptCount: attemptCount + 1,
        error: undefined,
        triggeredAt: now,
      });
    } else {
      await ctx.db.insert("digestLogs", {
        learningProfileId: learningProfile._id,
        date,
        generatedCount: 0,
        requestedCount: eligibility.requestedCount,
        attemptCount: 1,
        status: "running",
        triggeredAt: now,
      });
    }

    return {
      shouldGenerate: true as const,
      userId: learningProfile.userId,
      date,
      attemptCount: attemptCount + 1,
      count: eligibility.requestedCount,
      recentTopics: recentItems.map((item) => item.topic),
      recentInterestIds: recentItems.flatMap((item) => {
        const id = item.meta?.contentFocusId ?? item.meta?.ideaDomainId;
        return id ? [id] : [];
      }),
      profile: {
        targetLanguage: learningProfile.language,
        proficiency: learningProfile.proficiency!,
        domains: learningProfile.domains ?? [],
        interests: learningProfile.interests ?? [],
        persona: learningProfile.persona!,
        learningGoals: learningProfile.learningGoals ?? [],
      },
    };
  },
});

export const completeGeneration = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    date: v.string(),
    attemptCount: v.number(),
    items: v.array(generatedContentInputValidator),
  },
  handler: async (ctx, args) => {
    const log = await ctx.db
      .query("digestLogs")
      .withIndex("by_learningProfileId_and_date", (q) => q.eq("learningProfileId", args.learningProfileId).eq("date", args.date))
      .unique();
    if (!log || log.status !== "running" || log.attemptCount !== args.attemptCount) return [];
    const unfinished = await unreadItems(ctx, args.learningProfileId);
    const availableSlots = Math.max(0, FEED_CONFIG.maxUnfinishedItems - unfinished.length);
    const count = Math.min(args.items.length, log.requestedCount ?? args.items.length, availableSlots);
    const saved = [];
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile) return [];
    for (const item of args.items.slice(0, count)) {
      const doc = await insertGeneratedItem(ctx, learningProfile._id, item);
      if (doc) saved.push(doc);
    }
    await ctx.db.patch(log._id, {
      status: "complete",
      generatedCount: saved.length,
      completedAt: Date.now(),
      error: undefined,
    });
    return saved;
  },
});

export const failGeneration = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    date: v.string(),
    attemptCount: v.number(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const log = await ctx.db
      .query("digestLogs")
      .withIndex("by_learningProfileId_and_date", (q) => q.eq("learningProfileId", args.learningProfileId).eq("date", args.date))
      .unique();
    if (log?.status === "running" && log.attemptCount === args.attemptCount) {
      await ctx.db.patch(log._id, {
        status: "failed",
        error: args.error.slice(0, 1000),
        completedAt: Date.now(),
      });
    }
    return null;
  },
});

export const updateProgress = mutation({
  args: {
    id: v.id("digestItems"),
    progress: v.number(),
    currentSentenceIndex: v.number(),
    masteryMissionId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args) => {
    const { item, userId } = await requireOwnedContent(ctx, args.id);
    const status = args.progress >= 100 ? "complete" : "in_progress";
    if (
      item.readProgress === args.progress
      && item.currentSentenceIndex === args.currentSentenceIndex
      && item.status === status
    ) {
      return null;
    }
    const now = Date.now();
    await ctx.db.patch(args.id, {
      readProgress: args.progress,
      currentSentenceIndex: args.currentSentenceIndex,
      lastReadAt: now,
      status,
      completedAt: args.progress >= 100 ? now : item.completedAt,
    });
    if (args.progress >= 100 && item.status !== "complete") {
      await completeMasteryMission(ctx, {
        userId,
        learningProfileId: item.learningProfileId,
        missionId: args.masteryMissionId,
        sourceId: String(item._id),
      });
      await emitSuccess(ctx, "content_read_complete", String(userId), {
        "content.id": String(item._id),
        "content.origin": item.origin ?? "daily",
        "content.progress": args.progress,
      });
    }
    return null;
  },
});

export const setStatus = mutation({
  args: { id: v.id("digestItems"), status: contentStatusValidator },
  handler: async (ctx, args) => {
    const { item } = await requireOwnedContent(ctx, args.id);
    await ctx.db.patch(args.id, {
      status: args.status,
      completedAt: args.status === "complete" ? Date.now() : item.completedAt,
    });
    return null;
  },
});

export const updateTitle = mutation({
  args: { id: v.id("digestItems"), title: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireOwnedContent(ctx, args.id);
    const title = args.title.trim();
    if (!title || title.length > 160) throw new ConvexError("Title must be between 1 and 160 characters");
    await ctx.db.patch(args.id, { title });
    await emitSuccess(ctx, "reading_title_update", String(userId), {
      "content.id": String(args.id),
    });
    return null;
  },
});

export const toggleBookmark = mutation({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const { item, userId } = await requireOwnedContent(ctx, args.id);
    const isBookmarked = !item.isBookmarked;
    await ctx.db.patch(args.id, { isBookmarked });
    await emitSuccess(ctx, "reading_bookmark_change", String(userId), {
      "content.id": String(args.id),
      "content.bookmarked": isBookmarked,
    });
    return isBookmarked;
  },
});

export const softDelete = mutation({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const { item, userId } = await requireOwnedContent(ctx, args.id);
    await ctx.db.patch(args.id, { isDeleted: true });
    await emitSuccess(ctx, "reading_delete", String(userId), {
      "content.id": String(args.id),
      "content.origin": item.origin ?? "daily",
    });
    return null;
  },
});
