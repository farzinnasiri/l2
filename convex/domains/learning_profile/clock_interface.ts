import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { advanceLearnerDay } from "./clock";

const BATCH = 200;

const advanceEndedDays = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const ended = await ctx.db.query("learningProfiles")
      .withIndex("by_learnerDay_endsAt", (q) => q.gt("learnerDay.endsAt", 0).lte("learnerDay.endsAt", now))
      .take(BATCH);
    for (const profile of ended) await advanceLearnerDay(ctx, profile, now);
    if (ended.length === BATCH) {
      await ctx.scheduler.runAfter(0, internal.domains.learning_profile.clock_interface.advanceEndedDays, {});
    }
    return ended.length;
  },
});

export { advanceEndedDays };
