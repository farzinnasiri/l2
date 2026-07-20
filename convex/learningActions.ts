import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import { requireCompletedLearningProfile } from "./learningProfiles";
import {
  applyLearningFocusProposals,
  listLearningFocuses,
  listLearningFocusesForReview,
} from "./domains/learning_plan/learning_focus";

const proposalValidator = v.object({
  actionId: v.optional(v.id("learningActions")),
  canonicalIssue: v.string(),
  title: v.string(),
  detail: v.string(),
});

export const listForReviewer = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await listLearningFocusesForReview(ctx, learningProfile._id);
  },
});

export const list = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await listLearningFocuses(ctx, learningProfile._id);
  },
});

export const applyReviewProposals = internalMutation({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    proposals: v.array(proposalValidator),
  },
  handler: async (ctx, args) => {
    return await applyLearningFocusProposals(ctx, {
      roleplaySessionId: args.roleplaySessionId,
      proposals: args.proposals.map(({ actionId, ...proposal }) => ({
        ...proposal,
        learningFocusId: actionId,
      })),
    });
  },
});
