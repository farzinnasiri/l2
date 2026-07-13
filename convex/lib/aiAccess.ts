import { ConvexError } from "convex/values";
import type { ActionCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { api, internal } from "../_generated/api";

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
): Promise<Doc<"users">> {
  const profile = await ctx.runQuery(api.users.getCurrentProfile, {});
  if (!profile || profile.onboardingStatus !== "completed") throw new ConvexError("Complete onboarding first.");
  await ctx.runMutation(internal.aiUsage.consume, {
    date: new Date().toISOString().slice(0, 10),
    kind,
    limit: dailyLimit,
  });
  return profile;
}
