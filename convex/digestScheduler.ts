import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { FEED_CONFIG } from "../src/constants/feed";

export const dispatch = internalMutation({
  args: {
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ scheduled: number; hasMore: boolean }> => {
    const page = await ctx.db
      .query("users")
      .withIndex("by_onboardingStatus", (q) => q.eq("onboardingStatus", "completed"))
      .paginate({
        numItems: FEED_CONFIG.dispatchBatchSize,
        cursor: args.cursor ?? null,
      });
    for (const user of page.page) {
      await ctx.scheduler.runAfter(0, internal.digestActions.generateForUser, {
        userId: user._id,
      });
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.digestScheduler.dispatch, {
        cursor: page.continueCursor,
      });
    }

    return {
      scheduled: page.page.length,
      hasMore: !page.isDone,
    };
  },
});
