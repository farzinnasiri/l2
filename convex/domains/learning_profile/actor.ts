import { ConvexError, v, type Infer } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

/**
 * Who is asking. Public functions act for the signed-in learner. L2 acts inside
 * one run for one Learning Profile. Scheduled work acts as the system. An
 * operation L2 may never do alone accepts only `LearnerActor`.
 */
export type LearnerActor = { kind: "learner"; userId: Id<"users"> };
export type L2Actor = Infer<typeof l2ActorValidator>;
export type SystemActor = { kind: "system"; trigger: string };
export type Actor = LearnerActor | L2Actor | SystemActor;

/** Internal functions L2 calls take this; a client can never send it. */
export const l2ActorValidator = v.object({
  kind: v.literal("l2"),
  learningProfileId: v.id("learningProfiles"),
  runId: v.string(),
});

/** The signed-in learner. Only public function handlers call this. */
export async function learnerActor(ctx: QueryCtx | MutationCtx): Promise<LearnerActor> {
  return { kind: "learner", userId: await requireUserId(ctx) };
}

/** The completed Learning Profile this actor may use. */
export async function actorLearningProfile(
  ctx: QueryCtx | MutationCtx,
  actor: Actor,
  learningProfileId: Id<"learningProfiles">,
): Promise<Doc<"learningProfiles">> {
  const learningProfile = await ctx.db.get(learningProfileId);
  const allowed = learningProfile && (
    actor.kind === "system"
    || (actor.kind === "learner" ? learningProfile.userId === actor.userId : actor.learningProfileId === learningProfileId)
  );
  if (!allowed) throw new ConvexError("Learning profile not found");
  if (learningProfile.setupStatus !== "completed") throw new ConvexError("Complete this language setup first");
  return learningProfile;
}
