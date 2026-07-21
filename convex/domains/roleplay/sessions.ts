import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

export async function requireOwnedRoleplaySession(
  ctx: QueryCtx | MutationCtx,
  roleplaySessionId: Id<"roleplaySessions">,
) {
  const session = await ctx.db.get(roleplaySessionId);
  if (!session) throw new ConvexError("Roleplay not found");
  const userId = await requireUserId(ctx);
  const learningProfile = await ctx.db.get(session.learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) {
    throw new ConvexError("Roleplay not found");
  }
  return { session, userId, learningProfile };
}
