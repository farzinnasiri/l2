import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireOwnedProfileRecord } from "../learning_profile/ownership";

export async function requireOwnedSceneDescriptionSession(
  ctx: QueryCtx | MutationCtx,
  sceneDescriptionSessionId: Id<"sceneDescriptionSessions">,
) {
  const { learningProfile: profile, ...owned } = await requireOwnedProfileRecord(ctx, await ctx.db.get(sceneDescriptionSessionId), "Scene Description Session not found");
  return { ...owned, profile };
}
