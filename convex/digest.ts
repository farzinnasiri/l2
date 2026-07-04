import { ConvexError, v } from "convex/values";
import { mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import {
  contentMetaValidator,
  contentParagraphValidator,
  contentSourceValidator,
  contentStatusValidator,
  stealablePhraseValidator,
} from "./validators";
import { getOrCreateUserId, maybeUserId, requireUserId } from "./users";

const DIGEST_LIMITS = {
  maxDailyItems: 20,
  maxUnreadBeforeBlock: 15,
  listLimit: 100,
};

const filterValidator = v.union(
  v.literal("all"),
  v.literal("unread"),
  v.literal("bookmarked"),
  v.literal("archived"),
);

const generatedContentInputValidator = v.object({
  title: v.string(),
  topic: v.string(),
  hook: v.optional(v.string()),
  medium: v.optional(v.string()),
  stealables: v.optional(v.array(stealablePhraseValidator)),
  sources: v.optional(v.array(contentSourceValidator)),
  paragraphs: v.array(contentParagraphValidator),
  generatedForDate: v.string(),
  meta: v.optional(contentMetaValidator),
});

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

type DigestCtx = QueryCtx | MutationCtx;
type UserId = Id<"users">;

async function unreadItems(ctx: DigestCtx, userId: UserId) {
  const unread = await ctx.db
    .query("digestItems")
    .withIndex("by_userId_and_isDeleted_and_status_and_createdAt", (q) =>
      q.eq("userId", userId).eq("isDeleted", false).eq("status", "unread"),
    )
    .order("desc")
    .take(DIGEST_LIMITS.listLimit);
  const inProgress = await ctx.db
    .query("digestItems")
    .withIndex("by_userId_and_isDeleted_and_status_and_createdAt", (q) =>
      q.eq("userId", userId).eq("isDeleted", false).eq("status", "in_progress"),
    )
    .order("desc")
    .take(DIGEST_LIMITS.listLimit);
  return [...unread, ...inProgress].sort((a, b) => b.createdAt - a.createdAt);
}

async function currentGenerationState(
  ctx: DigestCtx,
  userId: UserId,
) {
  const today = todayLocalDateString();
  const unread = await unreadItems(ctx, userId);
  const hasStale = unread.some((item) => item.generatedForDate < today);
  const log = await ctx.db
    .query("digestLogs")
    .withIndex("by_userId_and_date", (q) => q.eq("userId", userId).eq("date", today))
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
  userId: UserId,
  input: {
    title: string;
    topic: string;
    hook?: string;
    medium?: string;
    stealables?: Array<{ phrase: string; explanation: string }>;
    sources?: Array<{ title: string; url: string; publisher?: string }>;
    paragraphs: Array<{ text: string; translation: string; sentences: Array<{ text: string; translation: string; index: number }>; index: number }>;
    generatedForDate: string;
    meta?: {
      pipelineVersion: "story_v1";
      writerAgent: "storyteller";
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
    userId,
    title: input.title,
    topic: input.topic,
    hook: input.hook,
    medium: input.medium,
    stealables: input.stealables,
    sources: input.sources,
    paragraphs: input.paragraphs,
    meta: input.meta,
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
  args: { filter: v.optional(filterValidator) },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const filter = args.filter ?? "all";
    if (filter === "unread") return unreadItems(ctx, userId);
    if (filter === "bookmarked") {
      return await ctx.db
        .query("digestItems")
        .withIndex("by_userId_and_isDeleted_and_isBookmarked_and_createdAt", (q) =>
          q.eq("userId", userId).eq("isDeleted", false).eq("isBookmarked", true),
        )
        .order("desc")
        .take(DIGEST_LIMITS.listLimit);
    }
    if (filter === "archived") {
      return await ctx.db
        .query("digestItems")
        .withIndex("by_userId_and_isDeleted_and_status_and_completedAt", (q) =>
          q.eq("userId", userId).eq("isDeleted", false).eq("status", "complete"),
        )
        .order("desc")
        .take(DIGEST_LIMITS.listLimit);
    }
    return await ctx.db
      .query("digestItems")
      .withIndex("by_userId_and_isDeleted_and_createdAt", (q) =>
        q.eq("userId", userId).eq("isDeleted", false),
      )
      .order("desc")
      .take(DIGEST_LIMITS.listLimit);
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
    return (await unreadItems(ctx, userId)).length;
  },
});

export const generationStatus = query({
  args: {
    maxDailyItems: v.optional(v.number()),
    maxUnreadBeforeBlock: v.optional(v.number()),
  },
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) {
      return {
        shouldGenerate: false,
        reason: "Complete onboarding first.",
        hasStale: false,
        unreadCount: 0,
        generatedCount: 0,
      };
    }
    const state = await currentGenerationState(ctx, userId);
    const unreadCount = state.unread.length;

    if (unreadCount >= DIGEST_LIMITS.maxUnreadBeforeBlock) {
      return {
        shouldGenerate: false,
        reason: `You have ${unreadCount} unread items. Read some first!`,
        hasStale: state.hasStale,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }
    if (state.generatedCount >= DIGEST_LIMITS.maxDailyItems) {
      return {
        shouldGenerate: false,
        reason: "Daily content already generated.",
        hasStale: state.hasStale,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }
    if (state.hasStale && unreadCount > 0) {
      return {
        shouldGenerate: false,
        reason: "You have unread content from previous days.",
        hasStale: true,
        unreadCount,
        generatedCount: state.generatedCount,
      };
    }

    return {
      shouldGenerate: true,
      reason: "Ready to generate fresh content!",
      hasStale: false,
      unreadCount,
      generatedCount: state.generatedCount,
    };
  },
});

export const saveGeneratedBatch = mutation({
  args: {
    items: v.array(generatedContentInputValidator),
    force: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    if (args.items.length === 0) return [];

    const state = await currentGenerationState(ctx, userId);
    if (state.generatedCount + args.items.length > DIGEST_LIMITS.maxDailyItems) {
      throw new ConvexError("Daily content already generated.");
    }
    if (!args.force && state.unread.length >= DIGEST_LIMITS.maxUnreadBeforeBlock) {
      throw new ConvexError(`You have ${state.unread.length} unread items. Read some first!`);
    }
    if (!args.force && state.hasStale && state.unread.length > 0) {
      throw new ConvexError("You have unread content from previous days.");
    }

    const saved = [];
    for (const item of args.items) {
      const doc = await insertGeneratedItem(ctx, userId, item);
      if (doc) saved.push(doc);
    }

    const generatedBy = saved.length;
    if (generatedBy === 0) return saved;
    if (state.log) {
      await ctx.db.patch(state.log._id, {
        generatedCount: state.log.generatedCount + generatedBy,
        triggeredAt: Date.now(),
      });
    } else {
      await ctx.db.insert("digestLogs", {
        userId,
        date: state.today,
        generatedCount: generatedBy,
        triggeredAt: Date.now(),
      });
    }
    return saved;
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
