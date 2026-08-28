import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "../../_generated/server";
import type { MutationCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import {
  srsLevelValidator,
  termMeaningValidator,
} from "../../schemaValidators";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "../learning_profile/interface";
import { completeLearningActivity } from "../learning_plan/evidence";
import { sortTerms } from "./policy";
import { emitSuccess } from "../../platform/observability/wide_events";
import { applyEverydayMasteryTransition } from "./everyday_journey";
import { MAX_MEANING_EXAMPLES, mergeMeaning, type Meaning } from "./meanings";

const sortFieldValidator = v.union(
  v.literal("createdAt"),
  v.literal("status"),
  v.literal("reviewCount"),
);
const sortDirValidator = v.union(v.literal("asc"), v.literal("desc"));
const TERMS_LIST_LIMIT = 200;

function requireBoundedMeaningExamples(meanings: Meaning[]) {
  if (meanings.some((meaning) => meaning.examples.length > MAX_MEANING_EXAMPLES)) {
    throw new ConvexError(`A Meaning may have at most ${MAX_MEANING_EXAMPLES} examples`);
  }
}

const list = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    search: v.optional(v.string()),
    favoriteOnly: v.optional(v.boolean()),
    sortBy: v.optional(sortFieldValidator),
    sortDir: v.optional(sortDirValidator),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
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

const listPaginated = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    favoriteOnly: v.optional(v.boolean()),
    catalogOnly: v.optional(v.boolean()),
    sortBy: v.optional(sortFieldValidator),
    sortDir: v.optional(sortDirValidator),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const sortBy = args.sortBy ?? "createdAt";
    const sortDir = args.sortDir ?? "desc";
    const terms = args.catalogOnly
      ? sortBy === "status"
        ? await ctx.db.query("terms").withIndex("by_learningProfileId_and_catalogTrack_and_status", (q) => q.eq("learningProfileId", learningProfile._id).eq("catalogTrack", "everyday_1000")).order(sortDir).paginate(args.paginationOpts)
        : sortBy === "reviewCount"
          ? await ctx.db.query("terms").withIndex("by_learningProfileId_and_catalogTrack_and_reviewCount", (q) => q.eq("learningProfileId", learningProfile._id).eq("catalogTrack", "everyday_1000")).order(sortDir).paginate(args.paginationOpts)
          : await ctx.db.query("terms").withIndex("by_learningProfileId_and_catalogTrack_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id).eq("catalogTrack", "everyday_1000")).order(sortDir).paginate(args.paginationOpts)
      : sortBy === "status"
        ? await ctx.db.query("terms").withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfile._id)).order(sortDir).paginate(args.paginationOpts)
        : sortBy === "reviewCount"
          ? await ctx.db.query("terms").withIndex("by_learningProfileId_and_reviewCount", (q) => q.eq("learningProfileId", learningProfile._id)).order(sortDir).paginate(args.paginationOpts)
          : await ctx.db.query("terms").withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id)).order(sortDir).paginate(args.paginationOpts);

    const search = args.search?.trim().toLowerCase();
    const filtered = terms.page.filter((term) => {
      if (term.isArchived) return false;
      if (args.favoriteOnly && !term.favorite) return false;
      if (!search) return true;
      return (
        term.termLower.includes(search) ||
        term.meanings.some((m) => m.translation.toLowerCase().includes(search))
      );
    });

    return { ...terms, page: sortTerms(filtered, sortBy, sortDir) };
  },
});

const get = query({
  args: { id: v.id("terms"), learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const term = await ctx.db.get(args.id);
    if (!term || term.learningProfileId !== args.learningProfileId) return null;
    return term;
  },
});

const create = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    term: v.string(),
    meanings: v.array(termMeaningValidator),
    notes: v.optional(v.string()),
    status: srsLevelValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args) => {
    requireBoundedMeaningExamples(args.meanings);
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const normalizedTerm = args.term.trim();
    const termLower = normalizedTerm.toLowerCase();

    const existing = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_termLower", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("termLower", termLower),
      )
      .first();

    if (existing) {
      throw new ConvexError("This term already exists in your library");
    }

    const now = Date.now();
    const id = await ctx.db.insert("terms", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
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
    const activity = args.learningActivityId
      ? await ctx.db.get(args.learningActivityId)
      : null;
    if (args.learningActivityId) {
      if (
        !activity ||
        activity.learningProfileId !== learningProfile._id ||
        activity.launch.kind !== "capture"
      ) {
        throw new ConvexError("Capture Activity not found");
      }
    }
    await completeLearningActivity(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      activityId: activity?._id,
      family: "capture",
      launchKind: "capture",
      sourceKind: "term",
      sourceId: String(id),
      credits: 1,
      occurredAt: now,
    });
    await emitSuccess(ctx, "term_add", String(userId), {
      "term.id": String(id),
      "term.language": learningProfile.language,
      "term.meaning_count": args.meanings.length,
      "term.initial_status": args.status,
      "term.from_mastery_mission": args.learningActivityId !== undefined,
    });
    return await ctx.db.get(id);
  },
});

