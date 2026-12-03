import { ConvexError, type Infer, v } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../../_generated/server";
import type { AuthoredChallenge } from "../../../src/domains/challenges/model";
import {
  isLockInActivity,
  LOCK_IN_EXTENSION_DAYS,
  addDays,
  lockInDay,
  lockInDaysLeft,
  orderedChallengeSteps,
} from "../../../src/domains/challenges/lock-in";
import { assertTimeZone, validatedLocalDate } from "../../platform/time/local_calendar";
import { emitSuccess } from "../../platform/observability/wide_events";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { liveLearningPlanActivities } from "./activities";
import { ensureLearningPlan } from "./interface";
import {
  challengeEnrollment,
  enrollmentChallenge,
  enrollmentStatus,
  keepGoing,
  lockInChallenges,
  metStepKeys,
  startLockIn,
} from "./lock_in";

const dateArgs = {
  learningProfileId: v.id("learningProfiles"),
  localDate: v.string(),
  timeZone: v.string(),
};
const status = v.union(v.literal("active"), v.literal("completed"), v.literal("expired"), v.literal("stopped"));

const challengeSummary = v.object({
  challengeKey: v.string(),
  title: v.string(),
  outcome: v.string(),
  summary: v.string(),
  days: v.number(),
  dailyMinutes: v.number(),
  stepCount: v.number(),
  status: v.union(v.literal("available"), status),
  metCount: v.number(),
  endsOn: v.union(v.string(), v.null()),
});

const lockInView = v.object({
  challengeKey: v.string(),
  title: v.string(),
  outcome: v.string(),
  status,
  day: v.number(),
  days: v.number(),
  startedOn: v.string(),
  endsOn: v.string(),
  daysLeft: v.number(),
  dailyMinutes: v.number(),
  canExtend: v.boolean(),
  steps: v.array(v.object({
    stepKey: v.string(),
    title: v.string(),
    finalTest: v.boolean(),
    met: v.boolean(),
    current: v.boolean(),
  })),
  metCount: v.number(),
  today: v.object({
    minutes: v.number(),
    minutesLeft: v.number(),
    parts: v.number(),
    partsDone: v.number(),
    canKeepGoing: v.boolean(),
  }),
  needsMood: v.boolean(),
});

async function view(
  ctx: QueryCtx,
  enrollment: Doc<"challengeEnrollments">,
  challenge: AuthoredChallenge,
  localDate: string,
): Promise<Infer<typeof lockInView> | null> {
  const effective = enrollmentStatus(enrollment, localDate);
  const met = await metStepKeys(ctx, enrollment, challenge);
  const plan = await ctx.db.query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", enrollment.learningProfileId).eq("localDate", localDate))
    .unique();
  const block = plan && effective === "active"
    ? (await liveLearningPlanActivities(ctx, plan._id)).filter((activity) => isLockInActivity(activity.activityId))
    : [];
  const done = block.filter((activity) => activity.status === "completed");
  const minutes = (items: typeof block) => items.reduce((total, activity) => total + (activity.estimatedMinutes ?? 0), 0);
  const mood = effective === "active" ? await ctx.db.query("dailyMoodCheckIns")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", enrollment.learningProfileId).eq("localDate", localDate))
    .unique() : null;
  return {
    challengeKey: challenge.challengeKey,
    title: challenge.title,
    outcome: challenge.outcome,
    status: effective,
    day: Math.max(1, Math.min(lockInDay(enrollment.startedOn, enrollment.endsOn), lockInDay(enrollment.startedOn, localDate))),
    days: lockInDay(enrollment.startedOn, enrollment.endsOn),
    startedOn: enrollment.startedOn,
    endsOn: enrollment.endsOn,
    daysLeft: lockInDaysLeft(enrollment.endsOn, localDate),
    dailyMinutes: challenge.dailyMinutes,
    canExtend: effective === "active" && enrollment.extendedAt === undefined,
    steps: orderedChallengeSteps(challenge).map((step) => ({
      stepKey: step.stepKey,
      title: step.title,
      finalTest: step.finalTest === true,
      met: met.has(step.stepKey),
      current: effective === "active" && step.stepKey === enrollment.currentStepKey,
    })),
    metCount: met.size,
    today: {
      minutes: minutes(block),
      minutesLeft: minutes(block) - minutes(done),
      parts: block.length,
      partsDone: done.length,
      canKeepGoing: block.length > 0 && done.length === block.length,
    },
    needsMood: effective === "active" && !mood && done.length === 0,
  };
}

/** The Challenges a learner can lock in to, with their current attempt. */
export const listChallenges = query({
  args: dateArgs,
  returns: v.array(challengeSummary),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const localDate = validatedLocalDate(args.localDate, assertTimeZone(args.timeZone), Date.now());
    const latest = new Map<string, AuthoredChallenge>();
    for (const challenge of lockInChallenges(learningProfile.language)) {
      if ((latest.get(challenge.challengeKey)?.edition ?? -1) < challenge.edition) latest.set(challenge.challengeKey, challenge);
    }
    return await Promise.all([...latest.values()].map(async (challenge) => {
      const enrollment = await challengeEnrollment(ctx, learningProfile._id, challenge.challengeKey);
      const owned = enrollment && enrollmentChallenge(enrollment);
      return {
        challengeKey: challenge.challengeKey,
        title: challenge.title,
        outcome: challenge.outcome,
        summary: challenge.summary,
        days: challenge.days,
        dailyMinutes: challenge.dailyMinutes,
        stepCount: challenge.steps.length,
        status: enrollment && owned ? enrollmentStatus(enrollment, localDate) : "available" as const,
        metCount: enrollment && owned ? (await metStepKeys(ctx, enrollment, owned)).size : 0,
        endsOn: enrollment?.endsOn ?? null,
      };
    }));
  },
});

