import { v } from "convex/values";
import { internalMutation, query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import {
  applyLearningFocusObservation,
  listLearningFocuses,
  listLearningFocusesForReview,
} from "./learning_focus";

const observationValidator = v.object({
  learningFocusId: v.optional(v.id("learningActions")),
  canonicalIssue: v.string(),
  title: v.string(),
  detail: v.string(),
  evidence: v.string(),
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

const applyReviewObservation = internalMutation({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    observation: v.union(observationValidator, v.null()),
  },
  handler: async (ctx, args) => {
    return await applyLearningFocusObservation(ctx, {
      roleplaySessionId: args.roleplaySessionId,
      observation: args.observation,
    });
  },
});

export {
  listForReviewer,
  list,
  applyReviewObservation,
};
