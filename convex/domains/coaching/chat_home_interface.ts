import { query } from "../../_generated/server";
import { v } from "convex/values";
import { legacyClientClockArgs } from "../learning_profile/clock";
import { learnerToday } from "../learning_plan/today";

const get = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    ...legacyClientClockArgs,
    timezoneOffsetMinutes: v.optional(v.number()),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => await learnerToday(ctx, args.learningProfileId),
});

export {
  get,
};
