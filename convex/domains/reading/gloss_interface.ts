import { v } from "convex/values";
import { internalMutation, internalQuery } from "../../_generated/server";
import { requireOwnedReadingLabSession } from "./lab_session";

const getContext = internalQuery({
  args: { readingLabSessionId: v.id("readingLabPieces") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.readingLabSessionId);
    if (session.status !== "ready") throw new Error("Reading is not ready");
    return { learningProfileId: session.learningProfileId };
  },
});

const getCached = internalQuery({
  args: {
    readingLabSessionId: v.id("readingLabPieces"),
    selectionKey: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwnedReadingLabSession(ctx, args.readingLabSessionId);
    return await ctx.db
      .query("readingLabGlosses")
      .withIndex("by_readingLabSessionId_and_selectionKey", (q) =>
        q.eq("readingLabSessionId", args.readingLabSessionId).eq("selectionKey", args.selectionKey),
      )
      .unique();
  },
});

const store = internalMutation({
  args: {
    readingLabSessionId: v.id("readingLabPieces"),
    selectionKey: v.string(),
    selectedText: v.string(),
    contextSentence: v.string(),
    term: v.string(),
    translation: v.string(),
    grammaticalContext: v.string(),
    contextTranslation: v.string(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.readingLabSessionId);
    const existing = await ctx.db
      .query("readingLabGlosses")
      .withIndex("by_readingLabSessionId_and_selectionKey", (q) =>
        q.eq("readingLabSessionId", args.readingLabSessionId).eq("selectionKey", args.selectionKey),
      )
      .unique();
    if (existing) return existing;
    const id = await ctx.db.insert("readingLabGlosses", {
      ...args,
      learningProfileId: session.learningProfileId,
      createdAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});

export { getContext, getCached, store };
