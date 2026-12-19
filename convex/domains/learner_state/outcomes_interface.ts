import { v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import { learnerOutcomeBlockerValidator } from "../../schemaValidators";
import {
  buildActiveOutcomeFocusPrompt,
  listProfileOutcomeSummaries,
  type ActiveOutcomeFocus,
  } from "./outcomes";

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
