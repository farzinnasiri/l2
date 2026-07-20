import { ConvexError } from "convex/values";
import type { ActionCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { api, internal } from "../../_generated/api";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";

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
    ctx.runQuery(internal.accessPlans.getCurrentAccount, {}),
    learningProfileId
      ? ctx.runQuery(api.learningProfiles.get, { learningProfileId })
      : ctx.runQuery(api.learningProfiles.getActive, {}),
  ]);
  if (!account || !learningProfile || learningProfile.setupStatus !== "completed") {
    throw new ConvexError("Complete this language setup first.");
  }
  const date = new Date().toISOString().slice(0, 10);
  if (account.unrestrictedAccess) {
    await ctx.runMutation(internal.aiUsage.record, { date, kind });
  } else {
    await ctx.runMutation(internal.aiUsage.consume, { date, kind, limit: dailyLimit });
  }
  return {
    ...account,
    learningProfileId: learningProfile._id,
    targetLanguage: learningProfile.language,
    proficiency: learningProfile.proficiency ?? 1,
    domains: learningProfile.domains ?? [],
    interests: learningProfile.interests ?? [],
    persona: learningProfile.persona ?? 1,
    learningGoals: learningProfile.learningGoals ?? [],
    trainingRhythm: learningProfile.trainingRhythm ?? "flow",
    exposureChannels: learningProfile.exposureChannels ?? ["l2_only"],
  };
}
