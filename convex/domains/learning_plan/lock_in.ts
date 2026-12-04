import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { FEATURES } from "../../../src/constants/features";
import {
  isFinalStep,
  isRoleplayStep,
  type AuthoredChallenge,
  type AuthoredChallengeStep,
  type PrepChallengeStep,
} from "../../../src/domains/challenges/model";
import { authoredChallengeByKey, authoredChallengesForLanguage } from "../../../src/domains/challenges/packs";
import {
  effectiveLockInStatus,
  isLockInActivity,
  LOCK_IN_LIGHT_DAY_MOODS,
  lockInActivityPrefix,
  lockInEndsOn,
  lockInPartMinutes,
  lockInStepParts,
  orderedChallengeSteps,
  parseLockInActivityId,
  type LockInPart,
  type LockInStatus,
} from "../../../src/domains/challenges/lock-in";
import { COMMUNICATION_FAMILIES } from "../../../src/domains/guided-learning/communication-catalog";
import { findLanguageEssentialTopic } from "../../../src/domains/guided-learning/essentials-catalog";
import { learningContentLevel } from "../../../src/domains/learning-profile/proficiency";
import { localDateAt } from "../../platform/time/local_calendar";
import { savePhrasePackTerms } from "../vocabulary/interface";
import { liveLearningPlanActivities } from "./activities";
import { reconcileLearningPlanStatus } from "./plan_status";

/**
 * Lock-in Challenges: one active Challenge at a time, a fixed end date, and a
 * daily block that becomes today's plan. See docs/product/lock-in-challenges.md.
 */

type Enrollment = Doc<"challengeEnrollments">;
type DbCtx = Pick<QueryCtx, "db">;

/** Challenges made with L2 have keys like `custom_…`; authored ones never do. */
export const CUSTOM_CHALLENGE_PREFIX = "custom_";

export function isCustomChallengeKey(challengeKey: string) {
  return challengeKey.startsWith(CUSTOM_CHALLENGE_PREFIX);
}

export function customChallengeRow(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, challengeKey: string) {
  return ctx.db.query("customChallenges")
    .withIndex("by_learningProfileId_and_challengeKey", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("challengeKey", challengeKey))
    .unique();
}

function latestAuthored(language: string) {
  const latest = new Map<string, AuthoredChallenge>();
  if (!FEATURES.REAL_WORLD_CHALLENGES_ENABLED) return latest;
  for (const challenge of authoredChallengesForLanguage(language)) {
    if ((latest.get(challenge.challengeKey)?.edition ?? -1) < challenge.edition) latest.set(challenge.challengeKey, challenge);
  }
  return latest;
}

/** Every Challenge this Learning Profile can lock in to: the authored ones, then the ones made with L2. */
export async function lockInChallenges(ctx: DbCtx, learningProfile: Pick<Doc<"learningProfiles">, "_id" | "language">) {
  const custom = FEATURES.REAL_WORLD_CHALLENGES_ENABLED ? await ctx.db.query("customChallenges")
    .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", "saved"))
    .order("desc")
    .take(20) : [];
  return [
    ...latestAuthored(learningProfile.language).values(),
    ...custom.filter((row) => row.challenge.language === learningProfile.language).map((row) => row.challenge),
  ];
}

/** The newest edition of a Challenge, including an unsaved draft made with L2. */
export async function latestChallenge(
  ctx: DbCtx,
  learningProfile: Pick<Doc<"learningProfiles">, "_id" | "language">,
  challengeKey: string,
): Promise<AuthoredChallenge | undefined> {
  if (!FEATURES.REAL_WORLD_CHALLENGES_ENABLED) return undefined;
  if (isCustomChallengeKey(challengeKey)) {
    const row = await customChallengeRow(ctx, learningProfile._id, challengeKey);
    return row?.challenge.language === learningProfile.language ? row.challenge : undefined;
  }
  return latestAuthored(learningProfile.language).get(challengeKey);
}

