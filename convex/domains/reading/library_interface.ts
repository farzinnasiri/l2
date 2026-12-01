import { ConvexError, v, type Infer } from "convex/values";
import { mutation, query } from "../../_generated/server";
import {
  readingLabNewsSourceValidator,
  readingLabTopicSourceValidator,
  readingOriginValidator,
} from "../../schemaValidators";
import { coachSessionForGeneralConversation } from "../coaching/sessions";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";

const libraryReadingValidator = v.union(
  v.object({
    kind: v.literal("reader_item"),
    id: v.id("digestItems"),
    title: v.string(),
    origin: readingOriginValidator,
    isBookmarked: v.boolean(),
    isCompleted: v.boolean(),
    readProgress: v.number(),
    createdAt: v.number(),
  }),
  v.object({
    kind: v.literal("lab_piece"),
    id: v.id("readingLabPieces"),
    coachSessionId: v.optional(v.id("coachSessions")),
    title: v.string(),
    topic: v.string(),
    topicSource: readingLabTopicSourceValidator,
    savedAt: v.number(),
    newsAsOfDate: v.optional(v.string()),
    newsSources: v.optional(v.array(readingLabNewsSourceValidator)),
    isCompleted: v.boolean(),
    createdAt: v.number(),
  }),
);

type LibraryReading = Infer<typeof libraryReadingValidator>;

export const listLibraryReadings = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    filter: v.optional(v.union(
      v.literal("all"), v.literal("imports"), v.literal("saved_lab"), v.literal("bookmarks"),
    )),
    limit: v.optional(v.number()),
    before: v.optional(v.union(v.id("digestItems"), v.id("readingLabPieces"))),
  },
  returns: v.array(libraryReadingValidator),
  handler: async (ctx, args): Promise<LibraryReading[]> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const profileId = learningProfile._id;
    const filter = args.filter ?? "all";
    const requestedLimit = args.limit ?? 40;
    const limit = Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, Math.floor(requestedLimit))) : 40;

    // Page by Library arrival: reader items arrive at creation and Lab pieces
    // arrive when saved. Convex appends its creation time to both indexes.
    let beforeAt = Number.MAX_VALUE;
    let beforeCreationTime = Number.MAX_VALUE;
    if (args.before) {
      const anchor = await ctx.db.get(args.before);
      if (!anchor || anchor.learningProfileId !== profileId) throw new ConvexError("Reading not found");
      const timestamp = "request" in anchor ? anchor.savedAt : anchor.createdAt;
      if (timestamp === undefined) throw new ConvexError("This reading is no longer saved. Refresh the Library.");
      beforeAt = timestamp;
      beforeCreationTime = anchor._creationTime;
    }

    const readers = filter === "bookmarks"
      ? ctx.db.query("digestItems").withIndex("by_profile_and_isDeleted_and_isBookmarked_and_createdAt", (q) => q
        .eq("learningProfileId", profileId).eq("isDeleted", false).eq("isBookmarked", true).lte("createdAt", beforeAt))
      : ctx.db.query("digestItems").withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) => q
        .eq("learningProfileId", profileId).eq("isDeleted", false).lte("createdAt", beforeAt));

    const [readerItems, labPieces] = await Promise.all([
      filter === "saved_lab" ? [] : readers.order("desc")
        .filter((q) => q.and(
          q.or(q.lt(q.field("createdAt"), beforeAt), q.lt(q.field("_creationTime"), beforeCreationTime)),
          filter === "imports" ? q.eq(q.field("origin"), "imported") : true,
        ))
        .take(limit),
      filter === "all" || filter === "saved_lab"
        ? ctx.db.query("readingLabPieces").withIndex("by_learningProfileId_and_savedAt", (q) => q
          .eq("learningProfileId", profileId).gt("savedAt", undefined).lte("savedAt", beforeAt))
          .order("desc")
          .filter((q) => q.and(
            q.eq(q.field("status"), "ready"),
            q.or(q.lt(q.field("savedAt"), beforeAt), q.lt(q.field("_creationTime"), beforeCreationTime)),
          ))
          .take(limit)
        : [],
    ]);

    const page = [
      ...readerItems.map((item) => ({ kind: "reader_item" as const, item, listedAt: item.createdAt })),
      ...labPieces.map((item) => ({ kind: "lab_piece" as const, item, listedAt: item.savedAt! })),
    ].sort((a, b) => b.listedAt - a.listedAt || b.item._creationTime - a.item._creationTime).slice(0, limit);

    return await Promise.all(page.map(async (entry): Promise<LibraryReading> => {
      if (entry.kind === "reader_item") {
        const { _id, title, origin, isBookmarked, status, readProgress, createdAt } = entry.item;
        return {
          kind: "reader_item", id: _id, title, origin: origin ?? "daily",
          isBookmarked, isCompleted: status === "complete", readProgress, createdAt,
        };
      }
      const piece = entry.item;
      const coachSession = piece.coachSessionId
        ? null
        : await coachSessionForGeneralConversation(ctx, piece.sessionId);
      return {
        kind: "lab_piece",
        id: piece._id,
        coachSessionId: piece.coachSessionId ?? (coachSession?.learningProfileId === profileId ? coachSession._id : undefined),
        title: piece.title ?? piece.request.topic,
        topic: piece.topic ?? piece.request.topic,
        topicSource: piece.request.topicSource,
        savedAt: entry.listedAt,
        newsAsOfDate: piece.newsAsOfDate,
        newsSources: piece.newsSources,
        isCompleted: piece.consumedAt !== undefined,
        createdAt: piece.createdAt,
      };
    }));
  },
});

export const toggleSaveLabPiece = mutation({
  args: { id: v.id("readingLabPieces") },
  returns: v.object({ savedAt: v.union(v.number(), v.null()) }),
  handler: async (ctx, { id }) => {
    const piece = await ctx.db.get(id);
    if (!piece) throw new ConvexError("Reading Lab Session not found");
    await requireCompletedLearningProfile(ctx, piece.learningProfileId);
    if (piece.status !== "ready") throw new ConvexError("Reading is not ready");
    const now = Date.now();
    const savedAt = piece.savedAt === undefined ? now : undefined;
    await ctx.db.patch(id, { savedAt, updatedAt: now });
    return { savedAt: savedAt ?? null };
  },
});
