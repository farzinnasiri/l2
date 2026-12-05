"use node";

import { ConvexError } from "convex/values";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import type { ActionCtx } from "../../_generated/server";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { proficiencyBand } from "../../../shared/learning-profile/proficiency";
import type { AuthoredChallenge } from "../../../shared/challenges/model";
import {
  madeChallengeSchema,
  makeChallengePrompt,
  normalizeMadeChallenge,
  type MadeChallengeDepth,
} from "../../../shared/challenges/make_challenge";
import { CHALLENGE_LIMITS } from "../../../shared/challenges/validate";
import { CUSTOM_CHALLENGE_PREFIX } from "./lock_in";

export const MAKE_CHALLENGE_DAILY_LIMIT = 12;
const MAX_GOAL_CHARACTERS = 600;

/**
 * L2 writes a Challenge for the learner's goal and keeps it as a draft. Shared
 * by the Make a Challenge screen and Main Chat.
 */
export async function draftCustomChallenge(ctx: Pick<ActionCtx, "runQuery" | "runMutation">, input: {
  learningProfileId: Id<"learningProfiles">;
  goal: string;
  days: number;
  depth: MadeChallengeDepth;
  correlationId?: string;
}): Promise<{ challenge: AuthoredChallenge; endsOnIfStartedToday: string }> {
  const goal = boundedText(input.goal, "Goal", MAX_GOAL_CHARACTERS);
  const days = Math.round(input.days);
  if (days < CHALLENGE_LIMITS.minDays || days > CHALLENGE_LIMITS.maxDays) throw new ConvexError("Choose between 3 and 21 days");
  const profile = await requireAiAccess(ctx as ActionCtx, "make_challenge", MAKE_CHALLENGE_DAILY_LIMIT, input.learningProfileId);
  const existingLabels = await ctx.runQuery(api.domains.vocabulary.interface.listLabels, { learningProfileId: input.learningProfileId });
  const languageName = LANGUAGES[profile.learningLanguage as keyof typeof LANGUAGES]?.label ?? profile.learningLanguage;
  const challengeKey = `${CUSTOM_CHALLENGE_PREFIX}${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
  const prompt = makeChallengePrompt({
    languageName, proficiencyBand: proficiencyBand(profile.proficiencyLevel), goal, days, depth: input.depth, existingLabels,
  });
  const draft = await withL2AiTrace({
    actorId: String(profile._id),
    feature: "make_challenge",
    correlationId: input.correlationId ?? challengeKey,
    contentPolicy: "full",
    properties: { "challenge.days": days, "challenge.depth": input.depth, "learner.proficiency": profile.proficiencyLevel },
  }, () => structuredOutput(madeChallengeSchema, [
    { role: "system", content: prompt },
    { role: "user", content: goal },
  ], { name: "make_challenge", model: "learningPlan", temperature: 0.5, maxTokens: 8_000, accessPlanKey: profile.accessPlanKey }));
  let challenge: AuthoredChallenge;
  try {
    challenge = normalizeMadeChallenge(draft, { challengeKey, language: profile.learningLanguage, days, depth: input.depth });
  } catch (cause) {
    console.error("make_challenge draft rejected", cause instanceof Error ? cause.message : cause);
    throw new ConvexError("L2 couldn't turn that into a challenge. Try saying what you want to do, and where.");
  }
  const { endsOnIfStartedToday } = await ctx.runMutation(internal.domains.learning_plan.challenges_interface.saveCustomDraft, {
    learningProfileId: input.learningProfileId, request: goal, challenge,
  });
  return { challenge, endsOnIfStartedToday };
}
