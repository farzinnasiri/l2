import { FEATURES } from "../../../src/constants/features";
import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { READING_CONFIG } from "../../../src/domains/reading/config";

const dispatch = internalMutation({
  args: {
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ scheduled: number; hasMore: boolean }> => {
    if (!FEATURES.DAILY_DELIVERY_ENABLED) return { scheduled: 0, hasMore: false };
    const page = await ctx.db
      .query("users")
      .paginate({
        numItems: READING_CONFIG.dispatchBatchSize,
        cursor: args.cursor ?? null,
    });
    let scheduled = 0;
    for (const user of page.page) {
      if (!user.activeLearningProfileId) continue;
      const learningProfile = await ctx.db.get(user.activeLearningProfileId);
      if (!learningProfile || learningProfile.setupStatus !== "completed") continue;
      await ctx.scheduler.runAfter(0, internal.domains.reading.actions_interface.generateForProfile, {
        learningProfileId: learningProfile._id,
      });
      scheduled += 1;
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.domains.reading.scheduler_interface.dispatch, {
        cursor: page.continueCursor,
      });
    }

    return {
      scheduled,
      hasMore: !page.isDone,
    };
  },
});

export {
  dispatch,
};
