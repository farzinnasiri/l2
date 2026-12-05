import { ConvexError, type Infer, v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type QueryCtx } from "../../_generated/server";
import { isFinalStep, type AuthoredChallenge } from "../../../shared/challenges/model";
import {
  isLockInActivity,
  lockInDay,
  lockInDaysLeft,
  orderedChallengeSteps,
} from "../../../shared/challenges/lock_in";
import { advanceLearnerDay, learnerDay, legacyClientClockArgs } from "../learning_profile/clock";
import { emitSuccess } from "../../platform/observability/wide_events";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { actorLearningProfile, l2ActorValidator, learnerActor } from "../learning_profile/actor";
import { liveLearningPlanActivities } from "./activities";
import { ensureLearningPlan } from "./interface";
import { customChallengeValidator, withoutAuthoringFields } from "./challenge_validators";
import {
  agreementChallenge,
  customChallengeRow,
  isCustomChallengeKey,
  keepGoing,
  keepGoingFits,
  latestChallenge,
  lockInChallenges,
  metStepKeys,
  planForDate,
  startLockIn,
} from "./lock_in";
import { lockInEndsOn } from "../../../shared/challenges/lock_in";
import {
  activeAgreements,
  agreementStatusNow,
  endAgreement,
  extendAgreement,
  latestAgreementFor,
  type PlanAgreement,
} from "./agreement";


const dateArgs = {
  learningProfileId: v.id("learningProfiles"),
  ...legacyClientClockArgs,
};
const status = v.union(v.literal("active"), v.literal("completed"), v.literal("expired"), v.literal("stopped"));

const challengeSummary = v.object({
  challengeKey: v.string(),
  edition: v.number(),
  title: v.string(),
  outcome: v.string(),
  summary: v.string(),
  days: v.number(),
  dailyMinutes: v.number(),
  stepCount: v.number(),
  status: v.union(v.literal("available"), status),
  metCount: v.number(),
  endsOn: v.union(v.string(), v.null()),
  /** Made with L2 rather than authored. */
  custom: v.boolean(),
  finale: v.union(v.string(), v.null()),
  category: v.union(
    v.literal("roleplay"), v.literal("grammar"), v.literal("describe"),
    v.literal("speaking"), v.literal("words"), v.literal("reading"),
  ),
  level: v.union(v.literal("A1"), v.literal("A2"), v.literal("B1"), v.literal("B2"), v.null()),
  /** Ends with an exam in chat with L2 rather than a final roleplay. */
  endsWithExam: v.boolean(),
  endsOnIfStartedToday: v.string(),
});

const finaleView = v.union(v.object({ title: v.string(), detail: v.string(), done: v.boolean() }), v.null());

const lockInView = v.object({
  agreementId: v.id("planAgreements"),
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
    /** roleplay: met by a scored roleplay; prep: by finishing the day's parts; exam: by L2's verdict. */
    kind: v.union(v.literal("roleplay"), v.literal("prep"), v.literal("exam")),
    met: v.boolean(),
    current: v.boolean(),
  })),
  metCount: v.number(),
  custom: v.boolean(),
  finale: finaleView,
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
  agreement: PlanAgreement,
  challenge: AuthoredChallenge,
  localDate: string,
): Promise<Infer<typeof lockInView> | null> {
  const effective = agreementStatusNow(agreement);
  const met = await metStepKeys(ctx, agreement, challenge);
  const { startsOn, deadline } = agreement.terms;
  const plan = await ctx.db.query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", agreement.learningProfileId).eq("localDate", localDate))
    .unique();
  const live = plan && effective === "active" ? await liveLearningPlanActivities(ctx, plan._id) : [];
  const block = live.filter((activity) =>
    isLockInActivity(activity.activityId) && activity.createdAt >= agreement.startedAt);
  const done = block.filter((activity) => activity.status === "completed");
  const minutes = (items: typeof block) => items.reduce((total, activity) => total + (activity.estimatedMinutes ?? 0), 0);
  const mood = effective === "active" ? await ctx.db.query("dailyMoodCheckIns")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", agreement.learningProfileId).eq("localDate", localDate))
    .unique() : null;
  return {
    agreementId: agreement._id,
    challengeKey: challenge.challengeKey,
    title: challenge.title,
    outcome: challenge.outcome,
    status: effective,
    day: Math.max(1, Math.min(lockInDay(startsOn, deadline), lockInDay(startsOn, localDate))),
    days: lockInDay(startsOn, deadline),
    startedOn: startsOn,
    endsOn: deadline,
    daysLeft: lockInDaysLeft(deadline, localDate),
    dailyMinutes: challenge.dailyMinutes,
    canExtend: effective === "active" && agreement.terms.extendable,
    steps: orderedChallengeSteps(challenge).map((step) => ({
      stepKey: step.stepKey,
      title: step.title,
      finalTest: isFinalStep(step),
      kind: step.kind ?? "roleplay",
      met: met.has(step.stepKey),
      current: effective === "active" && step.stepKey === agreement.currentStepKey,
    })),
    metCount: met.size,
    custom: isCustomChallengeKey(challenge.challengeKey),
    finale: challenge.finale ? { ...challenge.finale, done: agreement.finaleDoneAt !== undefined } : null,
    today: {
      minutes: minutes(block),
      minutesLeft: minutes(block) - minutes(done),
      parts: block.length,
      partsDone: done.length,
      canKeepGoing: block.length > 0 && done.length === block.length && keepGoingFits(live.length),
    },
    needsMood: effective === "active" && !mood && done.length === 0,
  };
}

