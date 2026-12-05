import { ConvexError, type Infer } from "convex/values";
import type { roleplayExerciseRefValidator } from "../../schemaValidators";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  isFinalStep,
  isRoleplayStep,
  type AuthoredChallenge,
  type AuthoredChallengeStep,
  type PrepChallengeStep,
} from "../../../shared/challenges/model";
import { authoredChallengeByKey, authoredChallengesForLanguage } from "../../../shared/challenges/packs";
import {
  isLockInActivity,
  LOCK_IN_LIGHT_DAY_MOODS,
  lockInActivityPrefix,
  lockInPartMinutes,
  lockInStepParts,
  orderedChallengeSteps,
  parseLockInActivityId,
  type LockInPart,
  type LockInStatus,
} from "../../../shared/challenges/lock_in";
import { COMMUNICATION_FAMILIES } from "../../../shared/guided-learning/communication_catalog";
import { findLanguageEssentialTopic } from "../guided_learning/essentials_catalog";
import { learningContentLevel } from "../../../shared/learning-profile/proficiency";
import { savePhrasePackTerms } from "../vocabulary/interface";
import { liveLearningPlanActivities } from "./activities";
import { reconcileLearningPlanStatus } from "./plan_status";
import {
  activeAgreements,
  agreementStatusNow,
  endAgreement,
  latestAgreementFor,
  startChallengeAgreement,
  type PlanAgreement,
} from "./agreement";

/**
 * Lock-in Challenges: one active Challenge at a time, a fixed end date, and a
 * daily block that becomes today's plan. See docs/product/lock-in-challenges.md.
 */

import { LEARNING_PLAN_MAX_DAY_ROWS } from "./policy";

type DbCtx = Pick<QueryCtx, "db">;
type RoleplayExerciseRef = Infer<typeof roleplayExerciseRefValidator>;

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
  for (const challenge of authoredChallengesForLanguage(language)) {
    if ((latest.get(challenge.challengeKey)?.edition ?? -1) < challenge.edition) latest.set(challenge.challengeKey, challenge);
  }
  return latest;
}

/** Every Challenge this Learning Profile can lock in to: the authored ones, then the ones made with L2. */
export async function lockInChallenges(ctx: DbCtx, learningProfile: Pick<Doc<"learningProfiles">, "_id" | "language">) {
  const custom = await ctx.db.query("customChallenges")
    .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfile._id).eq("status", "saved"))
    .order("desc")
    .take(20);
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
  if (isCustomChallengeKey(challengeKey)) {
    const row = await customChallengeRow(ctx, learningProfile._id, challengeKey);
    return row?.challenge.language === learningProfile.language ? row.challenge : undefined;
  }
  return latestAuthored(learningProfile.language).get(challengeKey);
}

export async function agreementChallenge(ctx: DbCtx, agreement: PlanAgreement): Promise<AuthoredChallenge | undefined> {
  if (isCustomChallengeKey(agreement.challengeKey)) {
    return (await customChallengeRow(ctx, agreement.learningProfileId, agreement.challengeKey))?.challenge;
  }
  const challenge = authoredChallengeByKey(agreement.challengeKey);
  return challenge?.edition === agreement.edition ? challenge : undefined;
}

export async function activeLockIn(ctx: DbCtx, learningProfileId: Id<"learningProfiles">) {
  for (const agreement of await activeAgreements(ctx, learningProfileId)) {
    const challenge = await agreementChallenge(ctx, agreement);
    if (challenge && agreementStatusNow(agreement) === "active") return { agreement, challenge };
  }
  return null;
}

/** Steps met during the current attempt. */
export async function metStepKeys(ctx: DbCtx, agreement: PlanAgreement, challenge: AuthoredChallenge) {
  const results = await ctx.db.query("challengeStepResults")
    .withIndex("by_agreementId_and_completedAt", (q) => q.eq("agreementId", agreement._id))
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
  const agreement = await startChallengeAgreement(ctx, {
    learningProfileId: learningProfile._id, challenge, localDate, timeZone, now,
  });
  await beginAgreedChallenge(ctx, { learningProfile, challenge, localDate, now });
  return { agreementId: agreement._id, challenge, endsOn: agreement.terms.deadline };
}

