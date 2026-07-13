import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { languageValidator, srsLevelValidator, termMeaningValidator } from "./validators";
import { getOrCreateUserId, maybeUserId, requireUserId } from "./users";
import { completeMasteryMission } from "./lib/mastery/evidence_adapters";
import { emitSuccess } from "./lib/observability";

const sortFieldValidator = v.union(
  v.literal("createdAt"),
  v.literal("status"),
  v.literal("reviewCount"),
);
const sortDirValidator = v.union(v.literal("asc"), v.literal("desc"));
const TERMS_LIST_LIMIT = 200;

function sortTerms<T extends { createdAt: number; status: number; reviewCount: number }>(
  terms: T[],
  sortBy: "createdAt" | "status" | "reviewCount",
  sortDir: "asc" | "desc",
) {
  return [...terms].sort((a, b) => {
    const diff = a[sortBy] - b[sortBy];
    return sortDir === "asc" ? diff : -diff;
  });
}

export const list = query({
  args: {
    language: languageValidator,
    search: v.optional(v.string()),
    favoriteOnly: v.optional(v.boolean()),
    sortBy: v.optional(sortFieldValidator),
    sortDir: v.optional(sortDirValidator),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_userId_and_language_and_createdAt", (q) =>
        q.eq("userId", userId).eq("language", args.language),
      )
      .order("desc")
      .take(TERMS_LIST_LIMIT);

    const search = args.search?.trim().toLowerCase();
    const filtered = terms.filter((term) => {
      if (term.isArchived) return false;
      if (args.favoriteOnly && !term.favorite) return false;
      if (!search) return true;
      return (
        term.termLower.includes(search) ||
        term.meanings.some((m) => m.translation.toLowerCase().includes(search))
      );
    });

    return sortTerms(filtered, args.sortBy ?? "createdAt", args.sortDir ?? "desc");
  },
});

export const get = query({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const term = await ctx.db.get(args.id);
    if (!term || term.userId !== userId) return null;
    return term;
  },
});

