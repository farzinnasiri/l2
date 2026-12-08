import { ConvexError, type Infer } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { planAgreementTermsValidator } from "../../schemaValidators";
import { isFinalStep, type AuthoredChallenge } from "../../../shared/challenges/model";
import {
  addDays,
  effectiveLockInStatus,
  LOCK_IN_EXTENSION_DAYS,
  lockInEndsOn,
  orderedChallengeSteps,
  type LockInStatus,
} from "../../../shared/challenges/lock_in";
import { localDateAt } from "../../platform/time/local_calendar";

export type PlanAgreement = Doc<"planAgreements">;
export type PlanAgreementRevision = Doc<"planAgreementRevisions">;
export type PlanAgreementTerms = Infer<typeof planAgreementTermsValidator>;
type DbCtx = Pick<QueryCtx, "db">;

export function challengeTerms(challenge: AuthoredChallenge, startsOn: string, timeZone: string): PlanAgreementTerms {
  const final = orderedChallengeSteps(challenge).find(isFinalStep) ?? orderedChallengeSteps(challenge).at(-1);
  if (!final) throw new ConvexError("Challenge has no steps");
  return {
    title: challenge.title,
    goal: challenge.outcome,
    days: challenge.days,
    dailyMinutes: challenge.dailyMinutes,
    startsOn,
    deadline: lockInEndsOn(startsOn, challenge.days),
    timeZone,
    extendable: true,
    verification: { stepKey: final.stepKey, kind: final.kind ?? "roleplay" },
  };
}

export function termsMovedTo(terms: PlanAgreementTerms, startsOn: string, timeZone: string): PlanAgreementTerms {
  return { ...terms, startsOn, deadline: lockInEndsOn(startsOn, terms.days), timeZone };
}

export function isVerificationStep(agreement: PlanAgreement, stepKey: string) {
  return agreement.terms.verification.stepKey === stepKey;
}

const LOCK_IN_STATUS = {
  active: "active",
  verified: "completed",
  ended_by_learner: "stopped",
  deadline_passed: "expired",
} as const satisfies Record<PlanAgreement["status"], LockInStatus>;

export function agreementStatusOn(agreement: PlanAgreement, localDate: string): LockInStatus {
  return effectiveLockInStatus(LOCK_IN_STATUS[agreement.status], agreement.terms.deadline, localDate);
}

export function agreementStatusNow(agreement: PlanAgreement, now = Date.now()): LockInStatus {
  return agreementStatusOn(agreement, localDateAt(now, agreement.terms.timeZone));
}

export function activeAgreements(ctx: DbCtx, learningProfileId: Id<"learningProfiles">) {
  return ctx.db.query("planAgreements")
    .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfileId).eq("status", "active"))
    .take(4);
}

export async function latestAgreementFor(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, challengeKey: string) {
  return await ctx.db.query("planAgreements")
    .withIndex("by_learningProfileId_and_challengeKey_and_startedAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("challengeKey", challengeKey))
    .order("desc")
    .first();
}

export async function endAgreement(ctx: MutationCtx, agreement: PlanAgreement, status: Exclude<PlanAgreement["status"], "active">, now: number) {
  if (agreement.status !== "active") return;
  await ctx.db.patch(agreement._id, { status, endedAt: now, updatedAt: now });
}

async function openProposals(ctx: DbCtx, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("planAgreementRevisions")
    .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfileId).eq("status", "proposed"))
    .take(10);
}

async function runningRevisionId(ctx: DbCtx, learningProfileId: Id<"learningProfiles">, now: number) {
  const running = (await activeAgreements(ctx, learningProfileId))
    .filter((agreement) => agreementStatusNow(agreement, now) === "active");
  return running[0]?.revisionId;
}

