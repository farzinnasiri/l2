import { FEATURES } from "../../../src/constants/features";
import { learningContentLevel } from "../../../src/domains/learning-profile/proficiency";
import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "../../_generated/server";
import {
  readingMetadataValidator,
  readingParagraphValidator,
  readingSourceValidator,
  readingStatusValidator,
} from "../../schemaValidators";
import { maybeUserId } from "../identity/interface";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "../learning_profile/interface";
import { READING_CONFIG } from "../../../src/domains/reading/config";
import { decideDailyDelivery } from "../../../src/domains/reading/delivery-policy";
import { completeReadingLearningActivity } from "../learning_plan/evidence";
import { emitSuccess } from "../../platform/observability/wide_events";
import { readingProgressChange } from "./progress";
import { resolveCoachEntitlement } from "../coach_access/policy";
import { desiredLanguageSelfForCompletedProfile } from "../learning_profile/desired_language_self";
import {
  currentDailyDeliveryState,
  insertDailyReading,
  localDateString,
  READING_LIST_LIMIT,
  requireOwnedReading,
  unreadReadings,
} from "./repository";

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
  sources: v.optional(v.array(readingSourceValidator)),
  paragraphs: v.array(readingParagraphValidator),
  generatedForDate: v.string(),
  meta: v.optional(readingMetadataValidator),
});


const list = query({
  args: { learningProfileId: v.id("learningProfiles"), filter: v.optional(filterValidator) },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const filter = args.filter ?? "all";
    if (filter === "unread") return unreadReadings(ctx, learningProfile._id);
    if (filter === "imports") {
      const items = await ctx.db
        .query("digestItems")
        .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
        )
        .order("desc")
        .take(READING_LIST_LIMIT);
      return items.filter((item) => item.origin === "imported");
    }
    if (filter === "bookmarked") {
      return await ctx.db
        .query("digestItems")
        .withIndex("by_profile_and_isDeleted_and_isBookmarked_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false).eq("isBookmarked", true),
        )
        .order("desc")
        .take(READING_LIST_LIMIT);
    }
    if (filter === "archived") {
      return await ctx.db
        .query("digestItems")
        .withIndex("by_learningProfileId_and_isDeleted_and_status_and_completedAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false).eq("status", "complete"),
        )
        .order("desc")
        .take(READING_LIST_LIMIT);
    }
    return await ctx.db
      .query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
      )
      .order("desc")
      .take(READING_LIST_LIMIT);
  },
});

const get = query({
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

const unreadCount = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return (await unreadReadings(ctx, learningProfile._id)).length;
  },
});

const navigationStatus = query({
  args: { learningProfileId: v.id("learningProfiles"), localDate: v.string() },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(ctx, args.learningProfileId);
    if (learningProfile.setupStatus !== "completed") {
      return { unreadCount: 0, hasStale: false };
    }
    const unread = await unreadReadings(ctx, learningProfile._id);
    return {
      unreadCount: unread.length,
      hasStale: unread.some((item) => item.generatedForDate < args.localDate),
    };
  },
});

