import { ConvexError, v } from "convex/values";
import { mutation, query } from "../../_generated/server";
import {
  readingStatusValidator,
} from "../../schemaValidators";
import { maybeUserId } from "../identity/interface";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "../learning_profile/interface";
import { completeReadingLearningActivity } from "../learning_plan/evidence";
import { emitSuccess } from "../../platform/observability/wide_events";
import { readingProgressChange } from "./progress";
import { learnerDay } from "../learning_profile/clock";
import {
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
  // Installed apps still send localDate; the server uses the learner day.
  args: { learningProfileId: v.id("learningProfiles"), localDate: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(ctx, args.learningProfileId);
    if (learningProfile.setupStatus !== "completed") {
      return { unreadCount: 0, hasStale: false };
    }
    const unread = await unreadReadings(ctx, learningProfile._id);
    const { localDate } = learnerDay(learningProfile);
    return {
      unreadCount: unread.length,
      hasStale: unread.some((item) => item.generatedForDate < localDate),
    };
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
  updateProgress,
  setStatus,
  restoreFromArchive,
  updateTitle,
  toggleBookmark,
  softDelete,
  undoDelete,
};
