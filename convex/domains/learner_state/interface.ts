import { v } from "convex/values";
import { internalQuery, type QueryCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { collectLearningPlanState } from "../learning_plan/evidence";
import { localDateAt } from "../../platform/time/local_calendar";
import { deriveLearnerState } from "./snapshot";
import { learnerTimeZone } from "../learning_profile/clock";

export async function learnerStateSnapshot(ctx: QueryCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  presentationNow: number;
  timeZone?: string;
}) {
  const profile = await ctx.db.get(input.learningProfileId);
  if (!profile) throw new Error("Learning profile not found");
  const timeZone = input.timeZone ?? learnerTimeZone(profile);
  const state = await collectLearningPlanState(ctx, {
    userId: profile.userId,
    learningProfileId: profile._id,
    localDate: localDateAt(input.presentationNow, timeZone),
    timeZone,
    now: input.presentationNow,
  });
  return deriveLearnerState({
    learningProfileId: String(profile._id),
    computedAt: input.presentationNow,
    profileCreatedAt: profile.createdAt,
    state,
  });
}

const getSnapshot = internalQuery({
  args: {
    learningProfileId: v.id("learningProfiles"),
    presentationNow: v.optional(v.number()),
    timeZone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await learnerStateSnapshot(ctx, {
      learningProfileId: args.learningProfileId,
      presentationNow: args.presentationNow ?? Date.now(),
      timeZone: args.timeZone,
    });
  },
});

export {
  getSnapshot,
};
