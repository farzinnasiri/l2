import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  contentMetaValidator,
  contentParagraphValidator,
  contentStatusValidator,
  stealablePhraseValidator,
} from "./validators";
import { getOrCreateUserId, maybeUserId, requireUserId } from "./users";

const filterValidator = v.union(
  v.literal("all"),
  v.literal("unread"),
  v.literal("bookmarked"),
  v.literal("archived"),
);

function todayLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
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

export const list = query({
  args: { filter: v.optional(filterValidator) },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const items = await ctx.db
      .query("digestItems")
      .withIndex("by_userId_and_isDeleted_and_createdAt", (q) =>
        q.eq("userId", userId).eq("isDeleted", false),
      )
      .collect();

    const filter = args.filter ?? "all";
    const filtered = items.filter((item) => {
      if (filter === "unread") {
        return item.status === "unread" || item.status === "in_progress";
      }
      if (filter === "bookmarked") return item.isBookmarked;
      if (filter === "archived") return item.status === "complete";
      return true;
    });

    return filtered.sort((a, b) => {
      if (filter === "archived") {
        return (b.completedAt ?? 0) - (a.completedAt ?? 0);
      }
      return b.createdAt - a.createdAt;
    });
  },
});

export const get = query({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const item = await ctx.db.get(args.id);
    if (!item || item.userId !== userId) return null;
    return item;
  },
});

export const unreadCount = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return 0;
    const items = await ctx.db
      .query("digestItems")
      .withIndex("by_userId_and_isDeleted_and_createdAt", (q) =>
        q.eq("userId", userId).eq("isDeleted", false),
      )
      .collect();
    return items.filter((item) => item.status === "unread" || item.status === "in_progress").length;
  },
});

export const generationStatus = query({
  args: {
    maxUnreadBeforeBlock: v.number(),
    maxDailyItems: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    const today = todayLocalDateString();
    if (!userId) {
      return {
        shouldGenerate: false,
        reason: "Complete onboarding first.",
        hasStale: false,
        unreadCount: 0,
        generatedCount: 0,
      };
    }
    const items = await ctx.db
      .query("digestItems")
      .withIndex("by_userId_and_isDeleted_and_createdAt", (q) =>
        q.eq("userId", userId).eq("isDeleted", false),
      )
      .collect();

    const unreadItems = items.filter(
      (item) => item.status === "unread" || item.status === "in_progress",
    );
    const hasStale = unreadItems.some((item) => item.generatedForDate < today);
    const log = await ctx.db
      .query("digestLogs")
      .withIndex("by_userId_and_date", (q) => q.eq("userId", userId).eq("date", today))
      .unique();
    const generatedCount = log?.generatedCount ?? 0;

    if (unreadItems.length >= args.maxUnreadBeforeBlock) {
      return {
        shouldGenerate: false,
        reason: `You have ${unreadItems.length} unread items. Read some first!`,
        hasStale,
        unreadCount: unreadItems.length,
        generatedCount,
      };
    }
    if (generatedCount >= args.maxDailyItems) {
      return {
        shouldGenerate: false,
        reason: "Daily content already generated.",
        hasStale,
        unreadCount: unreadItems.length,
        generatedCount,
      };
    }
    if (hasStale && unreadItems.length > 0) {
      return {
        shouldGenerate: false,
        reason: "You have unread content from previous days.",
        hasStale: true,
        unreadCount: unreadItems.length,
        generatedCount,
      };
    }

    return {
      shouldGenerate: true,
      reason: "Ready to generate fresh content!",
      hasStale: false,
      unreadCount: unreadItems.length,
      generatedCount,
    };
  },
});

export const saveGenerated = mutation({
  args: {
    title: v.string(),
    topic: v.string(),
    hook: v.optional(v.string()),
    medium: v.optional(v.string()),
    stealables: v.optional(v.array(stealablePhraseValidator)),
    paragraphs: v.array(contentParagraphValidator),
    generatedForDate: v.string(),
    meta: v.optional(contentMetaValidator),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const stats = wordStats(args.paragraphs);
    const id = await ctx.db.insert("digestItems", {
      userId,
      title: args.title,
      topic: args.topic,
      hook: args.hook,
      medium: args.medium,
      stealables: args.stealables,
      paragraphs: args.paragraphs,
      meta: args.meta,
      wordCount: stats.wordCount,
      estimatedReadTime: stats.estimatedReadTime,
      status: "unread",
      readProgress: 0,
      currentSentenceIndex: 0,
      isBookmarked: false,
      isDeleted: false,
      generatedForDate: args.generatedForDate,
      lastReadAt: null,
      completedAt: null,
      createdAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});

export const updateProgress = mutation({
  args: {
    id: v.id("digestItems"),
    progress: v.number(),
    currentSentenceIndex: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.get(args.id);
    if (!item || item.userId !== userId) throw new ConvexError("Content not found");
    const now = Date.now();
    await ctx.db.patch(args.id, {
      readProgress: args.progress,
      currentSentenceIndex: args.currentSentenceIndex,
      lastReadAt: now,
      status: args.progress >= 100 ? "complete" : "in_progress",
      completedAt: args.progress >= 100 ? now : item.completedAt,
    });
    return null;
  },
});

export const setStatus = mutation({
  args: { id: v.id("digestItems"), status: contentStatusValidator },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.get(args.id);
    if (!item || item.userId !== userId) throw new ConvexError("Content not found");
    await ctx.db.patch(args.id, {
      status: args.status,
      completedAt: args.status === "complete" ? Date.now() : item.completedAt,
    });
    return null;
  },
});

export const toggleBookmark = mutation({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.get(args.id);
    if (!item || item.userId !== userId) throw new ConvexError("Content not found");
    const isBookmarked = !item.isBookmarked;
    await ctx.db.patch(args.id, { isBookmarked });
    return isBookmarked;
  },
});

export const softDelete = mutation({
  args: { id: v.id("digestItems") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.get(args.id);
    if (!item || item.userId !== userId) throw new ConvexError("Content not found");
    await ctx.db.patch(args.id, { isDeleted: true });
    return null;
  },
});

export const incrementLog = mutation({
  args: { date: v.string(), generatedBy: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db
      .query("digestLogs")
      .withIndex("by_userId_and_date", (q) => q.eq("userId", userId).eq("date", args.date))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        generatedCount: existing.generatedCount + args.generatedBy,
        triggeredAt: Date.now(),
      });
      return existing.generatedCount + args.generatedBy;
    }
    await ctx.db.insert("digestLogs", {
      userId,
      date: args.date,
      generatedCount: args.generatedBy,
      triggeredAt: Date.now(),
    });
    return args.generatedBy;
  },
});