export async function enrollmentChallenge(ctx: DbCtx, enrollment: Enrollment): Promise<AuthoredChallenge | undefined> {
  if (isCustomChallengeKey(enrollment.challengeKey)) {
    return (await customChallengeRow(ctx, enrollment.learningProfileId, enrollment.challengeKey))?.challenge;
  }
  const challenge = authoredChallengeByKey(enrollment.challengeKey);
  return challenge?.edition === enrollment.edition ? challenge : undefined;
}

/** Status today, judged in the time zone the lock-in started in so every surface agrees. */
export function enrollmentStatus(enrollment: Enrollment, now = Date.now()): LockInStatus {
  return effectiveLockInStatus(enrollment.status, enrollment.endsOn, localDateAt(now, enrollment.timeZone));
}

export function challengeEnrollment(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, challengeKey: string) {
  return ctx.db.query("challengeEnrollments")
    .withIndex("by_learningProfileId_and_challengeKey", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("challengeKey", challengeKey))
    .unique();
}

/** The active lock-in, unless its deadline has passed. */
export async function activeLockIn(ctx: DbCtx, learningProfileId: Id<"learningProfiles">) {
  const active = await ctx.db.query("challengeEnrollments")
    .withIndex("by_learningProfileId_and_status", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("status", "active"))
    .take(4);
  for (const enrollment of active) {
    const challenge = await enrollmentChallenge(ctx, enrollment);
    if (challenge && enrollmentStatus(enrollment) === "active") return { enrollment, challenge };
  }
  return null;
}

/** Steps met during the current attempt. */
export async function metStepKeys(ctx: DbCtx, enrollment: Enrollment, challenge: AuthoredChallenge) {
  const results = await ctx.db.query("challengeStepResults")
    .withIndex("by_enrollmentId_and_completedAt", (q) =>
      q.eq("enrollmentId", enrollment._id).gte("completedAt", enrollment.startedAt))
    .take(200);
  const stepKeys = new Set(challenge.steps.map((step) => step.stepKey));
  return new Set(results.map((result) => result.stepKey).filter((stepKey) => stepKeys.has(stepKey)));
}

/** Start a new attempt. Any other active lock-in stops: there is one at a time. */
export async function startLockIn(ctx: MutationCtx, input: {
  learningProfile: Doc<"learningProfiles">;
  challengeKey: string;
  localDate: string;
  timeZone: string;
  now: number;
}) {
  const { learningProfile, localDate, timeZone, now } = input;
  const challenge = await latestChallenge(ctx, learningProfile, input.challengeKey);
  if (!challenge) throw new ConvexError("Challenge not found");
  if (isCustomChallengeKey(challenge.challengeKey)) {
    const row = await customChallengeRow(ctx, learningProfile._id, challenge.challengeKey);
    if (row?.status === "draft") await ctx.db.patch(row._id, { status: "saved", updatedAt: now });
  }
  const first = orderedChallengeSteps(challenge)[0];
  if (!first) throw new ConvexError("Challenge has no steps");

  const others = await ctx.db.query("challengeEnrollments")
    .withIndex("by_learningProfileId_and_status", (q) =>
      q.eq("learningProfileId", learningProfile._id).eq("status", "active"))
    .take(10);
  for (const other of others) {
    if (other.challengeKey !== challenge.challengeKey) {
      await ctx.db.patch(other._id, { status: "stopped", revision: other.revision + 1, updatedAt: now });
    }
  }

  const attempt = {
    edition: challenge.edition,
    status: "active" as const,
    currentStepKey: first.stepKey,
    startedAt: now,
    startedOn: localDate,
    endsOn: lockInEndsOn(localDate, challenge.days),
    timeZone,
    extendedAt: undefined,
    finaleDoneAt: undefined,
    completedAt: undefined,
    updatedAt: now,
  };
  const existing = await challengeEnrollment(ctx, learningProfile._id, challenge.challengeKey);
  const enrollmentId = existing
    ? (await ctx.db.patch(existing._id, { ...attempt, revision: existing.revision + 1 }), existing._id)
    : await ctx.db.insert("challengeEnrollments", {
      learningProfileId: learningProfile._id, challengeKey: challenge.challengeKey, revision: 1, ...attempt,
    });

  const phrases = orderedChallengeSteps(challenge).flatMap((step) => step.phrases);
  if (phrases.length) {
    await savePhrasePackTerms(ctx, {
      learningProfileId: learningProfile._id, place: challenge.title, label: challenge.libraryLabel, phrases,
      // L2 provides these phrases; they aren't the learner's captures and don't charge the battery.
      countsAsCapture: false,
    });
  }
  const plan = await planForDate(ctx, learningProfile._id, localDate);
  if (plan) await ensureLockInDay(ctx, plan);
  return { enrollmentId, challenge, endsOn: attempt.endsOn };
}