const generationStatus = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const user = await ctx.db.get(userId);
    const state = await currentDailyDeliveryState(ctx, learningProfile._id, user?.timezoneOffsetMinutes);
    const unreadCount = state.unread.length;

    if (!FEATURES.DAILY_DELIVERY_ENABLED) {
      return {
        shouldGenerate: false,
        reason: "Daily Delivery is disabled.",
        hasStale: state.hasStale,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }

    if (unreadCount >= READING_CONFIG.maxUnfinishedItems) {
      return {
        shouldGenerate: false,
        reason: `You have ${unreadCount} unread items. Read some first!`,
        hasStale: state.hasStale,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }
    const dailyAllocation = READING_CONFIG.dailyItemsByLevel[learningContentLevel(learningProfile.proficiency ?? 3)];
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

const prepareGeneration = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    date: v.optional(v.string()),
    requestedCount: v.optional(v.number()),
    claimKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!FEATURES.DAILY_DELIVERY_ENABLED) {
      return { shouldGenerate: false as const, reason: "daily_delivery_disabled" };
    }
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile) return { shouldGenerate: false as const, reason: "profile_missing" };
    const user = await ctx.db.get(learningProfile.userId);
    if (!user) return { shouldGenerate: false as const, reason: "user_missing" };

    const date = args.date ?? localDateString(user.timezoneOffsetMinutes);
    const claimDate = args.claimKey ? `${date}:${args.claimKey}` : date;
    const existingLog = await ctx.db
      .query("digestLogs")
      .withIndex("by_learningProfileId_and_date", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("date", claimDate),
      )
      .unique();
    const runningClaimIsFresh = existingLog?.status === "running"
      && Date.now() - existingLog.triggeredAt < READING_CONFIG.generationLeaseMs;
    if (existingLog?.status === "complete") {
      return {
        shouldGenerate: false as const,
        reason: "already_claimed",
        generatedCount: existingLog.generatedCount,
        generatedItemIds: existingLog.generatedItemIds,
      };
    }
    if (runningClaimIsFresh) {
      return { shouldGenerate: false as const, reason: "already_claimed" };
    }
    if (existingLog && !existingLog.status && existingLog.generatedCount > 0) {
      return { shouldGenerate: false as const, reason: "already_generated" };
    }
    const attemptCount = existingLog?.attemptCount ?? 0;
    if (attemptCount >= READING_CONFIG.maxGenerationAttempts) {
      return { shouldGenerate: false as const, reason: "attempts_exhausted" };
    }

    const unfinished = await unreadReadings(ctx, learningProfile._id);
    const eligibility = decideDailyDelivery({
      onboardingCompleted: learningProfile.setupStatus === "completed",
      hasLearningProfile: learningProfile.proficiency !== undefined && learningProfile.persona !== undefined,
      proficiencyLevel: learningProfile.proficiency ?? 3,
      unfinishedCount: args.requestedCount === undefined ? unfinished.length : 0,
    });
    if (eligibility.requestedCount === 0) {
      return { shouldGenerate: false as const, reason: eligibility.reason };
    }
    const requestedCount = args.requestedCount === undefined
      ? eligibility.requestedCount
      : Math.min(
          Math.max(0, Math.floor(args.requestedCount)),
          READING_CONFIG.maxUnfinishedItems,
        );
    if (requestedCount === 0) {
      return { shouldGenerate: false as const, reason: "backlog_full" };
    }

    const [recentItems, terms] = await Promise.all([
      ctx.db
        .query("digestItems")
        .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
        )
        .order("desc")
        .take(12),
      ctx.db
        .query("terms")
        .withIndex("by_learningProfileId_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .order("desc")
        .take(60),
    ]);
    const now = Date.now();
    const entitlement = await resolveCoachEntitlement(ctx, user._id);
    if (existingLog) {
      await ctx.db.patch(existingLog._id, {
        status: "running",
        requestedCount,
        attemptCount: attemptCount + 1,
        error: undefined,
        triggeredAt: now,
      });
    } else {
      await ctx.db.insert("digestLogs", {
        learningProfileId: learningProfile._id,
        date: claimDate,
        generatedCount: 0,
        requestedCount,
        attemptCount: 1,
        status: "running",
        triggeredAt: now,
      });
    }

    return {
      shouldGenerate: true as const,
      userId: learningProfile.userId,
      date,
      claimDate,
      attemptCount: attemptCount + 1,
      count: requestedCount,
      allowsBacklogOverflow: args.requestedCount !== undefined,
      vocabularySeeds: terms
        .filter((term) => !term.isArchived)
        .map((term) => term.term),
      recentTopics: recentItems.map((item) => item.topic),
      recentInterestIds: recentItems.flatMap((item) => {
        const id = item.meta?.contentFocusId ?? item.meta?.ideaDomainId;
        return id ? [id] : [];
      }),
      profile: {
        learningLanguage: learningProfile.language,
        proficiencyLevel: learningProfile.proficiency!,
        interestAreas: learningProfile.domains ?? [],
        interests: learningProfile.interests ?? [],
        coachStyle: learningProfile.persona!,
        desiredLanguageSelf: desiredLanguageSelfForCompletedProfile(learningProfile),
        accessPlanKey: entitlement.planKey,
      },
    };
  },
});

const completeGeneration = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    date: v.string(),
    claimDate: v.optional(v.string()),
    attemptCount: v.number(),
    allowsBacklogOverflow: v.optional(v.boolean()),
    items: v.array(generatedContentInputValidator),
  },
  handler: async (ctx, args) => {
    const log = await ctx.db
      .query("digestLogs")
      .withIndex("by_learningProfileId_and_date", (q) =>
        q
          .eq("learningProfileId", args.learningProfileId)
          .eq("date", args.claimDate ?? args.date),
      )
      .unique();
    if (!log || log.status !== "running" || log.attemptCount !== args.attemptCount) return [];
    const unfinished = await unreadReadings(ctx, args.learningProfileId);
    const availableSlots = args.allowsBacklogOverflow
      ? args.items.length
      : Math.max(0, READING_CONFIG.maxUnfinishedItems - unfinished.length);
    const count = Math.min(args.items.length, log.requestedCount ?? args.items.length, availableSlots);
    const saved = [];
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile) return [];
    for (const item of args.items.slice(0, count)) {
      const doc = await insertDailyReading(ctx, learningProfile._id, item);
      if (doc) saved.push(doc);
    }
    await ctx.db.patch(log._id, {
      status: "complete",
      generatedCount: saved.length,
      generatedItemIds: saved.map((reading) => reading._id),
      completedAt: Date.now(),
      error: undefined,
    });
    return saved;
  },
});

