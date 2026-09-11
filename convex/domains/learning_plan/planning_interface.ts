import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { planningReplyValidator } from "./planning_validators";
import {
  plannedWeeklyMinutes,
  validatePlanningReply,
} from "../../../src/domains/learning-plan/planning-draft";
import { emitSuccess } from "../../platform/observability/wide_events";

async function agreementFor(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  return ctx.db
    .query("learningPlanAgreements")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .unique();
}

export const get = query({
  args: { learningProfileId: v.id("learningProfiles"), includeConversation: v.optional(v.boolean()) },
  // Existing deployed clients request the full snapshot. Home opts out of the
  // conversation explicitly; AI turns still need it for their prompt context.
  handler: async (ctx, { learningProfileId, includeConversation = true }) => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    const agreement = await agreementFor(ctx, learningProfileId);
    const [turns, attempts] = await Promise.all([
      includeConversation ? ctx.db
        .query("learningPlanTurns")
        .withIndex("by_learningProfileId_and_conversationId", (q) =>
          q
            .eq("learningProfileId", learningProfileId)
            .eq("conversationId", agreement?.conversationId),
        )
        .order("desc")
        .take(10) : [],
      ctx.db
        .query("learningGoalAttempts")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", learningProfileId),
        )
        .order("desc")
        .take(20),
    ]);
    return { agreement, turns: turns.reverse(), attempts };
  },
});

// Longer than the maximum action runtime. An abandoned action cannot hold
// planning indefinitely, and an expired worker cannot finish a newer claim.
const TURN_CLAIM_MS = 15 * 60 * 1000;

export const claimTurn = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    expectedRevision: v.number(),
    requestId: v.string(),
    token: v.string(),
    reportedGoalId: v.optional(v.string()),
    reportedCommitmentId: v.optional(v.string()),
  },
  returns: v.union(v.null(), planningReplyValidator),
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const saved = await ctx.db.query("learningPlanTurns")
      .withIndex("by_learningProfileId_and_requestId", (q) =>
        q.eq("learningProfileId", args.learningProfileId).eq("requestId", args.requestId))
      .unique();
    if (saved) return saved.reply;
    const current = await agreementFor(ctx, args.learningProfileId);
    if ((current?.revision ?? 0) !== args.expectedRevision)
      throw new ConvexError("PLANNING_REVISION_CONFLICT");
    if (args.reportedGoalId && !current?.agreed?.goals.some((goal) => goal.id === args.reportedGoalId))
      throw new ConvexError("PLANNING_UNKNOWN_GOAL");
    if (args.reportedCommitmentId) {
      const commitment = current?.agreed?.commitments?.find(
        (item) => item.id === args.reportedCommitmentId,
      );
      if (!commitment || commitment.goalId !== args.reportedGoalId)
        throw new ConvexError("PLANNING_UNKNOWN_COMMITMENT");
    }
    const claim = await ctx.db.query("learningPlanTurnClaims")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId))
      .unique();
    if (claim && claim.expiresAt > Date.now())
      throw new ConvexError("PLANNING_TURN_IN_PROGRESS");
    const next = {
      learningProfileId: args.learningProfileId,
      requestId: args.requestId,
      token: args.token,
      expiresAt: Date.now() + TURN_CLAIM_MS,
    };
    if (claim) await ctx.db.patch(claim._id, next);
    else await ctx.db.insert("learningPlanTurnClaims", next);
    return null;
  },
});

export const releaseTurn = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), token: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const claim = await ctx.db.query("learningPlanTurnClaims")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId))
      .unique();
    if (claim?.token === args.token) await ctx.db.delete(claim._id);
    return null;
  },
});

export const finishTurn = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    expectedRevision: v.number(),
    requestId: v.string(),
    token: v.string(),
    content: v.string(),
    selectedAmbitions: v.optional(v.array(v.string())),
    reply: planningReplyValidator,
    reportedGoalId: v.optional(v.string()),
    reportedCommitmentId: v.optional(v.string()),
  },
  returns: planningReplyValidator,
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const existingTurn = await ctx.db
      .query("learningPlanTurns")
      .withIndex("by_learningProfileId_and_requestId", (q) =>
        q
          .eq("learningProfileId", args.learningProfileId)
          .eq("requestId", args.requestId),
      )
      .unique();
    if (existingTurn) return existingTurn.reply;
    const claim = await ctx.db.query("learningPlanTurnClaims")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId))
      .unique();
    if (!claim || claim.token !== args.token || claim.requestId !== args.requestId || claim.expiresAt <= Date.now())
      throw new ConvexError("PLANNING_CLAIM_EXPIRED");
    const current = await agreementFor(ctx, args.learningProfileId);
    if ((current?.revision ?? 0) !== args.expectedRevision)
      throw new ConvexError("PLANNING_REVISION_CONFLICT");
    validatePlanningReply(
      args.reply,
      current?.reply.understanding.goals.map((goal) => goal.id),
    );
    const now = Date.now();
    if (args.reportedGoalId) {
      const goal = current?.agreed?.goals.find(
        (item) => item.id === args.reportedGoalId,
      );
      if (!goal)
        throw new ConvexError(
          "Choose a goal from your agreed plan before reporting an attempt",
        );
      const commitment = args.reportedCommitmentId
        ? current?.agreed?.commitments?.find(
            (item) => item.id === args.reportedCommitmentId,
          )
        : undefined;
      if (args.reportedCommitmentId && (!commitment || commitment.goalId !== goal.id))
        throw new ConvexError(
          "Choose a commitment from the selected goal before reporting an attempt",
        );
      await ctx.db.insert("learningGoalAttempts", {
        learningProfileId: args.learningProfileId,
        goalId: goal.id,
        goalTitle: goal.title,
        proof: goal.proof,
        commitmentId: commitment?.id,
        commitmentTitle: commitment?.title,
        report: args.content,
        createdAt: now,
      });
      await emitSuccess(ctx, "learning_goal_attempt_reported", String(userId), {
        "learning_profile.id": String(args.learningProfileId),
        "plan.goal_id": goal.id,
        ...(commitment ? { "plan.commitment_id": commitment.id } : {}),
        "plan.evidence_kind": "self_report",
      });
    }
    const next = {
      learningProfileId: args.learningProfileId,
      revision: args.expectedRevision + 1,
      reply: args.reply,
      // A follow-up question invalidates the old proposal until L2 resolves it.
      proposal: args.reply.plan,
      agreed: current?.agreed ?? null,
      updatedAt: now,
    };
    if (current) await ctx.db.patch(current._id, next);
    else await ctx.db.insert("learningPlanAgreements", next);
    await ctx.db.insert("learningPlanTurns", {
      learningProfileId: args.learningProfileId,
      conversationId: current?.conversationId,
      requestId: args.requestId,
      content: args.content,
      reportedGoalId: args.reportedGoalId,
      reportedCommitmentId: args.reportedCommitmentId,
      selectedAmbitions: args.selectedAmbitions,
      reply: args.reply,
      createdAt: now,
    });
    await ctx.db.delete(claim._id);
    return args.reply;
  },
});