function planForDate(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, localDate: string) {
  return ctx.db.query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("localDate", localDate))
    .unique();
}

async function lightDay(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, localDate: string) {
  const mood = await ctx.db.query("dailyMoodCheckIns")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("localDate", localDate))
    .unique();
  return Boolean(mood && LOCK_IN_LIGHT_DAY_MOODS.has(mood.response));
}

function communicationTarget(step: AuthoredChallengeStep) {
  if (!step.learn) return null;
  const family = COMMUNICATION_FAMILIES.find((item) => item.id === step.learn!.familyId);
  const target = family?.targets.find((item) => item.id === step.learn!.targetId);
  return family && target ? { family, target } : null;
}

async function partActivity(
  ctx: MutationCtx,
  plan: Doc<"masteryPlans">,
  challenge: AuthoredChallenge,
  step: AuthoredChallengeStep,
  part: LockInPart,
): Promise<PartActivity | null> {
  if (part === "words") {
    const termIds: Id<"terms">[] = [];
    for (const phrase of step.phrases.slice(0, 10)) {
      const term = await ctx.db.query("terms")
        .withIndex("by_learningProfileId_and_termLower", (q) =>
          q.eq("learningProfileId", plan.learningProfileId).eq("termLower", phrase.term.trim().toLowerCase()))
        .first();
      if (term && !term.isArchived) termIds.push(term._id);
    }
    if (!termIds.length) return null;
    return {
      family: "retrieval",
      title: `Phrases: ${step.title}`,
      detail: `${termIds.length} phrases you'll need, said from memory.`,
      launch: { kind: "practice", mode: "smart", size: 10, sessionPurpose: `Phrases for ${step.title}`, termIds },
      availability: "anytime",
    };
  }
  if (part === "learn") {
    const resolved = communicationTarget(step);
    const profile = await ctx.db.get(plan.learningProfileId);
    if (!resolved || !profile) return null;
    const topicId = `${plan.language}.communication.${resolved.family.id}.${resolved.target.id}.l${learningContentLevel(profile.proficiency ?? 1)}`;
    return {
      family: "production",
      title: `Learn: ${resolved.target.label}`,
      detail: resolved.target.outcome,
      launch: {
        kind: "guided_learning",
        target: {
          id: topicId, categoryId: resolved.family.id, label: resolved.target.label,
          outcome: resolved.target.outcome, strategy: "communication",
        },
        difficulty: "adaptive",
        selection: { mode: "practice", topicId, practiceSlotId: null, familyId: resolved.family.id, targetId: resolved.target.id },
      },
      availability: "coach_window",
    };
  }
  if (part === "session") return step.kind === "prep" ? sessionActivity(step) : null;
  if (part === "exam") {
    return {
      family: "production",
      title: step.title,
      detail: step.summary,
      launch: { kind: "challenge_exam", challengeKey: challenge.challengeKey, edition: challenge.edition, stepKey: step.stepKey },
      availability: "anytime",
    };
  }
  if (!isRoleplayStep(step)) return null;
  return {
    family: "production",
    title: step.finalTest ? step.title : `Roleplay: ${step.title}`,
    detail: step.summary,
    launch: {
      kind: "roleplay",
      situation: step.roleplaySeed.situation,
      difficulty: step.finalTest ? "challenge" : "adaptive",
      pressure: step.roleplaySeed.pressure,
      castMode: "one",
      channel: step.preferredChannel,
      briefGoals: step.roleplaySeed.briefGoals,
      exerciseRef: {
        challengeKey: challenge.challengeKey, edition: challenge.edition, outcomeKey: step.outcomeKey,
        criterionKey: step.criterionKey, variantKey: step.variantKey, rubricVersion: step.rubricVersion,
      },
    },
    availability: "coach_window",
  };
}

