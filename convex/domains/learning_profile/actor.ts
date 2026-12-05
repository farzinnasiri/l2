import { ConvexError, v, type Infer } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

export type LearnerActor = { kind: "learner"; userId: Id<"users"> };
export type L2Actor = Infer<typeof l2ActorValidator>;
export type SystemActor = { kind: "system"; trigger: string };
export type Actor = LearnerActor | L2Actor | SystemActor;

export const l2ActorValidator = v.object({
  kind: v.literal("l2"),
  learningProfileId: v.id("learningProfiles"),
  runId: v.string(),
});

export async function learnerActor(ctx: QueryCtx | MutationCtx): Promise<LearnerActor> {
  return { kind: "learner", userId: await requireUserId(ctx) };
}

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