export const agree = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    expectedRevision: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const current = await agreementFor(ctx, args.learningProfileId);
    if (!current || current.revision !== args.expectedRevision)
      throw new ConvexError("PLANNING_REVISION_CONFLICT");
    if (!current.proposal)
      throw new ConvexError("There is no proposal to agree to");
    validatePlanningReply({ ...current.reply, plan: current.proposal });
    await ctx.db.insert("learningPlanVersions", {
      learningProfileId: args.learningProfileId,
      conversationId: current.conversationId,
      plan: current.proposal,
      activatedAt: Date.now(),
    });
    await ctx.db.patch(current._id, {
      agreed: current.proposal,
      proposal: null,
      revision: current.revision + 1,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "learning_plan_agreed", String(userId), {
      "plan.goal_count": current.proposal.goals.length,
      "plan.weekly_minutes": current.proposal.weeklyMinutes,
      "plan.committed_minutes": plannedWeeklyMinutes(current.proposal),
      "plan.rebalanced": current.agreed !== null,
      "plan.waiting_count": current.proposal.goals.filter(
        (goal) => goal.priority === "waiting",
      ).length,
    });
    return null;
  },
});

export const changeDate = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    expectedRevision: v.number(),
    goalId: v.string(),
    targetDate: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const current = await agreementFor(ctx, args.learningProfileId);
    if (!current || current.revision !== args.expectedRevision)
      throw new ConvexError("PLANNING_REVISION_CONFLICT");
    const proposal = current.proposal;
    const goal = proposal?.goals.find((item) => item.id === args.goalId);
    if (!proposal || !goal || !["focus", "maintain"].includes(goal.priority))
      throw new ConvexError("Choose a goal from the current proposal");
    const parsed = new Date(`${args.targetDate}T12:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(args.targetDate) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== args.targetDate
    )
      throw new ConvexError("Choose a valid calendar date");
    const updated = {
      ...proposal,
      goals: proposal.goals.map((item) =>
        item.id === args.goalId
          ? { ...item, targetDate: args.targetDate }
          : item,
      ),
    };
    validatePlanningReply({ ...current.reply, plan: updated });
    await ctx.db.patch(current._id, {
      proposal: updated,
      reply: { ...current.reply, plan: updated },
      revision: current.revision + 1,
      updatedAt: Date.now(),
    });
    await emitSuccess(
      ctx,
      "learning_plan_target_date_changed",
      String(userId),
      { "plan.goal_id": goal.id },
    );
    return null;
  },
});

export const conversation = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    conversationId: v.optional(v.number()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (
    ctx,
    { learningProfileId, conversationId, paginationOpts },
  ) => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    const current = await agreementFor(ctx, learningProfileId);
    const selectedConversationId = conversationId ?? current?.conversationId;
    return ctx.db
      .query("learningPlanTurns")
      .withIndex("by_learningProfileId_and_conversationId", (q) =>
        q
          .eq("learningProfileId", learningProfileId)
          .eq("conversationId", selectedConversationId),
      )
      .order("desc")
      .paginate(paginationOpts);
  },
});

export const previousConversations = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { learningProfileId, paginationOpts }) => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    const current = await agreementFor(ctx, learningProfileId);
    const page = await ctx.db
      .query("learningPlanTurns")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfileId),
      )
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...page,
      page: page.page.filter(
        (turn) => turn.conversationId !== current?.conversationId,
      ),
    };
  },
});

export const planHistory = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, { learningProfileId }) => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    return ctx.db
      .query("learningPlanVersions")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfileId),
      )
      .order("desc")
      .take(20);
  },
});

export const restart = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    expectedRevision: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const current = await agreementFor(ctx, args.learningProfileId);
    if ((current?.revision ?? 0) !== args.expectedRevision)
      throw new ConvexError("PLANNING_REVISION_CONFLICT");
    if (!current) return null;
    await ctx.db.patch(current._id, {
      conversationId: (current.conversationId ?? 0) + 1,
      revision: current.revision + 1,
      reply: {
        stage: "direction",
        understanding: { goals: [], startingPoint: null, availability: null },
        content: "What would you like to work toward?",
        suggestions: [],
        plan: null,
      },
      proposal: null,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "learning_plan_restarted", String(userId), {});
    return null;
  },
});
