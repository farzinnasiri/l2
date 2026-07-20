import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import type { CoachScheduleDraft } from "../../../src/domains/coach-access/model";
import { ensureCoachEntitlement, resolveCoachEntitlement } from "./policy";
import { materializeSchedule, validateScheduleDraft } from "./schedule";

export async function ensureScheduleForSetup(
  ctx: MutationCtx,
  input: { learningProfileId: Id<"learningProfiles">; userId: Id<"users">; draft: CoachScheduleDraft },
) {
  await ensureCoachEntitlement(ctx, input.userId);
  const entitlement = await resolveCoachEntitlement(ctx, input.userId);
  const draft = validateScheduleDraft(input.draft, entitlement.settings, entitlement.unrestricted);
  const existing = await ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", input.learningProfileId)).unique();
  if (existing) throw new ConvexError("Coach schedule already exists");
  const now = Date.now();
  const id = await ctx.db.insert("coachSchedules", {
    learningProfileId: input.learningProfileId,
    timeZone: draft.timeZone,
    weeklySlots: draft.weeklySlots,
    status: "active",
    policyVersion: entitlement.policyVersion,
    revision: 1,
    notificationsEnabled: entitlement.settings.notificationsEnabled && draft.notificationsEnabled,
    reminderOffsetMinutes: draft.reminderOffsetMinutes,
    recentPatternEdits: [],
    recentReschedules: [],
    createdAt: now,
    updatedAt: now,
  });
  const schedule = await ctx.db.get(id);
  if (!schedule) throw new ConvexError("Could not create coach schedule");
  await materializeSchedule(ctx, schedule, entitlement.settings, now);
  return schedule;
}
