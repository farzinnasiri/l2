import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { resolveCoachEntitlement } from "../coach_access/policy";
import { actorLearningProfile, type L2Actor, type LearnerActor } from "../learning_profile/actor";
import { learnerDay } from "../learning_profile/clock";
import { insertActivities, liveLearningPlanActivities } from "./activities";
import { EVERYDAY_1000_ACTIVITY_ID } from "./everyday_activity";
import { collectLearningPlanState } from "./evidence";
import type { ActivityFamily } from "./model";
import { planDailyActivities, type PlannedActivity } from "./planner";
import { reconcileLearningPlanStatus } from "./plan_status";
import { isLockInLearnPart } from "../../../shared/challenges/lock_in";
import { dailyPace } from "../../../shared/learning-profile/goal";

export type PlanChange = Doc<"planChanges">;

export async function plannedReplacement(ctx: MutationCtx, input: {
  userId: Id<"users">;
  plan: Doc<"masteryPlans">;
  family: ActivityFamily;
  now: number;
}): Promise<PlannedActivity | null> {
  const activities = await liveLearningPlanActivities(ctx, input.plan._id);
  const state = await collectLearningPlanState(ctx, {
    userId: input.userId,
    learningProfileId: input.plan.learningProfileId,
    localDate: input.plan.localDate,
    timeZone: input.plan.timeZone,
    now: input.now,
  });
  const entitlement = await resolveCoachEntitlement(ctx, input.userId);
  return planDailyActivities(state, {
    cycle: 1,
    existingActivityIds: activities.map((item) => item.activityId),
    coachWindow: true,
    coachActivityCount: entitlement.settings.coachActivityCounts[dailyPace(state.goal.minutesPerDay)],
    replacementFamily: input.family,
  }).activities[0] ?? null;
}

export async function replaceActivity(ctx: MutationCtx, input: {
  plan: Doc<"masteryPlans">;
  activity: Doc<"masteryMissions">;
  replacement: PlannedActivity;
  now: number;
}) {
  const { activity } = input;
  await ctx.db.patch(activity._id, { status: "replaced", replacedAt: input.now, updatedAt: input.now });
  const [replacementId] = await insertActivities(ctx, {
    plan: input.plan,
    activities: [{
      ...input.replacement,
      slotKey: activity.slotKey,
      slotKind: activity.slotKind === "supplemental" ? "supplemental" : "capability",
    }],
    cycle: activity.cycle,
    startOrdinal: activity.ordinal,
  });
  return replacementId!;
}

export function isOutsideAgreementTerms(activity: Doc<"masteryMissions">) {
  return activity.slotKind !== "fixed_commitment" && activity.activityId !== EVERYDAY_1000_ACTIVITY_ID;
}

export type PlanChangeKind = PlanChange["kind"];

export function planChangeKind(activity: Doc<"masteryMissions">): PlanChangeKind | null {
  if (isOutsideAgreementTerms(activity)) return "swap";
  return isLockInLearnPart(activity.activityId) ? "light_day" : null;
}

async function changeByOperationKey(ctx: Pick<QueryCtx, "db">, operationKey: string) {
  return await ctx.db.query("planChanges").withIndex("by_operationKey", (q) => q.eq("operationKey", operationKey)).unique();
}