type PartActivity = Pick<Doc<"masteryMissions">, "family" | "title" | "detail" | "launch" | "availability">;

/** A prep step's Practice session, launched the way the Practice tab launches it. */
function sessionActivity(step: PrepChallengeStep): PartActivity | null {
  const session = step.session;
  switch (session?.kind) {
    case "grammar": {
      const topic = findLanguageEssentialTopic(session.topicId);
      if (!topic) return null;
      return {
        family: "input",
        title: `Grammar: ${topic.title}`,
        detail: topic.outcome,
        launch: {
          kind: "guided_learning",
          target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
          difficulty: "adaptive",
          selection: { mode: "lesson", topicId: topic.id, practiceSlotId: null },
        },
        availability: "coach_window",
      };
    }
    case "scene":
      return {
        family: "production",
        title: `Describe: ${step.title}`,
        detail: step.summary,
        launch: { kind: "scene_description", topic: session.topic, difficulty: "adaptive", complexity: session.complexity },
        availability: "coach_window",
      };
    case "speaking":
      return {
        family: "production",
        title: `Speak: ${step.title}`,
        detail: step.summary,
        launch: { kind: "speaking", topic: session.topic, communicationAim: session.communicationAim, plannedSeconds: session.plannedSeconds },
        availability: "coach_window",
      };
    case "reading":
      return {
        family: "input",
        title: `Read: ${step.title}`,
        detail: step.summary,
        launch: {
          kind: "reading_lab", format: session.format, topic: session.topic, topicSource: "custom", length: "short", difficulty: "adaptive",
        },
        availability: "coach_window",
      };
    default:
      return null;
  }
}

async function insertStepBlock(ctx: MutationCtx, plan: Doc<"masteryPlans">, input: {
  challenge: AuthoredChallenge;
  step: AuthoredChallengeStep;
  cycle: 0 | 1;
  lightDay: boolean;
}) {
  const live = await liveLearningPlanActivities(ctx, plan._id);
  const repeat = live.filter((activity) =>
    activity.activityId.startsWith(`${lockInActivityPrefix(input.challenge.challengeKey)}${input.step.stepKey}:`)).length;
  let ordinal = live.reduce((next, activity) => Math.max(next, activity.ordinal + 1), 0);
  const now = Date.now();
  for (const part of lockInStepParts(input.step, { lightDay: input.lightDay })) {
    const activity = await partActivity(ctx, plan, input.challenge, input.step, part);
    if (!activity) continue;
    await ctx.db.insert("masteryMissions", {
      planId: plan._id,
      learningProfileId: plan.learningProfileId,
      language: plan.language,
      ordinal: ordinal++,
      cycle: input.cycle,
      activityId: `${lockInActivityPrefix(input.challenge.challengeKey)}${input.step.stepKey}:${part}:${repeat}`,
      ...activity,
      reasonCode: "lock_in_challenge",
      status: "pending",
      slotKey: `lock_in:${input.step.stepKey}:${part}:${repeat}`,
      slotKind: "fixed_commitment",
      selectionScore: 0,
      estimatedMinutes: lockInPartMinutes(input.step, part),
      createdAt: now,
      updatedAt: now,
    });
  }
  await reconcileLearningPlanStatus(ctx, plan._id, now);
}