export async function beginAgreedChallenge(ctx: MutationCtx, input: {
  learningProfile: Doc<"learningProfiles">;
  challenge: AuthoredChallenge;
  localDate: string;
  now: number;
}) {
  const { learningProfile, challenge, now } = input;
  if (isCustomChallengeKey(challenge.challengeKey)) {
    const row = await customChallengeRow(ctx, learningProfile._id, challenge.challengeKey);
    if (row?.status === "draft") await ctx.db.patch(row._id, { status: "saved", updatedAt: now });
  }
  const phrases = orderedChallengeSteps(challenge).flatMap((step) => step.phrases);
  if (phrases.length) {
    await savePhrasePackTerms(ctx, {
      learningProfileId: learningProfile._id, place: challenge.title, label: challenge.libraryLabel, phrases,
      countsAsCapture: false,
    });
  }
  const plan = await planForDate(ctx, learningProfile._id, input.localDate);
  if (plan) await ensureLockInDay(ctx, plan);
}

export function planForDate(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, localDate: string) {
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
  agreementId: Id<"planAgreements">,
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
      detail: `A mixed review of ${termIds.length} phrases you'll need.`,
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
        challengeKey: challenge.challengeKey, agreementId, edition: challenge.edition, outcomeKey: step.outcomeKey,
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
  agreementId: Id<"planAgreements">;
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
    const activity = await partActivity(ctx, plan, input.agreementId, input.challenge, input.step, part);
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
  const now = Date.now();
  let owner: { agreement: PlanAgreement; challenge: AuthoredChallenge } | null = null;
  for (const agreement of await activeAgreements(ctx, plan.learningProfileId)) {
    const challenge = await agreementChallenge(ctx, agreement);
    if (!challenge) continue;
    if (agreementStatusNow(agreement, now) === "expired") {
      await endAgreement(ctx, agreement, "deadline_passed", now);
      continue;
    }
    owner ??= { agreement, challenge };
  }
  if (!owner) return false;

  const live = await liveLearningPlanActivities(ctx, plan._id);
  // Parts from an earlier attempt at the same Challenge (stopped, then restarted today) don't count.
  if (live.some((activity) => activity.activityId.startsWith(lockInActivityPrefix(owner.challenge.challengeKey))
    && activity.createdAt >= owner.agreement.startedAt)) return true;
  // Unstarted maintenance work, and another Challenge's unfinished parts, leave the day.
  for (const activity of live) {
    if (activity.status === "pending" || activity.status === "blocked"
      || (isLockInActivity(activity.activityId) && activity.status === "in_progress")) {
      await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
    }
  }
  const step = owner.challenge.steps.find((item) => item.stepKey === owner.agreement.currentStepKey);
  if (step) {
    await insertStepBlock(ctx, plan, {
      agreementId: owner.agreement._id, challenge: owner.challenge, step, cycle: 0,
      lightDay: await lightDay(ctx, plan.learningProfileId, plan.localDate),
    });
  }
  return true;
}

const MOST_PARTS_IN_A_BLOCK = 3;

export function keepGoingFits(liveRows: number) {
  return liveRows + MOST_PARTS_IN_A_BLOCK <= LEARNING_PLAN_MAX_DAY_ROWS;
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
  if (!keepGoingFits(live.length)) throw new ConvexError("That's plenty for today");
  const step = active.challenge.steps.find((item) => item.stepKey === active.agreement.currentStepKey);
  if (!step) throw new ConvexError("This challenge is finished");
  await insertStepBlock(ctx, plan, { agreementId: active.agreement._id, challenge: active.challenge, step, cycle: 1, lightDay: false });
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

export async function bindChallengeExercise(
  ctx: DbCtx,
  learningProfileId: Id<"learningProfiles">,
  exerciseRef: RoleplayExerciseRef | undefined,
): Promise<RoleplayExerciseRef | undefined> {
  if (!exerciseRef) return undefined;
  const { challengeKey, edition, outcomeKey, criterionKey, variantKey, rubricVersion } = exerciseRef;
  const ref = { challengeKey, edition, outcomeKey, criterionKey, variantKey, rubricVersion };
  if (!challengeKey) return ref;
  const agreement = await latestAgreementFor(ctx, learningProfileId, challengeKey);
  return agreement && agreementStatusNow(agreement) === "active" ? { ...ref, agreementId: agreement._id } : ref;
}

/**
 * A roleplay met a Challenge step's criterion. The current step advances;
 * meeting the final test completes the lock-in. Nothing counts after the
 * deadline or outside an active attempt.
 */
export async function recordLockInStepMet(ctx: MutationCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  challengeKey: string;
  agreementId?: Id<"planAgreements">;
  roleplayStartedAt: number;
  outcomeKey: string;
  criterionKey: string;
  sourceAttemptKey: string;
  now: number;
}) {
  const agreement = input.agreementId
    ? await ctx.db.get(input.agreementId)
    : await latestAgreementFor(ctx, input.learningProfileId, input.challengeKey);
  if (!agreement || agreement.status !== "active"
    || agreement.learningProfileId !== input.learningProfileId
    || agreement.challengeKey !== input.challengeKey
    || agreement.startedAt > input.roleplayStartedAt) return;
  const challenge = await agreementChallenge(ctx, agreement);
  const step = challenge?.steps.find((entry) => isRoleplayStep(entry)
    && entry.outcomeKey === input.outcomeKey && entry.criterionKey === input.criterionKey);
  if (!challenge || !step) return;
  await recordStepMet(ctx, { agreement, challenge, step, criterionKey: input.criterionKey, sourceAttemptKey: input.sourceAttemptKey, now: input.now });
}