export async function l2ChangeActivity(ctx: MutationCtx, actor: L2Actor, input: {
  activityId: Id<"masteryMissions">;
  revision: number;
  family: ActivityFamily | null;
  note: string;
  operationKey: string;
  generalConversationId: Id<"chatSessions">;
  now: number;
}): Promise<PlanChange> {
  const existing = await changeByOperationKey(ctx, input.operationKey);
  if (existing) return existing;
  const learningProfile = await actorLearningProfile(ctx, actor, actor.learningProfileId);
  const activity = await ctx.db.get(input.activityId);
  if (!activity || activity.learningProfileId !== learningProfile._id) throw new ConvexError("Activity not found");
  if (activity.updatedAt !== input.revision) throw new ConvexError("This activity changed; inspect the plan again");
  if (activity.status !== "pending" && activity.status !== "blocked") throw new ConvexError("Only an activity the learner hasn't started can change");
  const kind = planChangeKind(activity);
  if (!kind) throw new ConvexError("This activity is part of what the learner agreed; propose a change instead");
  const plan = await ctx.db.get(activity.planId);
  if (!plan || plan.localDate !== learnerDay(learningProfile, input.now).localDate) throw new ConvexError("Only today's plan can change");
  let after: PlanChange["after"];
  if (kind === "swap") {
    const replacement = await plannedReplacement(ctx, {
      userId: learningProfile.userId, plan, family: input.family ?? activity.family, now: input.now,
    });
    if (!replacement) throw new ConvexError(`No suitable ${input.family ?? activity.family} activity is available today`);
    after = { activityId: await replaceActivity(ctx, { plan, activity, replacement, now: input.now }), title: replacement.title };
  } else {
    await ctx.db.patch(activity._id, { status: "replaced", replacedAt: input.now, updatedAt: input.now });
    await reconcileLearningPlanStatus(ctx, plan._id, input.now);
  }
  const changeId = await ctx.db.insert("planChanges", {
    learningProfileId: learningProfile._id,
    planId: plan._id,
    operationKey: input.operationKey,
    runId: actor.runId,
    generalConversationId: input.generalConversationId,
    kind,
    note: input.note.trim().slice(0, 240),
    before: { activityId: activity._id, title: activity.title, status: activity.status },
    after,
    status: "applied",
    createdAt: input.now,
  });
  return (await ctx.db.get(changeId))!;
}

export type UndoRefusal = "already_undone" | "replacement_started" | "plan_moved_on";

export function undoRefusal(change: PlanChange, replacement: Doc<"masteryMissions"> | null, original: Doc<"masteryMissions"> | null): UndoRefusal | null {
  if (change.status === "undone") return "already_undone";
  if (!original || original.status !== "replaced") return "plan_moved_on";
  if (!change.after) return null;
  if (!replacement) return "plan_moved_on";
  if (replacement.status !== "pending" && replacement.status !== "blocked") return "replacement_started";
  return null;
}

async function changedActivities(ctx: Pick<QueryCtx, "db">, change: PlanChange) {
  const [original, replacement] = await Promise.all([
    ctx.db.get(change.before.activityId),
    change.after ? ctx.db.get(change.after.activityId) : null,
  ]);
  return { original, replacement };
}

export async function undoPlanChange(ctx: MutationCtx, actor: LearnerActor, changeId: Id<"planChanges">, now: number) {
  const change = await ctx.db.get(changeId);
  if (!change) throw new ConvexError("Change not found");
  await actorLearningProfile(ctx, actor, change.learningProfileId);
  const { original, replacement } = await changedActivities(ctx, change);
  const refusal = undoRefusal(change, replacement, original);
  if (refusal === "already_undone") return change;
  if (refusal === "replacement_started") throw new ConvexError(`You've already started ${change.after!.title}, so it stays.`);
  if (refusal) throw new ConvexError("Today's plan has moved on since this change.");
  if (replacement) await ctx.db.patch(replacement._id, { status: "replaced", replacedAt: now, updatedAt: now });
  await ctx.db.patch(original!._id, { status: change.before.status, replacedAt: undefined, updatedAt: now });
  await ctx.db.patch(change._id, { status: "undone", undoneAt: now });
  if (!replacement) await reconcileLearningPlanStatus(ctx, change.planId, now);
  return (await ctx.db.get(change._id))!;
}

export async function planChangeView(ctx: Pick<QueryCtx, "db">, change: PlanChange) {
  const { original, replacement } = await changedActivities(ctx, change);
  return {
    id: change._id,
    kind: change.kind,
    note: change.note,
    before: change.before.title,
    after: change.after?.title ?? null,
    status: change.status,
    canUndo: undoRefusal(change, replacement, original) === null,
    createdAt: change.createdAt,
  };
}

export function planChangePlainText(change: Pick<PlanChange, "note" | "before" | "after" | "status">) {
  const line = change.after
    ? `L2 changed today: ${change.note} (${change.before.title} → ${change.after.title})`
    : `L2 made today a light day: ${change.note} (${change.before.title} dropped)`;
  return change.status === "undone" ? `${line}. Undone.` : line;
}

export async function todaysPlanChanges(ctx: Pick<QueryCtx, "db">, planId: Id<"masteryPlans">) {
  const changes = await ctx.db.query("planChanges")
    .withIndex("by_planId_and_createdAt", (q) => q.eq("planId", planId))
    .order("desc")
    .take(10);
  return await Promise.all(changes.map((change) => planChangeView(ctx, change)));
}