const failGeneration = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    date: v.string(),
    claimDate: v.optional(v.string()),
    attemptCount: v.number(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const log = await ctx.db
      .query("digestLogs")
      .withIndex("by_learningProfileId_and_date", (q) =>
        q
          .eq("learningProfileId", args.learningProfileId)
          .eq("date", args.claimDate ?? args.date),
      )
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

const updateProgress = mutation({
  args: {
    id: v.id("digestItems"),
    progress: v.number(),
    currentSentenceIndex: v.number(),
    learningActivityId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args) => {
    const { reading: item, userId } = await requireOwnedReading(ctx, args.id);
    const now = Date.now();
    const change = readingProgressChange(item, args, now);
    if (change.kind === "unchanged") return null;

    await ctx.db.patch(args.id, change.patch);
    if (change.completedNow) {
      await completeReadingLearningActivity(ctx, {
        userId,
        learningProfileId: item.learningProfileId,
        readingId: item._id,
        activityId: args.learningActivityId,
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

const setStatus = mutation({
  args: { id: v.id("digestItems"), status: readingStatusValidator },
  handler: async (ctx, args) => {
    const { reading: item } = await requireOwnedReading(ctx, args.id);
    await ctx.db.patch(args.id, {
      status: args.status,
      completedAt: args.status === "complete" ? Date.now() : item.completedAt,
    });
    return null;
  },
});

const restoreFromArchive = mutation({
  args: { id: v.id("digestItems") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { reading: item, userId } = await requireOwnedReading(ctx, args.id);
    await ctx.db.patch(args.id, {
      status: "unread",
      readProgress: 0,
      currentSentenceIndex: 0,
      lastReadAt: null,
      completedAt: null,
    });
    await emitSuccess(ctx, "reading_restore", String(userId), {
      "content.id": String(item._id),
      "content.origin": item.origin ?? "daily",
    });
    return null;
  },
});

const updateTitle = mutation({
  args: { id: v.id("digestItems"), title: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireOwnedReading(ctx, args.id);
    const title = args.title.trim();
    if (!title || title.length > 160) throw new ConvexError("Title must be between 1 and 160 characters");
    await ctx.db.patch(args.id, { title });
    await emitSuccess(ctx, "reading_title_update", String(userId), {
      "content.id": String(args.id),
    });
    return null;
  },
});

const toggleBookmark = mutation({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const { reading: item, userId } = await requireOwnedReading(ctx, args.id);
    const isBookmarked = !item.isBookmarked;
    await ctx.db.patch(args.id, { isBookmarked });
    await emitSuccess(ctx, "reading_bookmark_change", String(userId), {
      "content.id": String(args.id),
      "content.bookmarked": isBookmarked,
    });
    return isBookmarked;
  },
});

const softDelete = mutation({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const { reading: item, userId } = await requireOwnedReading(ctx, args.id);
    await ctx.db.patch(args.id, { isDeleted: true });
    await emitSuccess(ctx, "reading_delete", String(userId), {
      "content.id": String(args.id),
      "content.origin": item.origin ?? "daily",
    });
    return null;
  },
});

const undoDelete = mutation({
  args: { id: v.id("digestItems") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { reading: item, userId } = await requireOwnedReading(ctx, args.id);
    if (!item.isDeleted) return null;
    await ctx.db.patch(args.id, { isDeleted: false });
    await emitSuccess(ctx, "reading_delete_undo", String(userId), {
      "content.id": String(args.id),
      "content.origin": item.origin ?? "daily",
    });
    return null;
  },
});

export {
  list,
  get,
  unreadCount,
  navigationStatus,
  generationStatus,
  prepareGeneration,
  completeGeneration,
  failGeneration,
  updateProgress,
  setStatus,
  restoreFromArchive,
  updateTitle,
  toggleBookmark,
  softDelete,
  undoDelete,
};
