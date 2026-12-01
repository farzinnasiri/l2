import { v } from "convex/values";
import { internalQuery, query } from "../../_generated/server";
import { learnerOutcomeBlockerValidator, learnerOutcomeResultValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import {
  buildActiveOutcomeFocusPrompt,
  listProfileOutcomeSummaries,
  type ActiveOutcomeFocus,
  type OutcomeSummary,
} from "./outcomes";

const outcomeSummaryValidator = v.object({
  outcomeKey: v.string(),
  stage: v.union(
    v.literal("none"),
    v.literal("modeled"),
    v.literal("assisted"),
    v.literal("independent"),
    v.literal("transferred"),
  ),
  writtenTransferred: v.boolean(),
  spokenTransferred: v.boolean(),
  latestResult: v.union(learnerOutcomeResultValidator, v.null()),
  latestBlocker: v.union(learnerOutcomeBlockerValidator, v.null()),
  latestAttemptedAt: v.union(v.number(), v.null()),
  dueForTransferAt: v.union(v.number(), v.null()),
});

export const getOutcomeSummary = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.array(outcomeSummaryValidator),
  handler: async (ctx, { learningProfileId }): Promise<OutcomeSummary[]> => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    return listProfileOutcomeSummaries(ctx, learningProfileId, Date.now());
  },
});

export const getActiveFocusForPrompt = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.object({
    promptLine: v.union(v.string(), v.null()),
    dueOutcomeKey: v.union(v.string(), v.null()),
    latestBlocker: v.union(learnerOutcomeBlockerValidator, v.null()),
    allowRepeatOutcomeKey: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, { learningProfileId }): Promise<ActiveOutcomeFocus> => {
    const now = Date.now();
    const summaries = await listProfileOutcomeSummaries(ctx, learningProfileId, now);
    return buildActiveOutcomeFocusPrompt(summaries, now);
  },
});
