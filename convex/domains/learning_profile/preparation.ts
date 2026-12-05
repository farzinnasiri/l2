import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { learningProfilePreparationVolume } from "../../../shared/learning-profile/preparation_volume";

export const PREPARATION_MAX_ATTEMPTS = 3;
export const PREPARATION_LEASE_MS = 10 * 60 * 1000;
export const PREPARATION_WITHOUT_READINGS = 2;

export function learningProfilePreparationIsReady(
  preparation: Doc<"learningProfilePreparations">,
) {
  return preparation.status === "ready"
    && preparation.generatedTermCount === preparation.requestedTermCount
    && preparation.generatedReadingCount === preparation.requestedReadingCount
    && Boolean(preparation.learningPlanId);
}

export async function selectLearningProfilePreparation(
  ctx: MutationCtx,
  learningProfile: Doc<"learningProfiles">,
): Promise<boolean> {
  if (learningProfile.setupStatus !== "completed") {
    return false;
  }

  const existing = await ctx.db
    .query("learningProfilePreparations")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", learningProfile._id),
    )
    .unique();
  if (existing) return false;

  const volume = learningProfilePreparationVolume(
    learningProfile.trainingRhythm ?? "flow",
  );
  const now = Date.now();
  await ctx.db.insert("learningProfilePreparations", {
    learningProfileId: learningProfile._id,
    status: "selected",
    preparationVersion: PREPARATION_WITHOUT_READINGS,
    requestedTermCount: volume.termCount,
    requestedReadingCount: 0,
    generatedTermCount: 0,
    generatedReadingCount: 0,
    attemptCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  return true;
}

export async function ensureLearningProfilePreparation(
  ctx: MutationCtx,
  learningProfile: Doc<"learningProfiles">,
  retry = false,
): Promise<boolean> {
  if (learningProfile.setupStatus !== "completed") {
    return false;
  }

  const existing = await ctx.db
    .query("learningProfilePreparations")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", learningProfile._id),
    )
    .unique();
  if (!existing || learningProfilePreparationIsReady(existing) || (
    existing
    && existing.status !== "selected"
    && existing.status !== "ready"
    && existing.status !== "failed"
    && Date.now() - existing.updatedAt < PREPARATION_LEASE_MS
  )) {
    return false;
  }
  const attemptLimit = existing.attemptLimit ?? PREPARATION_MAX_ATTEMPTS;
  const renewAttempts = retry && existing.status === "failed"
    && existing.attemptCount >= attemptLimit;
  if (existing.attemptCount >= attemptLimit && !renewAttempts) {
    return false;
  }

  const now = Date.now();
  await ctx.db.patch(existing._id, {
    status: "pending",
    attemptLimit: renewAttempts
      ? existing.attemptCount + PREPARATION_MAX_ATTEMPTS
      : attemptLimit,
    error: undefined,
    updatedAt: now,
  });
  await ctx.scheduler.runAfter(
    0,
    internal.domains.learning_profile.preparation_actions_interface.run,
    { learningProfileId: learningProfile._id },
  );
  return true;
}
