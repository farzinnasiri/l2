import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export async function addressedCommitmentIdsForPlan(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  commitments: ReadonlyArray<{ id: string }>,
) {
  const addressed = new Set<string>();
  for (const commitment of commitments) {
    const existing = await ctx.db
      .query("learningGoalAttempts")
      .withIndex("by_learningProfileId_and_commitmentId", (q) =>
        q
          .eq("learningProfileId", learningProfileId)
          .eq("commitmentId", commitment.id),
      )
      .take(1);
    if (existing.length > 0) addressed.add(commitment.id);
  }
  return addressed;
}
