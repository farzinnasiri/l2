import { v } from "convex/values";
import { internalMutation, query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import {
  applyLearningFocusProposals,
  listLearningFocuses,
  listLearningFocusesForReview,
} from "./learning_focus";

const proposalValidator = v.object({
  learningFocusId: v.optional(v.id("learningActions")),
  canonicalIssue: v.string(),
  title: v.string(),
  detail: v.string(),
});

const listForReviewer = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await listLearningFocusesForReview(ctx, learningProfile._id);
  },
});

const list = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await listLearningFocuses(ctx, learningProfile._id);
  },
});

const applyReviewProposals = internalMutation({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    proposals: v.array(proposalValidator),
  },
  handler: async (ctx, args) => {
    return await applyLearningFocusProposals(ctx, {
      roleplaySessionId: args.roleplaySessionId,
      proposals: args.proposals,
    });
  },
});

export {
  listForReviewer,
  list,
  applyReviewProposals,
};
