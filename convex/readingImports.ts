import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { contentParagraphValidator, readingImportKindValidator } from "./validators";

export const profileForImport = internalQuery({
  args: { tokenIdentifier: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      userId: v.id("users"),
      targetLanguage: v.union(v.literal("it"), v.literal("de"), v.literal("es")),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", args.tokenIdentifier))
      .unique();
    if (!user?.targetLanguage) return null;
    return { userId: user._id, targetLanguage: user.targetLanguage };
  },
});

export const saveCanonicalReading = internalMutation({
  args: {
    userId: v.id("users"),
    kind: readingImportKindValidator,
    model: v.string(),
    title: v.string(),
    topic: v.string(),
    paragraphs: v.array(contentParagraphValidator),
  },
  returns: v.id("digestItems"),
  handler: async (ctx, args) => {
    const wordCount = args.paragraphs.reduce(
      (total, paragraph) => total + paragraph.text.split(/\s+/).filter(Boolean).length,
      0,
    );
    return await ctx.db.insert("digestItems", {
      userId: args.userId,
      title: args.title,
      topic: args.topic,
      paragraphs: args.paragraphs,
      medium: `imported_${args.kind}`,
      origin: "imported",
      importKind: args.kind,
      importModel: args.model,
      wordCount,
      estimatedReadTime: Math.ceil((wordCount / 100) * 60 * 1.5),
      status: "unread",
      readProgress: 0,
      currentSentenceIndex: 0,
      isBookmarked: false,
      isDeleted: false,
      generatedForDate: new Date().toISOString().slice(0, 10),
      lastReadAt: null,
      completedAt: null,
      createdAt: Date.now(),
    });
  },
});
