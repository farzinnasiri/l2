import { v } from "convex/values";
import { query } from "../../_generated/server";
import { learnerToday } from "./today";

export const get = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => await learnerToday(ctx, args.learningProfileId),
});