async function challengeSummaries(ctx: QueryCtx, learningProfile: Doc<"learningProfiles">, onlyKey?: string) {
  const challenges = (await lockInChallenges(ctx, learningProfile))
    .filter((challenge) => onlyKey === undefined || challenge.challengeKey === onlyKey);
  return await Promise.all(challenges.map(async (challenge) => {
    const agreement = await latestAgreementFor(ctx, learningProfile._id, challenge.challengeKey);
    const owned = agreement && await agreementChallenge(ctx, agreement);
    return {
      challengeKey: challenge.challengeKey,
      edition: challenge.edition,
      title: challenge.title,
      outcome: challenge.outcome,
      summary: challenge.summary,
      days: challenge.days,
      dailyMinutes: challenge.dailyMinutes,
      stepCount: challenge.steps.length,
      status: agreement && owned ? agreementStatusNow(agreement) : "available" as const,
      metCount: agreement && owned ? (await metStepKeys(ctx, agreement, owned)).size : 0,
      endsOn: agreement?.terms.deadline ?? null,
      custom: isCustomChallengeKey(challenge.challengeKey),
      finale: challenge.finale?.title ?? null,
      category: challenge.category ?? "roleplay",
      level: challenge.level ?? null,
      endsWithExam: challenge.steps.some((step) => step.kind === "exam"),
      endsOnIfStartedToday: lockInEndsOn(learnerDay(learningProfile).localDate, challenge.days),
    };
  }));
}

async function visibleChallenge(ctx: QueryCtx, learningProfile: Doc<"learningProfiles">, challengeKey: string) {
  const challenge = await latestChallenge(ctx, learningProfile, challengeKey);
  if (!challenge) return null;
  const { steps, ...rest } = challenge;
  return { ...rest, steps: steps.map(withoutAuthoringFields) };
}

export const listChallenges = query({
  args: dateArgs,
  returns: v.array(challengeSummary),
  handler: async (ctx, args) => challengeSummaries(
    ctx, await actorLearningProfile(ctx, await learnerActor(ctx), args.learningProfileId),
  ),
});

export const l2ListChallenges = internalQuery({
  args: { actor: l2ActorValidator, challengeKey: v.optional(v.string()) },
  returns: v.array(challengeSummary),
  handler: async (ctx, { actor, challengeKey }) => challengeSummaries(
    ctx, await actorLearningProfile(ctx, actor, actor.learningProfileId), challengeKey,
  ),
});

export const l2ChallengeLastDay = internalQuery({
  args: { actor: l2ActorValidator, days: v.number() },
  returns: v.string(),
  handler: async (ctx, { actor, days }) => {
    const learningProfile = await actorLearningProfile(ctx, actor, actor.learningProfileId);
    return spokenDate(lockInEndsOn(learnerDay(learningProfile).localDate, days));
  },
});

