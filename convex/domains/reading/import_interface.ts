import { v } from "convex/values";
import { internalMutation, internalQuery } from "../../_generated/server";
import { readingParagraphValidator, languageValidator, readingImportKindValidator } from "../../schemaValidators";
import { insertImportedReading } from "./repository";

const profileForImport = internalQuery({
  args: { tokenIdentifier: v.string(), learningProfileId: v.id("learningProfiles") },
  returns: v.union(
    v.null(),
    v.object({
      userId: v.id("users"),
      learningProfileId: v.id("learningProfiles"),
      learningLanguage: languageValidator,
    }),
  ),
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", args.tokenIdentifier))
      .unique();
    if (!user) return null;
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile || learningProfile.userId !== user._id || learningProfile.setupStatus !== "completed") return null;
    return { userId: user._id, learningProfileId: learningProfile._id, learningLanguage: learningProfile.language };
  },
});

const saveCanonicalReading = internalMutation({
  args: {
    userId: v.id("users"),
    learningProfileId: v.id("learningProfiles"),
    kind: readingImportKindValidator,
    model: v.string(),
    title: v.string(),
    topic: v.string(),
    paragraphs: v.array(readingParagraphValidator),
  },
  returns: v.id("digestItems"),
  handler: async (ctx, args) => {
    return await insertImportedReading(ctx, {
      learningProfileId: args.learningProfileId,
      kind: args.kind,
      model: args.model,
      title: args.title,
      topic: args.topic,
      paragraphs: args.paragraphs,
    });
  },
});

export {
  profileForImport,
  saveCanonicalReading,
};
