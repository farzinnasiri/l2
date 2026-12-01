import { ConvexError, type Infer, v } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../../_generated/server";
import { FEATURES } from "../../../src/constants/features";
import type { AuthoredChallenge } from "../../../src/domains/challenges/model";
import { authoredChallengesForLanguage } from "../../../src/domains/challenges/packs";
import { everydayBand } from "../../../src/domains/vocabulary/everyday-journey";
import { everydayJourneyStatusValidator } from "../../schemaValidators";
import { localDateAt, validatedLocalDate } from "../../platform/time/local_calendar";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { everydayJourneyProjectionForProfile } from "../vocabulary/everyday_journey";

const profileArgs = { learningProfileId: v.id("learningProfiles") };
const stepKeyValidator = v.union(v.string(), v.null());
const enrollmentStatus = v.union(v.literal("active"), v.literal("completed"), v.literal("paused"));
const catalogResult = v.object({
  authored: v.array(v.object({
    challengeKey: v.string(),
    edition: v.number(),
    kind: v.union(v.literal("exchanges"), v.literal("phrases"), v.literal("vocabulary")),
    title: v.string(),
    subtitle: v.string(),
    summary: v.string(),
    estimatedSpanLabel: v.string(),
    isPilot: v.boolean(),
    totalSteps: v.number(),
    completedSteps: v.number(),
    status: v.union(v.literal("available"), enrollmentStatus),
    currentStepKey: stepKeyValidator,
    currentStepTitle: stepKeyValidator,
    currentStepChannel: v.union(v.literal("in_person"), v.literal("text_messages"), v.literal("call"), v.null()),
    revision: v.number(),
  })),
  everyday1000: v.union(v.null(), v.object({
    enrolled: v.boolean(),
    status: everydayJourneyStatusValidator,
    introducedCount: v.number(),
    masteredCount: v.number(),
    totalCount: v.number(),
  })),
});
const enrollResult = v.object({
  enrollmentId: v.id("challengeEnrollments"),
  challengeKey: v.string(),
  edition: v.number(),
  currentStepKey: stepKeyValidator,
  revision: v.number(),
  created: v.boolean(),
});
const completionResult = v.object({
  recorded: v.boolean(),
  enrollmentStatus,
  currentStepKey: stepKeyValidator,
  completedSteps: v.number(),
  totalSteps: v.number(),
});
const continueResult = v.object({
  kind: v.union(v.literal("challenge_step"), v.literal("everyday_1000"), v.literal("start_challenge"), v.literal("practice")),
  title: v.string(),
  subtitle: v.string(),
  ctaLabel: v.string(),
  routeIntentJson: v.string(),
});

function challengePacks(language: string) {
  return FEATURES.REAL_WORLD_CHALLENGES_ENABLED ? authoredChallengesForLanguage(language) : [];
}

function latestPacks(packs: AuthoredChallenge[]) {
  const latest = new Map<string, AuthoredChallenge>();
  for (const pack of packs) {
    if ((latest.get(pack.challengeKey)?.edition ?? -1) < pack.edition) {
      latest.set(pack.challengeKey, pack);
    }
  }
  return [...latest.values()];
}

function orderedSteps(pack: AuthoredChallenge) {
  return [...pack.steps].sort((left, right) => left.order - right.order);
}

function enrollmentForChallenge(ctx: QueryCtx, profileId: Id<"learningProfiles">, challengeKey: string) {
  return ctx.db.query("challengeEnrollments")
    .withIndex("by_learningProfileId_and_challengeKey", (q) =>
      q.eq("learningProfileId", profileId).eq("challengeKey", challengeKey))
    .unique();
}

async function completedStepCount(
  ctx: QueryCtx,
  enrollmentId: Id<"challengeEnrollments">,
  pack: AuthoredChallenge,
) {
  const firstResults = await Promise.all(pack.steps.map((step) =>
    ctx.db.query("challengeStepResults")
      .withIndex("by_enrollmentId_and_stepKey_and_sourceAttemptKey", (q) =>
        q.eq("enrollmentId", enrollmentId).eq("stepKey", step.stepKey))
      .first(),
  ));
  return firstResults.filter(Boolean).length;
}

function everydayJourney(ctx: QueryCtx, profileId: Id<"learningProfiles">, localDate: string) {
  return FEATURES.EVERYDAY_1000_ENABLED
    ? everydayJourneyProjectionForProfile(ctx, profileId, localDate)
    : null;
}

