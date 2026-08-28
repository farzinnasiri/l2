import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import { requireOwnedReadingLabSession, verifiedReadingLabSelection } from "./lab_session";
import { addOrAppendTermMeaning } from "../vocabulary/interface";

const getContext = internalQuery({
  args: {
    readingLabSessionId: v.id("readingLabPieces"),
    selectedText: v.string(),
    contextSentence: v.string(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.readingLabSessionId);
    if (session.status !== "ready") throw new Error("Reading is not ready");
    verifiedReadingLabSelection(session, args.selectedText, args.contextSentence);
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
    examples: v.array(v.object({ text: v.string(), translation: v.string() })),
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

const saveTerm = mutation({
  args: {
    readingLabSessionId: v.id("readingLabPieces"),
    selectedText: v.string(),
    contextSentence: v.string(),
    term: v.string(),
    meaning: v.object({
      translation: v.string(),
      grammaticalContext: v.optional(v.string()),
      examples: v.array(v.object({ text: v.string(), translation: v.string() })),
    }),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.readingLabSessionId);
    if (session.status !== "ready") throw new Error("Reading is not ready");
    verifiedReadingLabSelection(session, args.selectedText, args.contextSentence);
    const gloss = await ctx.db
      .query("readingLabGlosses")
      .withIndex("by_readingLabSessionId_and_selectedText_and_contextSentence", (q) =>
        q.eq("readingLabSessionId", args.readingLabSessionId)
          .eq("selectedText", args.selectedText)
          .eq("contextSentence", args.contextSentence),
      )
      .unique();
    if (!gloss) throw new Error("Reading gloss not found");
    const result = await addOrAppendTermMeaning(ctx, {
      learningProfileId: session.learningProfileId,
      term: args.term,
      meaning: args.meaning,
    });
    const previousLink = await ctx.db
      .query("readingLabGlosses")
      .withIndex("by_readingLabSessionId_and_savedTermId", (q) =>
        q.eq("readingLabSessionId", args.readingLabSessionId).eq("savedTermId", result.id),
      )
      .unique();
    if (previousLink && previousLink._id !== gloss._id) {
      await ctx.db.patch(previousLink._id, { savedTermId: undefined, savedAt: undefined });
    }
    await ctx.db.patch(gloss._id, { savedTermId: result.id, savedAt: Date.now() });
    return result;
  },
});

const listSavedTermIds = query({
  args: { readingLabSessionId: v.id("readingLabPieces") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedReadingLabSession(ctx, args.readingLabSessionId);
    if (session.status !== "ready") return [];
    const glosses = await ctx.db
      .query("readingLabGlosses")
      .withIndex("by_readingLabSessionId_and_savedAt", (q) =>
        q.eq("readingLabSessionId", args.readingLabSessionId).gt("savedAt", 0),
      )
      .order("desc")
      .take(5);
    const terms = await Promise.all(glosses.map((gloss) => gloss.savedTermId ? ctx.db.get(gloss.savedTermId) : null));
    return terms
      .flatMap((term) => term && term.learningProfileId === session.learningProfileId && !term.isArchived
        ? [term._id]
        : [])
      .slice(0, 5);
  },
});

export { getContext, getCached, store, saveTerm, listSavedTermIds };