export async function proposeChallenge(ctx: MutationCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  challenge: AuthoredChallenge;
  proposedBy: PlanAgreementRevision["proposedBy"];
  localDate: string;
  timeZone: string;
  now: number;
}) {
  for (const open of await openProposals(ctx, input.learningProfileId)) {
    await ctx.db.patch(open._id, { status: "withdrawn", decidedAt: input.now });
  }
  return await ctx.db.insert("planAgreementRevisions", {
    learningProfileId: input.learningProfileId,
    baseRevisionId: await runningRevisionId(ctx, input.learningProfileId, input.now),
    status: "proposed",
    proposedBy: input.proposedBy,
    challengeKey: input.challenge.challengeKey,
    edition: input.challenge.edition,
    terms: challengeTerms(input.challenge, input.localDate, input.timeZone),
    createdAt: input.now,
  });
}

export async function declineProposal(ctx: MutationCtx, revisionId: Id<"planAgreementRevisions">, now: number) {
  const revision = await ctx.db.get(revisionId);
  if (revision?.status === "proposed") await ctx.db.patch(revisionId, { status: "declined", decidedAt: now });
}

export async function acceptProposal(ctx: MutationCtx, input: {
  revisionId: Id<"planAgreementRevisions">;
  challenge: AuthoredChallenge;
  localDate: string;
  timeZone: string;
  now: number;
}) {
  const revision = await ctx.db.get(input.revisionId);
  if (!revision || revision.status !== "proposed") throw new ConvexError("This proposal is no longer open");
  if (revision.challengeKey !== input.challenge.challengeKey || revision.edition !== input.challenge.edition) {
    throw new ConvexError("This proposal is out of date");
  }
  const { now } = input;
  if (revision.baseRevisionId !== await runningRevisionId(ctx, revision.learningProfileId, now)) {
    throw new ConvexError("This proposal is out of date");
  }
  const terms = termsMovedTo(revision.terms, input.localDate, input.timeZone);
  const first = orderedChallengeSteps(input.challenge)[0];
  if (!first) throw new ConvexError("Challenge has no steps");
  for (const other of await activeAgreements(ctx, revision.learningProfileId)) {
    await endAgreement(ctx, other, agreementStatusNow(other, now) === "expired" ? "deadline_passed" : "ended_by_learner", now);
  }
  const agreementId = await ctx.db.insert("planAgreements", {
    learningProfileId: revision.learningProfileId,
    challengeKey: revision.challengeKey,
    edition: revision.edition,
    status: "active",
    revisionId: revision._id,
    terms,
    currentStepKey: first.stepKey,
    startedAt: now,
    updatedAt: now,
  });
  await ctx.db.patch(revision._id, { status: "accepted", agreementId, terms, decidedAt: now });
  return (await ctx.db.get(agreementId))!;
}

export async function startChallengeAgreement(ctx: MutationCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  challenge: AuthoredChallenge;
  localDate: string;
  timeZone: string;
  now: number;
}) {
  const revisionId = await proposeChallenge(ctx, { ...input, proposedBy: "learner" });
  return await acceptProposal(ctx, { ...input, revisionId });
}

export async function extendAgreement(ctx: MutationCtx, agreement: PlanAgreement, now: number) {
  if (agreementStatusNow(agreement, now) !== "active") throw new ConvexError("This challenge isn't running");
  if (!agreement.terms.extendable) throw new ConvexError("This challenge was already extended");
  const terms = { ...agreement.terms, deadline: addDays(agreement.terms.deadline, LOCK_IN_EXTENSION_DAYS), extendable: false };
  const revisionId = await ctx.db.insert("planAgreementRevisions", {
    learningProfileId: agreement.learningProfileId,
    agreementId: agreement._id,
    baseRevisionId: agreement.revisionId,
    status: "accepted",
    proposedBy: "learner",
    challengeKey: agreement.challengeKey,
    edition: agreement.edition,
    terms,
    createdAt: now,
    decidedAt: now,
  });
  await ctx.db.patch(agreement._id, { revisionId, terms, updatedAt: now });
  return terms;
}
