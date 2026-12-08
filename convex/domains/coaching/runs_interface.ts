import { v } from "convex/values";
import { internalMutation, query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import {
  l2RunActivityValidator,
  l2RunDecisionValidator,
  l2RunFactsValidator,
  l2RunTriggerValidator,
} from "../../schemaValidators";
import { currentWork, failStalledRuns, finishRun, noteRunActivity, recordRunOperation, startRun, wipeExpiredRuns } from "./runs";

export const start = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), runId: v.string(), trigger: l2RunTriggerValidator, activity: l2RunActivityValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    await startRun(ctx, { ...args, now: Date.now() });
    return null;
  },
});

export const noteActivity = internalMutation({
  args: { runId: v.string(), activity: l2RunActivityValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    await noteRunActivity(ctx, args.runId, args.activity);
    return null;
  },
});

export const recordOperation = internalMutation({
  args: { runId: v.string(), name: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await recordRunOperation(ctx, args.runId, args.name, Date.now());
    return null;
  },
});

export const finish = internalMutation({
  args: {
    runId: v.string(),
    status: v.union(v.literal("done"), v.literal("failed")),
    facts: v.optional(l2RunFactsValidator),
    decision: v.optional(l2RunDecisionValidator),
    feature: v.optional(v.string()),
    traceId: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await finishRun(ctx, { ...args, now: Date.now() });
    return null;
  },
});

export const sweep = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    await failStalledRuns(ctx, now);
    await wipeExpiredRuns(ctx, now);
    return null;
  },
});

export const getCurrentWork = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.union(v.null(), v.object({ activity: l2RunActivityValidator, line: v.string(), since: v.number(), clientTurnId: v.union(v.string(), v.null()) })),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await currentWork(ctx, learningProfile._id);
  },
});