export const create = mutation({
  args: {
    language: languageValidator,
    term: v.string(),
    meanings: v.array(termMeaningValidator),
    notes: v.optional(v.string()),
    status: srsLevelValidator,
    masteryMissionId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const normalizedTerm = args.term.trim();
    const termLower = normalizedTerm.toLowerCase();

    const existing = await ctx.db
      .query("terms")
      .withIndex("by_userId_and_language_and_termLower", (q) =>
        q.eq("userId", userId).eq("language", args.language).eq("termLower", termLower),
      )
      .first();

    if (existing) {
      throw new ConvexError("This term already exists in your library");
    }

    const now = Date.now();
    const id = await ctx.db.insert("terms", {
      userId,
      language: args.language,
      term: normalizedTerm,
      termLower,
      meanings: args.meanings,
      notes: args.notes,
      favorite: false,
      isArchived: false,
      status: args.status,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    if (args.masteryMissionId) {
      const mission = await ctx.db.get(args.masteryMissionId);
      if (!mission || mission.userId !== userId || mission.launch.kind !== "capture") {
        throw new ConvexError("Capture Mission not found");
      }
      await completeMasteryMission(ctx, { userId, missionId: mission._id, sourceId: String(id) });
    }
    await emitSuccess(ctx, "term_add", String(userId), {
      "term.id": String(id),
      "term.language": args.language,
      "term.meaning_count": args.meanings.length,
      "term.initial_status": args.status,
      "term.from_mastery_mission": args.masteryMissionId !== undefined,
    });
    return await ctx.db.get(id);
  },
});

export const addOrAppendMeaning = mutation({
  args: {
    language: languageValidator,
    term: v.string(),
    meaning: termMeaningValidator,
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const normalizedTerm = args.term.trim();
    const termLower = normalizedTerm.toLowerCase();
    const existing = await ctx.db
      .query("terms")
      .withIndex("by_userId_and_language_and_termLower", (q) =>
        q.eq("userId", userId).eq("language", args.language).eq("termLower", termLower),
      )
      .first();

    if (existing) {
      const duplicate = existing.meanings.some(
        (m) => m.contextPhrase && m.contextPhrase === args.meaning.contextPhrase,
      );
      const restored = existing.isArchived === true;
      if (!duplicate || restored) {
        await ctx.db.patch(existing._id, {
          ...(duplicate ? {} : { meanings: [...existing.meanings, args.meaning] }),
          ...(restored ? { isArchived: false } : {}),
          updatedAt: Date.now(),
        });
      }
      await emitSuccess(ctx, "term_meaning_add", String(userId), {
        "term.id": String(existing._id),
        "term.language": args.language,
        "term.created": false,
        "term.duplicate": duplicate,
        "term.restored": restored,
      });
      return { id: existing._id, created: false, duplicate, restored };
    }

    const now = Date.now();
    const id = await ctx.db.insert("terms", {
      userId,
      language: args.language,
      term: normalizedTerm,
      termLower,
      meanings: [args.meaning],
      notes: "",
      favorite: false,
      isArchived: false,
      status: 0,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await emitSuccess(ctx, "term_meaning_add", String(userId), {
      "term.id": String(id),
      "term.language": args.language,
      "term.created": true,
      "term.duplicate": false,
      "term.restored": false,
    });
    return { id, created: true, duplicate: false, restored: false };
  },
});

export const update = mutation({
  args: {
    id: v.id("terms"),
    term: v.optional(v.string()),
    meanings: v.optional(v.array(termMeaningValidator)),
    notes: v.optional(v.string()),
    status: v.optional(srsLevelValidator),
    favorite: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const term = await ctx.db.get(args.id);
    if (!term || term.userId !== userId) {
      throw new ConvexError("Term not found");
    }

    const updates: Partial<{
      term: string;
      termLower: string;
      meanings: typeof term.meanings;
      notes: string;
      status: 0 | 1 | 2 | 3 | 4;
      favorite: boolean;
      updatedAt: number;
    }> = { updatedAt: Date.now() };

    if (args.term !== undefined) {
      updates.term = args.term.trim();
      updates.termLower = args.term.trim().toLowerCase();
    }
    if (args.meanings !== undefined) updates.meanings = args.meanings;
    if (args.notes !== undefined) updates.notes = args.notes;
    if (args.status !== undefined) updates.status = args.status;
    if (args.favorite !== undefined) updates.favorite = args.favorite;

    await ctx.db.patch(args.id, updates);
    await emitSuccess(ctx, "term_update", String(userId), {
      "term.id": String(args.id),
      "term.changed_fields": Object.keys(args).filter((key) => key !== "id"),
    });
    if (args.favorite !== undefined && args.favorite !== term.favorite) {
      await emitSuccess(ctx, "term_favorite_change", String(userId), {
        "term.id": String(args.id),
        "term.favorite": args.favorite,
      });
    }
    return await ctx.db.get(args.id);
  },
});

export const remove = mutation({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const term = await ctx.db.get(args.id);
    if (!term || term.userId !== userId) {
      throw new ConvexError("Term not found");
    }
    await ctx.db.delete(args.id);
    await emitSuccess(ctx, "term_delete", String(userId), { "term.id": String(args.id) });
    return null;
  },
});

export const archive = mutation({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const term = await ctx.db.get(args.id);
    if (!term || term.userId !== userId) {
      throw new ConvexError("Term not found");
    }
    await ctx.db.patch(args.id, {
      isArchived: true,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "term_archive", String(userId), { "term.id": String(args.id) });
    return null;
  },
});

export const recordPracticeResult = mutation({
  args: {
    id: v.id("terms"),
    outcome: v.union(v.literal("promote"), v.literal("review")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const term = await ctx.db.get(args.id);
    if (!term || term.userId !== userId) {
      throw new ConvexError("Term not found");
    }
    const nextStatus = args.outcome === "promote" ? Math.min(4, term.status + 1) : term.status;
    await ctx.db.patch(args.id, {
      status: nextStatus as 0 | 1 | 2 | 3 | 4,
      reviewCount: term.reviewCount + 1,
      lastReviewedAt: Date.now(),
      updatedAt: Date.now(),
    });
    return { status: nextStatus, reviewCount: term.reviewCount + 1 };
  },
});