export const listChallenges = query({
  args: profileArgs,
  returns: catalogResult,
  handler: async (ctx, args): Promise<Infer<typeof catalogResult>> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const packs = challengePacks(learningProfile.language);
    const [authored, journey] = await Promise.all([
      Promise.all(latestPacks(packs).map(async (latest) => {
        const enrollment = await enrollmentForChallenge(ctx, learningProfile._id, latest.challengeKey);
        const pack = enrollment
          ? packs.find((candidate) =>
            candidate.challengeKey === enrollment.challengeKey && candidate.edition === enrollment.edition)
          : latest;
        if (!pack) return null;
        const step = enrollment
          ? pack.steps.find((candidate) => candidate.stepKey === enrollment.currentStepKey)
          : orderedSteps(pack)[0];
        return {
          challengeKey: pack.challengeKey,
          edition: pack.edition,
          kind: pack.kind,
          title: pack.title,
          subtitle: pack.subtitle,
          summary: pack.summary,
          estimatedSpanLabel: pack.estimatedSpanLabel,
          isPilot: pack.isPilot ?? false,
          totalSteps: pack.steps.length,
          completedSteps: enrollment ? await completedStepCount(ctx, enrollment._id, pack) : 0,
          status: enrollment?.status ?? "available" as const,
          currentStepKey: step?.stepKey ?? null,
          currentStepTitle: step?.title ?? null,
          currentStepChannel: step?.preferredChannel ?? null,
          revision: enrollment?.revision ?? 0,
        };
      })),
      everydayJourney(ctx, learningProfile._id, localDateAt(Date.now(), "UTC")),
    ]);
    return {
      authored: authored.filter((challenge) => challenge !== null),
      everyday1000: journey ? {
        enrolled: true,
        status: journey.status,
        introducedCount: journey.bands.reduce((total, band) => total + band.introduced, 0),
        masteredCount: journey.bands.reduce((total, band) => total + band.mastered, 0),
        totalCount: journey.bands.length * journey.policy.termsPerPriority,
      } : null,
    };
  },
});

export const enrollChallenge = mutation({
  args: { ...profileArgs, challengeKey: v.string() },
  returns: enrollResult,
  handler: async (ctx, args): Promise<Infer<typeof enrollResult>> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const packs = challengePacks(learningProfile.language).filter((pack) => pack.challengeKey === args.challengeKey);
    const latest = latestPacks(packs)[0];
    if (!latest) throw new ConvexError("Challenge not found");
    const existing = await enrollmentForChallenge(ctx, learningProfile._id, args.challengeKey);
    const now = Date.now();
    if (existing) {
      const resume = existing.status === "paused";
      if (resume && !packs.some((pack) => pack.edition === existing.edition)) {
        throw new ConvexError("Challenge edition not found");
      }
      const revision = existing.revision + (resume ? 1 : 0);
      if (resume) {
        await ctx.db.patch(existing._id, { status: "active", revision, updatedAt: now });
      }
      return {
        enrollmentId: existing._id,
        challengeKey: existing.challengeKey,
        edition: existing.edition,
        currentStepKey: existing.currentStepKey || null,
        revision,
        created: false,
      };
    }

    const firstStep = orderedSteps(latest)[0];
    if (!firstStep) throw new ConvexError("Challenge has no steps");
    const enrollmentId = await ctx.db.insert("challengeEnrollments", {
      learningProfileId: learningProfile._id,
      challengeKey: latest.challengeKey,
      edition: latest.edition,
      status: "active",
      currentStepKey: firstStep.stepKey,
      revision: 1,
      startedAt: now,
      updatedAt: now,
    });
    return {
      enrollmentId,
      challengeKey: latest.challengeKey,
      edition: latest.edition,
      currentStepKey: firstStep.stepKey,
      revision: 1,
      created: true,
    };
  },
});