function spokenDate(localDate: string) {
  return new Date(`${localDate}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}

export const l2GetChallenge = internalQuery({
  args: { actor: l2ActorValidator, challengeKey: v.string() },
  returns: v.union(customChallengeValidator, v.null()),
  handler: async (ctx, { actor, challengeKey }) => visibleChallenge(
    ctx, await actorLearningProfile(ctx, actor, actor.learningProfileId), challengeKey,
  ),
});

/** The active lock-in, or the one that most recently finished, for Plan and Home. */
export const getLockIn = query({
  args: dateArgs,
  returns: v.union(lockInView, v.null()),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await currentLockIn(ctx, learningProfile);
  },
});

export async function currentLockIn(ctx: QueryCtx, learningProfile: Doc<"learningProfiles">) {
    const { localDate } = learnerDay(learningProfile);
    for (const agreement of await activeAgreements(ctx, learningProfile._id)) {
      const challenge = await agreementChallenge(ctx, agreement);
      if (challenge) return await view(ctx, agreement, challenge, localDate);
    }
    const weekAgo = Date.now() - 7 * 86_400_000;
    for (const finished of ["verified", "deadline_passed"] as const) {
      const agreements = await ctx.db.query("planAgreements")
        .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", finished))
        .order("desc")
        .take(20);
      for (const latest of agreements.filter((item) => item.updatedAt >= weekAgo).sort((a, b) => b.updatedAt - a.updatedAt)) {
        if ((await latestAgreementFor(ctx, learningProfile._id, latest.challengeKey))?._id !== latest._id) continue;
        const challenge = await agreementChallenge(ctx, latest);
        if (challenge) return await view(ctx, latest, challenge, localDate);
      }
    }
    return null;
}

async function shownAgreement(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
  args: { challengeKey: string; agreementId?: Id<"planAgreements"> },
) {
  const latest = await latestAgreementFor(ctx, learningProfileId, args.challengeKey);
  if (args.agreementId && latest?._id !== args.agreementId) throw new ConvexError("This challenge changed on another device");
  return latest;
}

/** Start (or restart) a lock-in. Another active lock-in stops. */
export const start = mutation({
  args: { ...dateArgs, challengeKey: v.string() },
  returns: v.object({ endsOn: v.string() }),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const { localDate, timeZone } = await advanceLearnerDay(ctx, learningProfile, now);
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
  args: { ...dateArgs, challengeKey: v.string(), agreementId: v.optional(v.id("planAgreements")) },
  returns: v.object({ endsOn: v.string() }),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const agreement = await shownAgreement(ctx, learningProfile._id, args);
    if (!agreement) throw new ConvexError("This challenge isn't running");
    const { deadline: endsOn } = await extendAgreement(ctx, agreement, Date.now());
    await emitSuccess(ctx, "lock_in_extend", String(userId), {
      "learning_profile.id": String(learningProfile._id), "challenge.key": args.challengeKey, "challenge.ends_on": endsOn,
    });
    return { endsOn };
  },
});

/** End the attempt now. Its results and Library phrases stay. */
export const stop = mutation({
  args: { ...dateArgs, challengeKey: v.string(), agreementId: v.optional(v.id("planAgreements")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const { localDate } = await advanceLearnerDay(ctx, learningProfile);
    const agreement = await shownAgreement(ctx, learningProfile._id, args);
    if (!agreement || agreement.status !== "active") return null;
    const now = Date.now();
    await endAgreement(ctx, agreement, "ended_by_learner", now);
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
    const { localDate, timeZone } = await advanceLearnerDay(ctx, learningProfile);
    if (!await planForDate(ctx, learningProfile._id, localDate)) {
      await ensureLearningPlan(ctx, { userId, learningProfile, localDate, timeZone });
      return null;
    }
    await keepGoing(ctx, learningProfile._id, localDate);
    await emitSuccess(ctx, "lock_in_keep_going", String(userId), { "learning_profile.id": String(learningProfile._id) });
    return null;
  },
});


/** The learner did the finale for real during this attempt (or takes it back). */
export const setFinaleDone = mutation({
  args: { ...dateArgs, challengeKey: v.string(), agreementId: v.optional(v.id("planAgreements")), done: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const agreement = await shownAgreement(ctx, learningProfile._id, args);
    const challenge = agreement && await agreementChallenge(ctx, agreement);
    if (!agreement || !challenge?.finale) throw new ConvexError("This challenge has no finale");
    const effective = agreementStatusNow(agreement);
    if (effective !== "active" && effective !== "completed") throw new ConvexError("This challenge has ended");
    const now = Date.now();
    await ctx.db.patch(agreement._id, { finaleDoneAt: args.done ? now : undefined, updatedAt: now });
    if (args.done) {
      await emitSuccess(ctx, "lock_in_finale_done", String(userId), {
        "learning_profile.id": String(learningProfile._id), "challenge.key": args.challengeKey,
      });
    }
    return null;
  },
});

/** Remove a Challenge made with L2 from the list when it isn't running. Past results stay. */
export const removeCustom = mutation({
  args: { learningProfileId: v.id("learningProfiles"), challengeKey: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const row = await customChallengeRow(ctx, learningProfile._id, args.challengeKey);
    if (!row) return null;
    const agreement = await latestAgreementFor(ctx, learningProfile._id, args.challengeKey);
    if (agreement && agreementStatusNow(agreement) === "active") throw new ConvexError("Stop your current challenge first");
    // A draft never ran, so it goes. A saved one is archived so past results can still be shown.
    if (row.status === "draft" || !agreement) await ctx.db.delete(row._id);
    else await ctx.db.patch(row._id, { status: "archived", updatedAt: Date.now() });
    return null;
  },
});

const MAX_DRAFTS = 3;

/** Keep a Challenge L2 just wrote as a draft until the learner locks in. Older drafts go. */
export const saveCustomDraft = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), request: v.string(), challenge: customChallengeValidator },
  returns: v.object({ endsOnIfStartedToday: v.string() }),
  handler: async (ctx, args) => {
    if (!isCustomChallengeKey(args.challenge.challengeKey)) throw new ConvexError("Invalid custom Challenge key");
    const drafts = await ctx.db.query("customChallenges")
      .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", args.learningProfileId).eq("status", "draft"))
      .order("desc")
      .take(20);
    for (const draft of drafts.slice(MAX_DRAFTS - 1)) await ctx.db.delete(draft._id);
    const now = Date.now();
    await ctx.db.insert("customChallenges", {
      learningProfileId: args.learningProfileId, challengeKey: args.challenge.challengeKey, status: "draft",
      request: args.request, challenge: args.challenge, createdAt: now, updatedAt: now,
    });
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile) throw new ConvexError("Learning profile not found");
    return { endsOnIfStartedToday: lockInEndsOn(learnerDay(learningProfile, now).localDate, args.challenge.days) };
  },
});
