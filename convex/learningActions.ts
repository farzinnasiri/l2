import { ConvexError, v } from "convex/values";
import { internalMutation, query, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireCompletedLearningProfile } from "./learningProfiles";

const proposalValidator = v.object({
  actionId: v.optional(v.id("learningActions")),
  canonicalIssue: v.string(),
  title: v.string(),
  detail: v.string(),
});

type ReviewProposal = {
  actionId?: Id<"learningActions">;
  canonicalIssue: string;
  title: string;
  detail: string;
};

export async function applyReviewProposalsInMutation(
  ctx: MutationCtx,
  args: { roleplaySessionId: Id<"roleplaySessions">; proposals: ReviewProposal[] },
) {
  const session = await ctx.db.get(args.roleplaySessionId);
  if (!session) throw new ConvexError("Roleplay not found");
  const learningProfile = await ctx.db.get(session.learningProfileId);
  if (!learningProfile) throw new ConvexError("Learning profile not found");

  const now = Date.now();
  const seen = new Set<string>();
  const actions = [];
  for (const proposal of args.proposals) {
    const key = proposal.actionId ?? proposal.canonicalIssue;
    if (seen.has(key)) continue;
    seen.add(key);
    let action = proposal.actionId ? await ctx.db.get(proposal.actionId) : null;
    if (action && action.learningProfileId !== session.learningProfileId) {
      throw new ConvexError("Learning action not found");
    }
    if (!action) {
      action = await ctx.db
        .query("learningActions")
        .withIndex("by_learningProfileId_and_canonicalIssue", (q) =>
          q.eq("learningProfileId", session.learningProfileId).eq("canonicalIssue", proposal.canonicalIssue),
        )
        .unique();
    }
    if (action) {
      const occurrenceCount = action.occurrenceCount + 1;
      await ctx.db.patch(action._id, {
        title: proposal.title,
        detail: proposal.detail,
        occurrenceCount,
        lastSeenAt: now,
        updatedAt: now,
      });
      actions.push({ title: proposal.title, detail: proposal.detail, count: occurrenceCount });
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
      actions.push({ title: proposal.title, detail: proposal.detail, count: 1 });
    }
  }
  return actions;
}

export const listForReviewer = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const actions = await ctx.db
      .query("learningActions")
      .withIndex("by_learningProfileId_and_lastSeenAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .order("desc")
      .take(200);

    return actions.map((action) => ({
      id: action._id,
      canonicalIssue: action.canonicalIssue,
      title: action.title,
      detail: action.detail,
      count: action.occurrenceCount,
    }));
  },
});

export const list = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const actions = await ctx.db
      .query("learningActions")
      .withIndex("by_learningProfileId_and_lastSeenAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .take(200);

    return actions
      .sort((a, b) => b.occurrenceCount - a.occurrenceCount || b.lastSeenAt - a.lastSeenAt)
      .map((action) => ({
        id: action._id,
        title: action.title,
        detail: action.detail,
        count: action.occurrenceCount,
        lastSeenAt: action.lastSeenAt,
      }));
  },
});

export const applyReviewProposals = internalMutation({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    proposals: v.array(proposalValidator),
  },
  handler: async (ctx, args) => {
    return await applyReviewProposalsInMutation(ctx, args);
  },
});