/** The active lock-in, or the one that most recently finished, for Plan and Home. */
export const getLockIn = query({
  args: dateArgs,
  returns: v.union(lockInView, v.null()),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const localDate = validatedLocalDate(args.localDate, assertTimeZone(args.timeZone), Date.now());
    const recent = await ctx.db.query("challengeEnrollments")
      .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", "active"))
      .take(4);
    for (const enrollment of recent) {
      const challenge = enrollmentChallenge(enrollment);
      if (challenge) return await view(ctx, enrollment, challenge, localDate);
    }
    // Show a result for a week after it happened.
    const weekAgo = Date.now() - 7 * 86_400_000;
    for (const finished of ["completed", "expired"] as const) {
      const enrollments = await ctx.db.query("challengeEnrollments")
        .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", finished))
        .take(20);
      const latest = enrollments.filter((item) => item.updatedAt >= weekAgo).sort((a, b) => b.updatedAt - a.updatedAt)[0];
      const challenge = latest && enrollmentChallenge(latest);
      if (latest && challenge) return await view(ctx, latest, challenge, localDate);
    }
    return null;
  },
});

/** Start (or restart) a lock-in. Another active lock-in stops. */
export const start = mutation({
  args: { ...dateArgs, challengeKey: v.string() },
  returns: v.object({ endsOn: v.string() }),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const timeZone = assertTimeZone(args.timeZone);
    const now = Date.now();
    const localDate = validatedLocalDate(args.localDate, timeZone, now);
    const started = await startLockIn(ctx, { learningProfile, challengeKey: args.challengeKey, localDate, timeZone, now });
    await emitSuccess(ctx, "lock_in_start", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "challenge.key": args.challengeKey,
      "challenge.days": started.challenge.days,
      "challenge.ends_on": started.endsOn,
    });
    return { endsOn: started.endsOn };
  },
});

/** Three more days, once per attempt. */
export const extend = mutation({
  args: { ...dateArgs, challengeKey: v.string() },
  returns: v.object({ endsOn: v.string() }),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const localDate = validatedLocalDate(args.localDate, assertTimeZone(args.timeZone), Date.now());
    const enrollment = await challengeEnrollment(ctx, learningProfile._id, args.challengeKey);
    if (!enrollment || enrollmentStatus(enrollment, localDate) !== "active") throw new ConvexError("This lock-in isn't active");
    if (enrollment.extendedAt !== undefined) throw new ConvexError("This lock-in was already extended");
    const now = Date.now();
    const endsOn = addDays(enrollment.endsOn, LOCK_IN_EXTENSION_DAYS);
    await ctx.db.patch(enrollment._id, { endsOn, extendedAt: now, revision: enrollment.revision + 1, updatedAt: now });
    await emitSuccess(ctx, "lock_in_extend", String(userId), {
      "learning_profile.id": String(learningProfile._id), "challenge.key": args.challengeKey, "challenge.ends_on": endsOn,
    });
    return { endsOn };
  },
});

/** End the attempt now. Its results and Library phrases stay. */
export const stop = mutation({
  args: { ...dateArgs, challengeKey: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const localDate = validatedLocalDate(args.localDate, assertTimeZone(args.timeZone), Date.now());
    const enrollment = await challengeEnrollment(ctx, learningProfile._id, args.challengeKey);
    if (!enrollment || enrollment.status !== "active") return null;
    const now = Date.now();
    await ctx.db.patch(enrollment._id, { status: "stopped", revision: enrollment.revision + 1, updatedAt: now });
    // Today goes back to maintenance: unfinished lock-in parts leave the plan.
    const plan = await ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate))
      .unique();
    if (plan) {
      for (const activity of await liveLearningPlanActivities(ctx, plan._id)) {
        if (isLockInActivity(activity.activityId) && activity.status !== "completed") {
          await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
        }
      }
      await ctx.db.patch(plan._id, { publishedAt: undefined, updatedAt: now });
      await ensureLearningPlan(ctx, {
        userId, learningProfile, localDate, timeZone: plan.timeZone, refreshExistingBefore: now + 1,
      });
    }
    await emitSuccess(ctx, "lock_in_stop", String(userId), {
      "learning_profile.id": String(learningProfile._id), "challenge.key": args.challengeKey,
    });
    return null;
  },
});

/** Today's block is done; add the current step's block again. */
export const keepGoingToday = mutation({
  args: dateArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const localDate = validatedLocalDate(args.localDate, assertTimeZone(args.timeZone), Date.now());
    await keepGoing(ctx, learningProfile._id, localDate);
    await emitSuccess(ctx, "lock_in_keep_going", String(userId), { "learning_profile.id": String(learningProfile._id) });
    return null;
  },
});

