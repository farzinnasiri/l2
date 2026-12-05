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
  const schedule = await ctx.db.query("coachSchedules")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", input.learningProfileId))
    .unique();
  const timeZone = input.timeZone ?? learnerTimeZone(profile);
  const [state, attendedAppointments, missedAppointments] = await Promise.all([
    collectLearningPlanState(ctx, {
      userId: profile.userId,
      learningProfileId: profile._id,
      localDate: localDateAt(input.presentationNow, timeZone),
      timeZone,
      now: input.presentationNow,
    }),
    ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "attended")
        .gte("startAt", input.presentationNow - 28 * 86_400_000)
        .lte("startAt", input.presentationNow))
      .order("desc")
      .take(12),
    ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "missed")
        .gte("startAt", input.presentationNow - 28 * 86_400_000)
        .lte("startAt", input.presentationNow))
      .order("desc")
      .take(12),
  ]);
  const appointments = [...attendedAppointments, ...missedAppointments]
    .sort((left, right) => right.startAt - left.startAt)
    .slice(0, 12);
  return deriveLearnerState({
    learningProfileId: String(profile._id),
    computedAt: input.presentationNow,
    profileCreatedAt: profile.createdAt,
    state,
    schedule,
    appointments,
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