/**
 * Make today's plan the active lock-in's block. Returns true while a lock-in
 * owns the day, so the caller leaves maintenance activities out.
 */
export async function ensureLockInDay(ctx: MutationCtx, plan: Doc<"masteryPlans">) {
  const enrollments = await ctx.db.query("challengeEnrollments")
    .withIndex("by_learningProfileId_and_status", (q) =>
      q.eq("learningProfileId", plan.learningProfileId).eq("status", "active"))
    .take(4);
  const now = Date.now();
  let owner: { enrollment: Enrollment; challenge: AuthoredChallenge } | null = null;
  for (const enrollment of enrollments) {
    const challenge = await enrollmentChallenge(ctx, enrollment);
    if (!challenge) continue;
    if (enrollmentStatus(enrollment, now) === "expired") {
      await ctx.db.patch(enrollment._id, { status: "expired", revision: enrollment.revision + 1, updatedAt: now });
      continue;
    }
    owner ??= { enrollment, challenge };
  }
  if (!owner) return false;

  const live = await liveLearningPlanActivities(ctx, plan._id);
  // Parts from an earlier attempt at the same Challenge (stopped, then restarted today) don't count.
  if (live.some((activity) => activity.activityId.startsWith(lockInActivityPrefix(owner.challenge.challengeKey))
    && activity.createdAt >= owner.enrollment.startedAt)) return true;
  // Unstarted maintenance work, and another Challenge's unfinished parts, leave the day.
  for (const activity of live) {
    if (activity.status === "pending" || activity.status === "blocked"
      || (isLockInActivity(activity.activityId) && activity.status === "in_progress")) {
      await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
    }
  }
  const step = owner.challenge.steps.find((item) => item.stepKey === owner.enrollment.currentStepKey);
  if (step) {
    await insertStepBlock(ctx, plan, {
      challenge: owner.challenge, step, cycle: 0,
      lightDay: await lightDay(ctx, plan.learningProfileId, plan.localDate),
    });
  }
  return true;
}

/** Add the current step's block again after today's is done: lock in harder. */
export async function keepGoing(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, localDate: string) {
  const active = await activeLockIn(ctx, learningProfileId);
  const plan = await planForDate(ctx, learningProfileId, localDate);
  if (!active || !plan) throw new ConvexError("No challenge today");
  const live = await liveLearningPlanActivities(ctx, plan._id);
  if (live.some((activity) => isLockInActivity(activity.activityId) && activity.status !== "completed")) {
    throw new ConvexError("Finish today's block first");
  }
  const step = active.challenge.steps.find((item) => item.stepKey === active.enrollment.currentStepKey);
  if (!step) throw new ConvexError("This challenge is finished");
  await insertStepBlock(ctx, plan, { challenge: active.challenge, step, cycle: 1, lightDay: false });
}

/** A low Daily Mood takes today's unstarted Learn part out of the block. */
export async function lightenLockInDay(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, localDate: string) {
  const plan = await planForDate(ctx, learningProfileId, localDate);
  if (!plan) return;
  const now = Date.now();
  let changed = false;
  for (const activity of await liveLearningPlanActivities(ctx, plan._id)) {
    if (isLockInActivity(activity.activityId) && activity.activityId.includes(":learn:") && activity.status === "pending") {
      await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
      changed = true;
    }
  }
  if (changed) await reconcileLearningPlanStatus(ctx, plan._id, now);
}

/**
 * A roleplay met a Challenge step's criterion. The current step advances;
 * meeting the final test completes the lock-in. Nothing counts after the
 * deadline or outside an active attempt.
 */
