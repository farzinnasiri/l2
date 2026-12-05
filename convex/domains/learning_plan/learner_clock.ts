import { v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import { learnerTimeZone } from "../learning_profile/clock";

export const getTimeZone = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.string(),
  handler: async (ctx, args) => {
    const profile = await ctx.db.get(args.learningProfileId);
    return profile ? learnerTimeZone(profile) : "UTC";
  },
});
