import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export type LearningFocusProposal = {
  learningFocusId?: Id<"learningActions">;
  canonicalIssue: string;
  title: string;
  detail: string;
};

export async function applyLearningFocusProposals(
  ctx: MutationCtx,
  input: { roleplaySessionId: Id<"roleplaySessions">; proposals: LearningFocusProposal[] },
) {
  const session = await ctx.db.get(input.roleplaySessionId);
  if (!session) throw new ConvexError("Roleplay session not found");
  const learningProfile = await ctx.db.get(session.learningProfileId);
  if (!learningProfile) throw new ConvexError("Learning profile not found");

  const now = Date.now();
  const seen = new Set<string>();
  const learningFocuses = [];
  for (const proposal of input.proposals) {
    const key = proposal.learningFocusId ?? proposal.canonicalIssue;
    if (seen.has(key)) continue;
    seen.add(key);
    let learningFocus = proposal.learningFocusId
      ? await ctx.db.get(proposal.learningFocusId)
      : null;
    if (learningFocus && learningFocus.learningProfileId !== session.learningProfileId) {
      throw new ConvexError("Learning focus not found");
    }
    if (!learningFocus) {
      learningFocus = await ctx.db
        .query("learningActions")
        .withIndex("by_learningProfileId_and_canonicalIssue", (q) =>
          q.eq("learningProfileId", session.learningProfileId).eq("canonicalIssue", proposal.canonicalIssue),
        )
        .unique();
    }
    if (learningFocus) {
      const occurrenceCount = learningFocus.occurrenceCount + 1;
      await ctx.db.patch(learningFocus._id, {
        title: proposal.title,
        detail: proposal.detail,
        occurrenceCount,
        lastSeenAt: now,
        updatedAt: now,
      });
      learningFocuses.push({ title: proposal.title, detail: proposal.detail, count: occurrenceCount });
    } else {
      await ctx.db.insert("learningActions", {
        learningProfileId: session.learningProfileId,
        language: learningProfile.language,
        canonicalIssue: proposal.canonicalIssue,
        title: proposal.title,
        detail: proposal.detail,
        occurrenceCount: 1,
        lastSeenAt: now,
        createdAt: now,
        updatedAt: now,
      });
      learningFocuses.push({ title: proposal.title, detail: proposal.detail, count: 1 });
    }
  }
  return learningFocuses;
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

  return learningFocuses.map((learningFocus) => ({
    id: learningFocus._id,
    canonicalIssue: learningFocus.canonicalIssue,
    title: learningFocus.title,
    detail: learningFocus.detail,
    count: learningFocus.occurrenceCount,
  }));
}
