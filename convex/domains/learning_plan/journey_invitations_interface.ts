import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { journeyForProfile } from "../vocabulary/everyday_journey";
import { FEATURES } from "../../../src/constants/features";
import { emitSuccess } from "../../platform/observability/wide_events";

const DAY = 86_400_000;
const kind = v.literal("everyday_1000");
const profileArgs = { learningProfileId: v.id("learningProfiles") };

async function invitationState(ctx: QueryCtx, learningProfileId: Id<"learningProfiles">) {
  const [row, everyday] = await Promise.all([
    ctx.db.query("journeyInvitations")
      .withIndex("by_learningProfileId_and_kind", q => q.eq("learningProfileId", learningProfileId).eq("kind", "everyday_1000"))
      .first(),
    journeyForProfile(ctx, learningProfileId),
  ]);
  const rows = row ? [row] : [];
  const now = Date.now();
  if (!FEATURES.EVERYDAY_1000_ENABLED || everyday) return { recommendation: null, nextRefreshAt: null, rows };
  if (row?.action === "shown" && row.visibleUntil > now) {
    return { recommendation: "everyday_1000" as const, nextRefreshAt: row.visibleUntil, rows };
  }
  // Breathing room after showing or dismissing the invitation.
  const eligibleAt = row ? Math.max(row.shownAt + 2 * DAY, row.nextEligibleAt) : 0;
  return eligibleAt <= now
    ? { recommendation: "everyday_1000" as const, nextRefreshAt: null, rows }
    : { recommendation: null, nextRefreshAt: eligibleAt, rows };
}

export const get = query({
  args: { ...profileArgs, refreshKey: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const state = await invitationState(ctx, args.learningProfileId);
    return { recommendation: state.recommendation, nextRefreshAt: state.nextRefreshAt };
  },
});

export const interact = mutation({
  args: { ...profileArgs, kind, action: v.union(v.literal("shown"), v.literal("opened"), v.literal("dismissed")) },
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const state = await invitationState(ctx, args.learningProfileId);
    const row = state.rows.find(row => row.kind === args.kind);
    const now = Date.now();
    if (state.recommendation !== args.kind) return;
    if (args.action === "shown" && row && row.visibleUntil > now) return;
    const shownAt = args.action === "shown" ? now : row?.shownAt ?? now;
    const values = {
      learningProfileId: args.learningProfileId, kind: args.kind, action: args.action,
      shownAt,
      visibleUntil: args.action === "shown" ? now + 60_000 : now,
      nextEligibleAt: args.action === "dismissed" ? now + 7 * DAY : shownAt + 2 * DAY,
    };
    if (row) await ctx.db.replace(row._id, values);
    else await ctx.db.insert("journeyInvitations", values);
    await emitSuccess(ctx, "journey_invitation_interaction", String(userId), {
      "learning_profile.id": String(args.learningProfileId),
      "journey.kind": args.kind, "invitation.action": args.action,
      "invitation.next_eligible_at": values.nextEligibleAt,
    });
  },
});