export async function addOrAppendTermMeaning(
  ctx: MutationCtx,
  args: {
    learningProfileId: Id<"learningProfiles">;
    term: string;
    meaning: Meaning;
  },
) {
    requireBoundedMeaningExamples([args.meaning]);
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const normalizedTerm = args.term.trim();
    const termLower = normalizedTerm.toLowerCase();
    const existing = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_termLower", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("termLower", termLower),
      )
      .first();

    if (existing) {
      const currentMeanings = existing.meanings;
      const nextMeanings = mergeMeaning(currentMeanings, args.meaning);
      const duplicate = JSON.stringify(currentMeanings) === JSON.stringify(nextMeanings);
      const restored = existing.isArchived === true;
      if (!duplicate || restored) {
        await ctx.db.patch(existing._id, {
          ...(duplicate ? {} : { meanings: nextMeanings }),
          ...(restored ? { isArchived: false } : {}),
          updatedAt: Date.now(),
        });
      }
      await emitSuccess(ctx, "term_meaning_add", String(userId), {
        "term.id": String(existing._id),
        "term.language": learningProfile.language,
        "term.example_count": args.meaning.examples.length,
        "term.created": false,
        "term.duplicate": duplicate,
        "term.restored": restored,
      });
      return { id: existing._id, created: false, duplicate, restored };
    }

    const now = Date.now();
    const id = await ctx.db.insert("terms", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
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
    await completeLearningActivity(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      family: "capture",
      launchKind: "capture",
      sourceKind: "term",
      sourceId: String(id),
      credits: 1,
      occurredAt: now,
    });
    await emitSuccess(ctx, "term_meaning_add", String(userId), {
      "term.id": String(id),
      "term.language": learningProfile.language,
      "term.example_count": args.meaning.examples.length,
      "term.created": true,
      "term.duplicate": false,
      "term.restored": false,
    });
    return { id, created: true, duplicate: false, restored: false };
}

const addOrAppendMeaning = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    term: v.string(),
    meaning: termMeaningValidator,
  },
  handler: addOrAppendTermMeaning,
});

const update = mutation({
  args: {
    id: v.id("terms"),
    term: v.optional(v.string()),
    meanings: v.optional(v.array(termMeaningValidator)),
    notes: v.optional(v.string()),
    status: v.optional(srsLevelValidator),
    favorite: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    if (args.meanings !== undefined) requireBoundedMeaningExamples(args.meanings);
    const term = await ctx.db.get(args.id);
    if (!term) throw new ConvexError("Term not found");
    const { userId } = await requireOwnedLearningProfile(ctx, term.learningProfileId);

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
    if (args.status !== undefined) {
      updates.status = args.status;
      await applyEverydayMasteryTransition(ctx, term, args.status, {
        userId,
        source: "term_update",
      });
    }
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

const remove = mutation({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const term = await ctx.db.get(args.id);
    if (!term) throw new ConvexError("Term not found");
    const { userId } = await requireOwnedLearningProfile(ctx, term.learningProfileId);
    if (term.catalogTrack === "everyday_1000") {
      // Journey Terms retain copied catalog metadata so progress remains durable.
      await ctx.db.patch(args.id, { isArchived: true, updatedAt: Date.now() });
    } else {
      await ctx.db.delete(args.id);
    }
    await emitSuccess(ctx, "term_delete", String(userId), { "term.id": String(args.id) });
    return null;
  },
});

const archive = mutation({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const term = await ctx.db.get(args.id);
    if (!term) throw new ConvexError("Term not found");
    const { userId } = await requireOwnedLearningProfile(ctx, term.learningProfileId);
    await ctx.db.patch(args.id, {
      isArchived: true,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "term_archive", String(userId), { "term.id": String(args.id) });
    return null;
  },
});

export {
  list,
  listPaginated,
  get,
  create,
  addOrAppendMeaning,
  update,
  remove,
  archive,
};
