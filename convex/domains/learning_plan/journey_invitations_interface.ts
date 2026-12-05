import { v } from "convex/values";
import { mutation, query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";

const profileArgs = { learningProfileId: v.id("learningProfiles") };

export const get = query({
  args: { ...profileArgs, refreshKey: v.optional(v.number()) },
  returns: v.object({ recommendation: v.null(), nextRefreshAt: v.null() }),
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return { recommendation: null, nextRefreshAt: null };
  },
});

export const interact = mutation({
  args: {
    ...profileArgs,
    kind: v.literal("everyday_1000"),
    action: v.union(v.literal("shown"), v.literal("opened"), v.literal("dismissed")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return null;
  },
});
