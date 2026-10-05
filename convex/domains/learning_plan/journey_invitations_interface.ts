import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { journeyForProfile } from "../vocabulary/everyday_journey";
import { catchUpJourney } from "./catch_up";
import { catchUpUnlocked } from "./journey_availability";
import { FEATURES } from "../../../src/constants/features";
import { emitSuccess } from "../../platform/observability/wide_events";

const DAY = 86_400_000;
const kind = v.union(v.literal("catch_up"), v.literal("everyday_1000"));
const profileArgs = { learningProfileId: v.id("learningProfiles") };

async function invitationState(ctx: QueryCtx, learningProfileId: Id<"learningProfiles">) {
  const [rows, catchUp, everyday, unlocked] = await Promise.all([
    ctx.db.query("journeyInvitations").withIndex("by_learningProfileId_and_kind", q => q.eq("learningProfileId", learningProfileId)).take(2),
    catchUpJourney(ctx, learningProfileId),
    journeyForProfile(ctx, learningProfileId),
    catchUpUnlocked(ctx, learningProfileId),
  ]);
  const now = Date.now();
  const eligible = (["catch_up", "everyday_1000"] as const).filter(k => k === "catch_up"
    ? FEATURES.CATCH_UP_JOURNEY_ENABLED && !catchUp && unlocked
    : FEATURES.EVERYDAY_1000_ENABLED && !everyday);
  const visible = rows.find(row => eligible.includes(row.kind) && row.action === "shown" && row.visibleUntil > now);
  if (visible) return { recommendation: visible.kind, nextRefreshAt: visible.visibleUntil, rows };
  // One invitation at a time, with breathing room before recommending another Journey.
  const quietUntil = Math.max(0, ...rows.map(row => row.shownAt + 2 * DAY));
  const candidates = eligible.map(k => ({ kind: k, row: rows.find(row => row.kind === k) }))
    .sort((a, b) => (a.row?.shownAt ?? 0) - (b.row?.shownAt ?? 0));
  const candidate = candidates.find(c => Math.max(quietUntil, c.row?.nextEligibleAt ?? 0) <= now);
  const next = candidates.map(c => Math.max(quietUntil, c.row?.nextEligibleAt ?? 0)).filter(at => at > now);
  return { recommendation: candidate?.kind ?? null, nextRefreshAt: next.length ? Math.min(...next) : null, rows };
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
