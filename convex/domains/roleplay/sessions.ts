import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireOwnedProfileRecord } from "../learning_profile/ownership";

export async function requireOwnedRoleplaySession(ctx: QueryCtx | MutationCtx, roleplaySessionId: Id<"roleplaySessions">) {
  return await requireOwnedProfileRecord(ctx, await ctx.db.get(roleplaySessionId), "Roleplay not found");
}
