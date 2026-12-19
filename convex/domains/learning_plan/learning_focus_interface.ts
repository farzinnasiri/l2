import { v } from "convex/values";
import { query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import {
  listLearningFocusesForReview,
} from "./learning_focus";

const listForReviewer = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await listLearningFocusesForReview(ctx, learningProfile._id);
  },
});

export {
  listForReviewer,
};
