import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export type LearningFocusObservation = {
  learningFocusId?: Id<"learningActions">;
  canonicalIssue: string;
  title: string;
  detail: string;
  evidence: string;
};

export async function applyLearningFocusObservation(
  ctx: MutationCtx,
  input: { roleplaySessionId: Id<"roleplaySessions">; observation: LearningFocusObservation | null },
) {
  if (!input.observation) return [];
  const session = await ctx.db.get(input.roleplaySessionId);
  if (!session) throw new ConvexError("Roleplay session not found");
  const learningProfile = await ctx.db.get(session.learningProfileId);
  if (!learningProfile) throw new ConvexError("Learning profile not found");

  const now = Date.now();
  const observation = input.observation;
  let learningFocus = observation.learningFocusId
    ? await ctx.db.get(observation.learningFocusId)
    : null;
  if (learningFocus && learningFocus.learningProfileId !== session.learningProfileId) {
    throw new ConvexError("Learning focus not found");
  }
  if (!learningFocus) {
    learningFocus = await ctx.db
      .query("learningActions")
      .withIndex("by_learningProfileId_and_canonicalIssue", (q) =>
        q.eq("learningProfileId", session.learningProfileId).eq("canonicalIssue", observation.canonicalIssue),
      )
      .unique();
  }

  if (learningFocus) {
    const existingEvidence = await ctx.db
      .query("learningFocusEvidence")
      .withIndex("by_learningFocusId_and_roleplaySessionId", (q) =>
        q.eq("learningFocusId", learningFocus!._id).eq("roleplaySessionId", input.roleplaySessionId),
      )
      .unique();
    if (existingEvidence) {
      return [{ title: learningFocus.title, detail: learningFocus.detail, count: learningFocus.occurrenceCount }];
    }
    const occurrenceCount = learningFocus.occurrenceCount + 1;
    await ctx.db.insert("learningFocusEvidence", {
      learningProfileId: session.learningProfileId,
      learningFocusId: learningFocus._id,
      roleplaySessionId: input.roleplaySessionId,
      evidence: observation.evidence,
      observedAt: now,
      createdAt: now,
    });
    await ctx.db.patch(learningFocus._id, {
      title: observation.title,
      detail: observation.detail,
      occurrenceCount,
      lastSeenAt: now,
      updatedAt: now,
    });
    if (occurrenceCount === 2) {
      const coachBrief = await ctx.db
        .query("coachBriefs")
        .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", session.learningProfileId))
        .unique();
      if (coachBrief) await ctx.db.patch(coachBrief._id, { dirty: true, updatedAt: now });
    }
    return [{ title: observation.title, detail: observation.detail, count: occurrenceCount }];
  }

  const learningFocusId = await ctx.db.insert("learningActions", {
    learningProfileId: session.learningProfileId,
    language: learningProfile.language,
    canonicalIssue: observation.canonicalIssue,
    title: observation.title,
    detail: observation.detail,
    occurrenceCount: 1,
    lastSeenAt: now,
    createdAt: now,
    updatedAt: now,
  });
  await ctx.db.insert("learningFocusEvidence", {
    learningProfileId: session.learningProfileId,
    learningFocusId,
    roleplaySessionId: input.roleplaySessionId,
    evidence: observation.evidence,
    observedAt: now,
    createdAt: now,
  });
  return [{ title: observation.title, detail: observation.detail, count: 1 }];
}

export async function listLearningFocuses(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const learningFocuses = await ctx.db
    .query("learningActions")
    .withIndex("by_learningProfileId_and_lastSeenAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .take(200);

  return learningFocuses
    .filter((learningFocus) => learningFocus.occurrenceCount >= 2)
    .sort((a, b) => b.occurrenceCount - a.occurrenceCount || b.lastSeenAt - a.lastSeenAt)
    .map((learningFocus) => ({
      id: learningFocus._id,
      title: learningFocus.title,
      detail: learningFocus.detail,
      count: learningFocus.occurrenceCount,
      lastSeenAt: learningFocus.lastSeenAt,
    }));
}

export async function listLearningFocusesForReview(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const learningFocuses = await ctx.db
    .query("learningActions")
    .withIndex("by_learningProfileId_and_lastSeenAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .order("desc")
    .take(200);

  return learningFocuses.filter((learningFocus) => learningFocus.occurrenceCount >= 2).map((learningFocus) => ({
    id: learningFocus._id,
    canonicalIssue: learningFocus.canonicalIssue,
    title: learningFocus.title,
    detail: learningFocus.detail,
    count: learningFocus.occurrenceCount,
  }));
}
