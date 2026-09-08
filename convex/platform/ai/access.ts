import { ConvexError } from "convex/values";
import type { ActionCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { internal } from "../../_generated/api";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";
import { desiredLanguageSelfForCompletedProfile } from "../../domains/learning_profile/desired_language_self";

export const MAX_CHAT_MESSAGE_CHARACTERS = 10_000;

export function boundedText(value: string, name: string, maxLength: number) {
  const text = value.trim();
  if (!text) throw new ConvexError(`${name} is required`);
  if (text.length > maxLength) throw new ConvexError(`${name} is too long`);
  return text;
}

export async function requireAiAccess(
  ctx: ActionCtx,
  kind: string,
  dailyLimit: number,
  learningProfileId?: Id<"learningProfiles">,
): Promise<CoachProfile> {
  const [account, learningProfile] = await Promise.all([
    ctx.runQuery(internal.domains.access.access_plans_interface.getCurrentAccount, {}),
    ctx.runQuery(internal.domains.learning_profile.interface.getStored, { learningProfileId }),
  ]);
  if (!account || !learningProfile || learningProfile.setupStatus !== "completed") {
    throw new ConvexError("Complete this language setup first.");
  }
  const date = new Date().toISOString().slice(0, 10);
  if (account.unrestrictedAccess) {
    await ctx.runMutation(internal.domains.coach_access.ai_usage_interface.record, { date, kind });
  } else {
    await ctx.runMutation(internal.domains.coach_access.ai_usage_interface.consume, { date, kind, limit: dailyLimit });
  }
  return {
    ...account,
    learningProfileId: learningProfile._id,
    learningLanguage: learningProfile.language,
    proficiencyLevel: learningProfile.proficiency ?? 1,
    interestAreas: learningProfile.domains ?? [],
    interests: learningProfile.interests ?? [],
    coachStyle: learningProfile.persona ?? 1,
    languageArchetype: learningProfile.languageArchetype ?? null,
    desiredLanguageSelf: desiredLanguageSelfForCompletedProfile(learningProfile),
    trainingRhythm: learningProfile.trainingRhythm ?? "flow",
    exposureChannels: learningProfile.exposureChannels ?? ["l2_only"],
    accessPlanKey: account.accessPlanKey,
  };
}
