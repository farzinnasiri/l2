"use node";

import { v } from "convex/values";
import { action } from "../../_generated/server";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { draftCustomChallenge } from "./challenge_builder";
import { customChallengeValidator, withoutAuthoringFields } from "./challenge_validators";

/** Make a Challenge with L2: write a draft from the learner's goal. Locking in saves it. */
export const make = action({
  args: {
    learningProfileId: v.id("learningProfiles"),
    goal: v.string(),
    days: v.number(),
    depth: v.union(v.literal("short"), v.literal("full")),
  },
  returns: v.object({ ...customChallengeValidator.fields, endsOnIfStartedToday: v.string() }),
  handler: async (ctx, args) => {
    const event = createConvexWideEvent("make_challenge")
      .set("event.source", "server")
      .set("learning_profile.id", String(args.learningProfileId))
      .set("challenge.days", args.days)
      .set("challenge.depth", args.depth)
      .startTiming("total");
    try {
      const { challenge, endsOnIfStartedToday } = await draftCustomChallenge(ctx, args);
      event.set("challenge.key", challenge.challengeKey).set("challenge.steps", challenge.steps.length).success();
      const { steps, ...rest } = challenge;
      return { ...rest, steps: steps.map(withoutAuthoringFields), endsOnIfStartedToday };
    } catch (error) {
      event.failure(error instanceof Error ? error : "Make a Challenge failed", "make-challenge-failed");
      throw error;
    } finally {
      event.endTiming("total");
      await scheduleWideEvent(ctx, event);
    }
  },
});
