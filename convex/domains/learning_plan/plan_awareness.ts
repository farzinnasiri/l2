import { v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import { FEATURES } from "../../../src/constants/features";
import { localDateAt } from "../../platform/time/local_calendar";
import { planAwareness } from "../../../src/domains/learning-plan/plan-awareness";
import { addressedCommitmentIdsForPlan } from "./addressed_commitments";
import { coachAppointmentHistory } from "../coach_access/appointment_history";

const planAwarenessResult = v.union(
  v.null(),
  v.object({
    localDate: v.string(),
    goals: v.array(v.object({
      title: v.string(),
      targetDate: v.union(v.string(), v.null()),
    })),
    nearest: v.union(
      v.null(),
      v.object({
        title: v.string(),
        targetDate: v.string(),
        goalTitle: v.string(),
        proof: v.string(),
        timing: v.union(v.literal("upcoming"), v.literal("due"), v.literal("overdue")),
      }),
    ),
    later: v.array(v.object({
      title: v.string(),
      targetDate: v.string(),
    })),
  }),
);

const getForPrompt = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.object({
    timeZone: v.string(),
    awareness: planAwarenessResult,
  }),
  handler: async (ctx, args) => {
    const now = Date.now();
    const history = await coachAppointmentHistory(ctx, args.learningProfileId, {
      sinceAt: now - 28 * 86_400_000,
      now,
    });
    const timeZone = history.timeZone;
    if (!FEATURES.COORDINATED_LEARNING_PLAN_ENABLED) {
      return { timeZone, awareness: null };
    }
    const agreement = await ctx.db.query("learningPlanAgreements")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId))
      .unique();
    const plan = agreement?.agreed;
    if (!plan) return { timeZone, awareness: null };
    const addressed = await addressedCommitmentIdsForPlan(
      ctx,
      args.learningProfileId,
      plan.commitments ?? [],
    );
    return {
      timeZone,
      awareness: planAwareness(plan, addressed, localDateAt(now, timeZone)),
    };
  },
});

export { getForPrompt };