export const recordChallengeStepCompletion = mutation({
  args: {
    ...profileArgs,
    challengeKey: v.string(),
    stepKey: v.string(),
    sourceAttemptKey: v.string(),
    criterionKeys: v.array(v.string()),
  },
  returns: completionResult,
  handler: async (ctx, args): Promise<Infer<typeof completionResult>> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const enrollment = await enrollmentForChallenge(ctx, learningProfile._id, args.challengeKey);
    const pack = challengePacks(learningProfile.language).find((candidate) =>
      candidate.challengeKey === args.challengeKey && candidate.edition === enrollment?.edition);
    if (!enrollment || !pack) throw new ConvexError("Challenge enrollment not found");
    const steps = orderedSteps(pack);
    const stepIndex = steps.findIndex((step) => step.stepKey === args.stepKey);
    if (stepIndex === -1) throw new ConvexError("Challenge step not found");

    const existing = await ctx.db.query("challengeStepResults")
      .withIndex("by_enrollmentId_and_stepKey_and_sourceAttemptKey", (q) =>
        q.eq("enrollmentId", enrollment._id).eq("stepKey", args.stepKey)
          .eq("sourceAttemptKey", args.sourceAttemptKey))
      .unique();
    let enrollmentStatus = enrollment.status;
    let currentStepKey = enrollment.currentStepKey || null;
    if (!existing) {
      if (enrollment.status === "paused") throw new ConvexError("Resume this Challenge first");
      if (!args.sourceAttemptKey.trim()) throw new ConvexError("Missing source attempt key");
      const now = Date.now();
      await ctx.db.insert("challengeStepResults", {
        ...args,
        enrollmentId: enrollment._id,
        completedAt: now,
      });
      if (enrollment.status === "active" && enrollment.currentStepKey === args.stepKey) {
        currentStepKey = steps[stepIndex + 1]?.stepKey ?? null;
        enrollmentStatus = currentStepKey ? "active" : "completed";
        await ctx.db.patch(enrollment._id, {
          status: enrollmentStatus,
          currentStepKey: currentStepKey ?? "",
          revision: enrollment.revision + 1,
          updatedAt: now,
          ...(currentStepKey === null ? { completedAt: now } : {}),
        });
      }
    }
    return {
      recorded: existing === null,
      enrollmentStatus,
      currentStepKey,
      completedSteps: await completedStepCount(ctx, enrollment._id, pack),
      totalSteps: steps.length,
    };
  },
});

export const getContinueAction = query({
  args: { ...profileArgs, localDate: v.string(), timeZone: v.string() },
  returns: continueResult,
  handler: async (ctx, args): Promise<Infer<typeof continueResult>> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const packs = challengePacks(learningProfile.language);
    if (packs.length) {
      const active = ctx.db.query("challengeEnrollments")
        .withIndex("by_learningProfileId_and_status", (q) =>
          q.eq("learningProfileId", learningProfile._id).eq("status", "active"))
        .order("desc");
      for await (const enrollment of active) {
        const pack = packs.find((candidate) =>
          candidate.challengeKey === enrollment.challengeKey && candidate.edition === enrollment.edition);
        const step = pack?.steps.find((candidate) => candidate.stepKey === enrollment.currentStepKey);
        if (!pack || !step) continue;
        return {
          kind: "challenge_step",
          title: `${pack.title} · Step ${orderedSteps(pack).indexOf(step) + 1}`,
          subtitle: step.title,
          ctaLabel: "Continue Challenge",
          routeIntentJson: JSON.stringify({
            kind: "challenge_step",
            challengeKey: pack.challengeKey,
            edition: pack.edition,
            stepKey: step.stepKey,
            channel: step.preferredChannel,
          }),
        };
      }
    }

    const localDate = validatedLocalDate(args.localDate, args.timeZone, Date.now());
    const journey = await everydayJourney(ctx, learningProfile._id, localDate);
    if (journey?.status === "active" && !journey.completedToday) {
      const canUnlockNext = journey.canUnlockNext;
      return {
        kind: "everyday_1000",
        title: "Everyday 1000",
        subtitle: canUnlockNext
          ? `${everydayBand(journey.activePriority).label} complete. Unlock the next group of Terms.`
          : `${everydayBand(journey.activePriority).label} · Step ${journey.activeStep} of ${journey.policy.stepsPerPriority}`,
        ctaLabel: canUnlockNext ? "View Journey" : "Continue Everyday 1000",
        routeIntentJson: JSON.stringify({
          kind: "everyday_1000",
          ...(canUnlockNext ? { action: "view_journey" } : {
            scope: "everyday_1000",
            mode: "smart",
            size: journey.policy.termsPerStep,
          }),
        }),
      };
    }

    const starter = latestPacks(packs).find((pack) => pack.challengeKey === "it_bar_restaurant");
    if (starter && (learningProfile.proficiency ?? 1) <= 1
      && !await enrollmentForChallenge(ctx, learningProfile._id, starter.challengeKey)) {
      return {
        kind: "start_challenge",
        title: starter.title,
        subtitle: starter.subtitle,
        ctaLabel: "Start Challenge",
        routeIntentJson: JSON.stringify({
          kind: "start_challenge",
          challengeKey: starter.challengeKey,
          edition: starter.edition,
        }),
      };
    }

    return {
      kind: "practice",
      title: "Practice your saved Terms",
      subtitle: "Recall words and phrases from your Library.",
      ctaLabel: "Practice Terms",
      routeIntentJson: JSON.stringify({ kind: "practice", mode: "smart", scope: "all", size: 5 }),
    };
  },
});
