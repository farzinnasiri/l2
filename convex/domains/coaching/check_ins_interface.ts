import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalMutation, internalQuery, query } from "../../_generated/server";
import { checkInFactsValidator, checkInReasonValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { checkInRun, claimCheckIn, deliverCheckIn, todaysCheckIn } from "./check_ins";
import { learnerBand } from "../learning_profile/learner";

export const sweep = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const agreements = await ctx.db.query("planAgreements").withIndex("by_status", (q) => q.eq("status", "active")).take(500);
    const learningProfileIds = new Set(agreements.map((agreement) => agreement.learningProfileId));
    const devices = await ctx.db.query("pushDevices").withIndex("by_disabledAt", (q) => q.eq("disabledAt", undefined)).take(1000);
    for (const userId of new Set(devices.map((device) => device.userId))) {
      const user = await ctx.db.get(userId);
      const latest = user?.activeLearningProfileId ? null : await ctx.db.query("learningProfiles")
        .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
        .order("desc")
        .first();
      const learningProfileId = user?.activeLearningProfileId ?? latest?._id;
      if (learningProfileId) learningProfileIds.add(learningProfileId);
    }
    for (const learningProfileId of learningProfileIds) {
      await ctx.scheduler.runAfter(0, internal.domains.coaching.check_ins_interface.consider, { learningProfileId });
    }
    return learningProfileIds.size;
  },
});

export const consider = internalMutation({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile) return null;
    const runId = await claimCheckIn(ctx, learningProfile, Date.now());
    if (runId) await ctx.scheduler.runAfter(0, internal.domains.coaching.check_in_actions_interface.write, { runId });
    return runId;
  },
});

export const claimed = internalQuery({
  args: { runId: v.string() },
  returns: v.union(v.null(), v.object({
    facts: checkInFactsValidator,
    learningProfileId: v.id("learningProfiles"),
    language: v.string(),
    proficiency: v.number(),
    displayName: v.optional(v.string()),
  })),
  handler: async (ctx, args) => {
    const claim = await checkInRun(ctx, args.runId);
    if (!claim) return null;
    return {
      facts: claim.facts,
      learningProfileId: claim.learningProfile._id,
      language: claim.learningProfile.language,
      proficiency: learnerBand(claim.learningProfile),
      displayName: claim.displayName,
    };
  },
});

export const deliver = internalMutation({
  args: { runId: v.string(), text: v.string(), traceId: v.optional(v.string()) },
  returns: v.union(v.id("coachSessions"), v.null()),
  handler: async (ctx, args) => await deliverCheckIn(ctx, { ...args, now: Date.now() }),
});

export const getToday = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.union(v.null(), v.object({ coachSessionId: v.id("coachSessions"), text: v.string(), reason: checkInReasonValidator })),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await todaysCheckIn(ctx, learningProfile, Date.now());
  },
});