export async function recordLockInStepMet(ctx: MutationCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  challengeKey: string;
  outcomeKey: string;
  criterionKey: string;
  sourceAttemptKey: string;
  now: number;
}) {
  const enrollment = await challengeEnrollment(ctx, input.learningProfileId, input.challengeKey);
  if (!enrollment || enrollment.status !== "active") return;
  const challenge = await enrollmentChallenge(ctx, enrollment);
  const step = challenge?.steps.find((entry) => isRoleplayStep(entry)
    && entry.outcomeKey === input.outcomeKey && entry.criterionKey === input.criterionKey);
  if (!challenge || !step) return;
  await recordStepMet(ctx, { enrollment, challenge, step, criterionKey: input.criterionKey, sourceAttemptKey: input.sourceAttemptKey, now: input.now });
}

/**
 * Record one met step of the current attempt. Meeting the final step (the
 * final roleplay or the exam) completes the lock-in.
 */
export async function recordStepMet(ctx: MutationCtx, input: {
  enrollment: Enrollment;
  challenge: AuthoredChallenge;
  step: AuthoredChallengeStep;
  criterionKey: string;
  sourceAttemptKey: string;
  now: number;
}) {
  const { enrollment, challenge, step } = input;
  if (enrollment.status !== "active" || enrollmentStatus(enrollment, input.now) !== "active") return;
  const existing = await ctx.db.query("challengeStepResults")
    .withIndex("by_enrollmentId_and_stepKey_and_sourceAttemptKey", (q) =>
      q.eq("enrollmentId", enrollment._id).eq("stepKey", step.stepKey).eq("sourceAttemptKey", input.sourceAttemptKey))
    .unique();
  if (existing) return;
  await ctx.db.insert("challengeStepResults", {
    learningProfileId: enrollment.learningProfileId,
    enrollmentId: enrollment._id,
    challengeKey: challenge.challengeKey,
    stepKey: step.stepKey,
    sourceAttemptKey: input.sourceAttemptKey,
    criterionKeys: [input.criterionKey],
    completedAt: input.now,
  });
  if (isFinalStep(step)) {
    await ctx.db.patch(enrollment._id, {
      status: "completed", completedAt: input.now, revision: enrollment.revision + 1, updatedAt: input.now,
    });
    return;
  }
  if (enrollment.currentStepKey !== step.stepKey) return;
  // Steps met out of order are skipped: the next current step is the first one still unmet.
  const met = await metStepKeys(ctx, enrollment, challenge);
  const next = orderedChallengeSteps(challenge).find((entry) => !met.has(entry.stepKey));
  if (next) {
    await ctx.db.patch(enrollment._id, { currentStepKey: next.stepKey, revision: enrollment.revision + 1, updatedAt: input.now });
  }
}

/**
 * A part of today's block was finished. A prep step is met once every part
 * of that block is done; roleplay and exam steps are met only by their verdict.
 */
export async function recordLockInPartDone(ctx: MutationCtx, activity: Doc<"masteryMissions">, now: number) {
  const parsed = parseLockInActivityId(activity.activityId);
  if (!parsed) return;
  const enrollment = await challengeEnrollment(ctx, activity.learningProfileId, parsed.challengeKey);
  if (!enrollment || enrollment.status !== "active" || activity.createdAt < enrollment.startedAt) return;
  const challenge = await enrollmentChallenge(ctx, enrollment);
  const step = challenge?.steps.find((entry) => entry.stepKey === parsed.stepKey);
  if (!challenge || step?.kind !== "prep") return;
  const block = (await liveLearningPlanActivities(ctx, activity.planId)).filter((entry) => {
    const part = parseLockInActivityId(entry.activityId);
    return part?.challengeKey === parsed.challengeKey && part.stepKey === parsed.stepKey
      && part.repeat === parsed.repeat && entry.createdAt >= enrollment.startedAt;
  });
  if (!block.length || block.some((entry) => entry.status !== "completed")) return;
  await recordStepMet(ctx, {
    enrollment, challenge, step, criterionKey: "prep_done",
    sourceAttemptKey: `plan:${activity.planId}:${parsed.repeat}`, now,
  });
}