/**
 * Record one met step of the current attempt. Meeting the final step (the
 * final roleplay or the exam) completes the lock-in.
 */
export async function recordStepMet(ctx: MutationCtx, input: {
  agreement: PlanAgreement;
  challenge: AuthoredChallenge;
  step: AuthoredChallengeStep;
  criterionKey: string;
  sourceAttemptKey: string;
  now: number;
}) {
  const { agreement, challenge, step } = input;
  if (agreement.status !== "active" || agreementStatusNow(agreement, input.now) !== "active") return;
  const existing = await ctx.db.query("challengeStepResults")
    .withIndex("by_agreementId_and_stepKey_and_sourceAttemptKey", (q) =>
      q.eq("agreementId", agreement._id).eq("stepKey", step.stepKey).eq("sourceAttemptKey", input.sourceAttemptKey))
    .unique();
  if (existing) return;
  await ctx.db.insert("challengeStepResults", {
    learningProfileId: agreement.learningProfileId,
    agreementId: agreement._id,
    challengeKey: challenge.challengeKey,
    stepKey: step.stepKey,
    sourceAttemptKey: input.sourceAttemptKey,
    criterionKeys: [input.criterionKey],
    completedAt: input.now,
  });
  if (isFinalStep(step)) {
    await endAgreement(ctx, agreement, "verified", input.now);
    return;
  }
  if (agreement.currentStepKey !== step.stepKey) return;
  // Steps met out of order are skipped: the next current step is the first one still unmet.
  const met = await metStepKeys(ctx, agreement, challenge);
  const next = orderedChallengeSteps(challenge).find((entry) => !met.has(entry.stepKey));
  if (next) await ctx.db.patch(agreement._id, { currentStepKey: next.stepKey, updatedAt: input.now });
}

/**
 * A part of today's block was finished. A prep step is met once every part
 * of that block is done; roleplay and exam steps are met only by their verdict.
 */
export async function recordLockInPartDone(ctx: MutationCtx, activity: Doc<"masteryMissions">, now: number) {
  const parsed = parseLockInActivityId(activity.activityId);
  if (!parsed) return;
  const agreement = await latestAgreementFor(ctx, activity.learningProfileId, parsed.challengeKey);
  if (!agreement || agreement.status !== "active" || activity.createdAt < agreement.startedAt) return;
  const challenge = await agreementChallenge(ctx, agreement);
  const step = challenge?.steps.find((entry) => entry.stepKey === parsed.stepKey);
  if (!challenge || step?.kind !== "prep") return;
  const block = (await liveLearningPlanActivities(ctx, activity.planId)).filter((entry) => {
    const part = parseLockInActivityId(entry.activityId);
    return part?.challengeKey === parsed.challengeKey && part.stepKey === parsed.stepKey
      && part.repeat === parsed.repeat && entry.createdAt >= agreement.startedAt;
  });
  if (!block.length || block.some((entry) => entry.status !== "completed")) return;
  await recordStepMet(ctx, {
    agreement, challenge, step, criterionKey: "prep_done",
    sourceAttemptKey: `plan:${activity.planId}:${parsed.repeat}`, now,
  });
}
