import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

type ReadCtx = QueryCtx | MutationCtx;

export async function requireOwnedLearningProfile(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const userId = await requireUserId(ctx);
  const learningProfile = await ctx.db.get(learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) {
    throw new ConvexError("Learning profile not found");
  }
  return { userId, learningProfile };
}

export async function requireCompletedLearningProfile(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const owned = await requireOwnedLearningProfile(ctx, learningProfileId);
  if (owned.learningProfile.setupStatus !== "completed") {
    throw new ConvexError("Complete this language setup first");
  }
  return owned;
}

export async function profileForLanguage(
  ctx: ReadCtx,
  userId: Id<"users">,
  language: Doc<"learningProfiles">["language"],
) {
  return await ctx.db
    .query("learningProfiles")
    .withIndex("by_userId_and_language", (q) =>
      q.eq("userId", userId).eq("language", language),
    )
    .unique();
}

/** Loads a record that belongs to a Learning Profile and checks the profile is the caller's. Each table keeps its own not-found message. */
export async function requireOwnedProfileRecord<D extends { learningProfileId: Id<"learningProfiles"> }>(
  ctx: ReadCtx,
  record: D | null,
  notFound: string,
) {
  if (!record) throw new ConvexError(notFound);
  const userId = await requireUserId(ctx);
  const learningProfile = await ctx.db.get(record.learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) throw new ConvexError(notFound);
  return { session: record, userId, learningProfile };
}
