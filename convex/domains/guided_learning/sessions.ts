import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

export async function requireOwnedGuidedLearningSession(
  ctx: QueryCtx | MutationCtx,
  sessionId: Id<"guidedLearningSessions">,
) {
  const session = await ctx.db.get(sessionId);
  if (!session) throw new ConvexError("Learning session not found");
  const userId = await requireUserId(ctx);
  const learningProfile = await ctx.db.get(session.learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) {
    throw new ConvexError("Learning session not found");
  }
  return { session, userId, learningProfile };
}
