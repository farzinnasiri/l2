import { v } from "convex/values";
import { internalMutation, mutation, query } from "../../_generated/server";
import { learnerActor, l2ActorValidator } from "../learning_profile/actor";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { learnerDay } from "../learning_profile/clock";
import { l2SwapActivity, planChangeView, todaysPlanChanges, undoPlanChange } from "./plan_changes";

const familyValidator = v.union(v.literal("retrieval"), v.literal("input"), v.literal("production"), v.literal("repair"), v.literal("capture"));

const planChangeViewValidator = v.object({
  id: v.id("planChanges"),
  note: v.string(),
  before: v.string(),
  after: v.string(),
  status: v.union(v.literal("applied"), v.literal("undone")),
  canUndo: v.boolean(),
  createdAt: v.number(),
});

export const l2Swap = internalMutation({
  args: {
    actor: l2ActorValidator,
    activityId: v.id("masteryMissions"),
    revision: v.number(),
    family: v.union(familyValidator, v.null()),
    note: v.string(),
    operationKey: v.string(),
    generalConversationId: v.id("chatSessions"),
  },
  returns: v.object({ changeId: v.id("planChanges"), before: v.string(), after: v.string() }),
  handler: async (ctx, { actor, ...input }) => {
    const change = await l2SwapActivity(ctx, actor, { ...input, now: Date.now() });
    return { changeId: change._id, before: change.before.title, after: change.after.title };
  },
});

export const undo = mutation({
  args: { changeId: v.id("planChanges") },
  returns: planChangeViewValidator,
  handler: async (ctx, args) => {
    const change = await undoPlanChange(ctx, await learnerActor(ctx), args.changeId, Date.now());
    return planChangeView(change, await ctx.db.get(change.after.activityId));
  },
});

export const listToday = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.array(planChangeViewValidator),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const plan = await ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("localDate", learnerDay(learningProfile).localDate))
      .unique();
    return plan ? await todaysPlanChanges(ctx, plan._id) : [];
  },
});
