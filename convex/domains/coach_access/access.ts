import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { FEATURES } from "../../../src/constants/features";
import { activeCoachAppointment } from "./appointments";
import { resolveCoachEntitlement } from "./policy";

export async function requireActiveCoachWindow(
  ctx: MutationCtx,
  userId: Id<"users">,
  learningProfileId: Id<"learningProfiles">,
) {
  if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return;
  const entitlement = await resolveCoachEntitlement(ctx, userId);
  if (entitlement.unrestricted) return;
  const schedule = await ctx.db.query("coachSchedules")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
  if (!schedule) throw new ConvexError({ code: "COACH_SCHEDULE_REQUIRED" });
  const now = Date.now();
  if (!await activeCoachAppointment(ctx, learningProfileId, now)) {
    throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
  }
}
