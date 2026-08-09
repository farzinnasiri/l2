import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

export async function requireOwnedSceneDescriptionSession(
  ctx: QueryCtx | MutationCtx,
  sceneDescriptionSessionId: Id<"sceneDescriptionSessions">,
) {
  const userId = await requireUserId(ctx);
  const session = await ctx.db.get(sceneDescriptionSessionId);
  if (!session) throw new ConvexError("Scene Description Session not found");
  const profile = await ctx.db.get(session.learningProfileId);
  if (!profile || profile.userId !== userId) {
    throw new ConvexError("Scene Description Session not found");
  }
  return { userId, profile, session };
}
