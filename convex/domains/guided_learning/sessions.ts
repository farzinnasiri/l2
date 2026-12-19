import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireOwnedProfileRecord } from "../learning_profile/ownership";

export async function requireOwnedGuidedLearningSession(
  ctx: QueryCtx | MutationCtx,
  sessionId: Id<"guidedLearningSessions">,
) {
  return await requireOwnedProfileRecord(ctx, await ctx.db.get(sessionId), "Learning session not found");
}

/** For internal steps that run after an owner-checked entry point, including scheduled jobs that have no signed-in user. */
export async function storedGuidedLearningSession(ctx: QueryCtx | MutationCtx, sessionId: Id<"guidedLearningSessions">) {
  const session = await ctx.db.get(sessionId);
  if (!session) throw new ConvexError("Learning session not found");
  return session;
}
