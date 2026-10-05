import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  CATCH_UP_MILESTONES,
  CATCH_UP_POLICY,
  catchUpPeriod,
  catchUpTurnLimit,
  type CatchUpProgress,
  type CatchUpPromptContext,
} from "../../../src/domains/learning-plan/catch-up";
import { FEATURES } from "../../../src/constants/features";
import { localDateAt, localMinuteAt } from "../../platform/time/local_calendar";
import { liveLearningPlanActivities } from "./activities";
import { reconcileLearningPlanStatus } from "./plan_status";
import { recordActivityEvidence } from "./activity_evidence";
import { emitSuccess } from "../../platform/observability/wide_events";

export const CATCH_UP_ACTIVITY_ID = "catch_up_daily";
type ReadCtx = MutationCtx | QueryCtx;

export async function catchUpJourney(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  return await ctx.db
    .query("catchUpJourneys")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .unique();
}

export function journeyAvailable(journey: Doc<"catchUpJourneys">, now: number) {
  const today = localDateAt(now, journey.timeZone);
  return (
    FEATURES.CATCH_UP_JOURNEY_ENABLED &&
    today <= journey.endsOn &&
    (journey.status === "active" ||
      (journey.status === "completed" && journey.lastCompletedOn === today))
  );
}

export async function catchUpsForDate(
  ctx: ReadCtx,
  journeyId: Id<"catchUpJourneys">,
  localDate: string,
) {
  return await ctx.db
    .query("catchUpSessions")
    .withIndex("by_journeyId_and_localDate", (q) =>
      q.eq("journeyId", journeyId).eq("localDate", localDate),
    )
    .take(2);
}

export async function catchUpForConversation(
  ctx: ReadCtx,
  generalConversationId: Id<"chatSessions">,
) {
  return await ctx.db
    .query("catchUpSessions")
    .withIndex("by_generalConversationId", (q) =>
      q.eq("generalConversationId", generalConversationId),
    )
    .unique();
}

export async function activeCatchUpForConversation(
  ctx: ReadCtx,
  generalConversationId: Id<"chatSessions">,
  now = Date.now(),
) {
  const session = await catchUpForConversation(ctx, generalConversationId);
  if (
    !session ||
    session.status !== "active" ||
    session.turnCount >= catchUpTurnLimit(session.phase)
  )
    return null;
  const journey = await ctx.db.get(session.journeyId);
  if (
    !journey ||
    !journeyAvailable(journey, now) ||
    session.localDate !== localDateAt(now, journey.timeZone)
  )
    return null;
  return session;
}

export async function ensureCatchUpActivity(
  ctx: MutationCtx,
  plan: Doc<"masteryPlans">,
) {
  const journey = await catchUpJourney(ctx, plan.learningProfileId);
  const activities = await liveLearningPlanActivities(ctx, plan._id);
  const existing = activities.find(
    (activity) => activity.activityId === CATCH_UP_ACTIVITY_ID,
  );
  if (
    !journey ||
    !journeyAvailable(journey, Date.now()) ||
    plan.localDate !== localDateAt(Date.now(), journey.timeZone)
  ) {
    if (existing && existing.status !== "completed") {
      await ctx.db.patch(existing._id, {
        status: "replaced",
        replacedAt: Date.now(),
        updatedAt: Date.now(),
      });
      await reconcileLearningPlanStatus(ctx, plan._id, Date.now());
    }
    return null;
  }
  if (existing) return existing._id;
  // A paused Journey hides its unfinished activity; resuming restores that
  // same record so an in-flight conversation keeps its completion link.
  const suspended = await ctx.db
    .query("masteryMissions")
    .withIndex("by_planId_and_slotKey_and_status", (q) =>
      q
        .eq("planId", plan._id)
        .eq("slotKey", "fixed:catch_up")
        .eq("status", "replaced"),
    )
    .order("desc")
    .first();
  if (suspended) {
    await ctx.db.patch(suspended._id, {
      status: suspended.startedAt ? "in_progress" : "pending",
      replacedAt: undefined,
      updatedAt: Date.now(),
    });
    await reconcileLearningPlanStatus(ctx, plan._id, Date.now());
    return suspended._id;
  }
  const completed = (
    await catchUpsForDate(ctx, journey._id, plan.localDate)
  ).find((session) => session.status === "completed");
  // An accepted Journey occupies an unstarted production slot when one exists.
  const replaced = activities.find(
    (activity) =>
      activity.family === "production" &&
      activity.status === "pending" &&
      activity.slotKind === "capability",
  );
  const now = Date.now();
  if (replaced)
    await ctx.db.patch(replaced._id, {
      status: "replaced",
      replacedAt: now,
      updatedAt: now,
    });
  const activityId = await ctx.db.insert("masteryMissions", {
    planId: plan._id,
    learningProfileId: plan.learningProfileId,
    language: plan.language,
    ordinal:
      replaced?.ordinal ??
      activities.reduce(
        (next, activity) => Math.max(next, activity.ordinal + 1),
        0,
      ),
    cycle: 0,
    activityId: CATCH_UP_ACTIVITY_ID,
    family: "production",
    title: "Catch up with L2",
    detail: `${journey.completedDays} of ${journey.targetDays} catch-up days · About 5 min`,
    reasonCode: "catch_up_journey",
    status: completed ? "completed" : "pending",
    launch: { kind: "catch_up", journeyId: journey._id },
    availability: "anytime",
    slotKey: "fixed:catch_up",
    slotKind: "fixed_commitment",
    selectionScore: 0,
    ...(completed
      ? { sourceId: String(completed._id), completedAt: completed.completedAt }
      : {}),
    createdAt: now,
    updatedAt: now,
  });
  await reconcileLearningPlanStatus(ctx, plan._id, now);
  return activityId;
}

export async function catchUpPromptContext(
  ctx: ReadCtx,
  session: Doc<"catchUpSessions">,
): Promise<CatchUpPromptContext> {
  const journey = await ctx.db.get(session.journeyId);
  if (!journey) throw new ConvexError("Journey not found");
  const earlier =
    session.ordinal === 2
      ? (await catchUpsForDate(ctx, journey._id, session.localDate)).find(
          (item) => item.ordinal === 1 && item.status === "completed",
        )
      : null;
  const sourceTurns = earlier
    ? await (earlier.completedThroughSequence !== undefined
        ? ctx.db.query("chatMessages").withIndex("by_sessionId_and_sequence", q =>
            q.eq("sessionId", earlier.generalConversationId).lte("sequence", earlier.completedThroughSequence!))
        : ctx.db.query("chatMessages").withIndex("by_sessionId_and_createdAt", q =>
            q.eq("sessionId", earlier.generalConversationId).lte("createdAt", earlier.completedAt ?? 0)))
        .order("desc")
        .take(40)
    : [];
  return {
    period: catchUpPeriod(localMinuteAt(Date.now(), journey.timeZone)),
    completedDays: journey.completedDays,
    targetDays: journey.targetDays,
    turnCount: session.turnCount,
    phase: session.phase ?? "sharing",
    meaningfulTurns: session.meaningfulTurns,
    independentTurns: session.independentTurns,
    returnVisit: session.ordinal === 2,
    earlierLearnerTurns: sourceTurns
      .filter((turn) => turn.role === "user")
      .slice(0, 6)
      .reverse()
      .map((turn) => turn.content.slice(0, 800)),
  };
}

export async function recordCatchUpTurn(
  ctx: MutationCtx,
  input: {
    sessionId: Id<"catchUpSessions">;
    generalConversationId: Id<"chatSessions">;
    clientTurnId: string;
    learnerMessageSequence: number;
    progress?: CatchUpProgress;
  },
) {
  const session = await activeCatchUpForConversation(
    ctx,
    input.generalConversationId,
  );
  if (
    !session ||
    session._id !== input.sessionId ||
    session.lastClientTurnId === input.clientTurnId
  )
    return;
  const now = Date.now();
  const journey = await ctx.db.get(session.journeyId);
  if (!journey) return;
  const progress = input.progress;
  const meaningfulTurns =
    session.meaningfulTurns + (progress?.meaningful ? 1 : 0);
  const independentTurns =
    session.independentTurns +
    (progress?.meaningful && progress.independent ? 1 : 0);
  const turnCount = session.turnCount + 1;
  const completed = Boolean(
    session.phase === "recap" &&
    progress?.complete && progress.meaningful && progress.independent &&
    meaningfulTurns >= CATCH_UP_POLICY.minimumMeaningfulTurns &&
    independentTurns >= 1,
  );
  const requestsRecap = session.phase !== "recap" && progress?.requestRecap &&
    meaningfulTurns >= CATCH_UP_POLICY.minimumMeaningfulTurns && independentTurns >= 1;
  const phase = requestsRecap ? "recap" : session.phase ?? "sharing";
  await ctx.db.patch(session._id, {
    phase,
    turnCount,
    meaningfulTurns,
    independentTurns,
    lastClientTurnId: input.clientTurnId,
    status: completed
      ? "completed"
      : turnCount >= catchUpTurnLimit(phase)
        ? "ended"
        : "active",
    updatedAt: now,
  });
  if (requestsRecap) {
    const profile = await ctx.db.get(session.learningProfileId);
    if (!profile) throw new ConvexError("Learning profile not found");
    await emitSuccess(ctx, "catch_up_recap_requested", String(profile.userId), {
      "learning_profile.id": String(profile._id),
      "catch_up.session_id": String(session._id),
      "catch_up.turn_count": turnCount,
    });
  }
  if (!completed) {
    if (journey.remindersWithoutReturn > 0)
      await ctx.db.patch(journey._id, {
        remindersWithoutReturn: 0,
        updatedAt: now,
      });
    return;
  }
  const firstToday = journey.lastCompletedOn !== session.localDate;
  const completedDays = journey.completedDays + (firstToday ? 1 : 0);
  const milestone = firstToday
    ? CATCH_UP_MILESTONES.find((item) => item.days === completedDays)
    : undefined;
  const credits =
    (firstToday ? CATCH_UP_POLICY.baseCredits : CATCH_UP_POLICY.returnCredits) +
    (milestone ? CATCH_UP_POLICY.milestoneCredits : 0);
  const finishedJourney = completedDays >= journey.targetDays;
  await ctx.db.patch(journey._id, {
    completedDays,
    lastCompletedOn: session.localDate,
    remindersWithoutReturn: 0,
    status: finishedJourney ? "completed" : "active",
    ...(finishedJourney
      ? { completedAt: journey.completedAt ?? now, remindersEnabled: false }
      : {}),
    updatedAt: now,
  });
  await ctx.db.patch(session._id, {
    completedAt: now,
    completedThroughSequence: input.learnerMessageSequence,
    observation: progress!.observation.slice(0, 500),
    milestoneDays: milestone?.days,
    credits,
  });
  const profile = await ctx.db.get(session.learningProfileId);
  if (!profile) throw new ConvexError("Learning profile not found");
  await recordActivityEvidence(ctx, {
    userId: profile.userId,
    learningProfileId: profile._id,
    activityId: firstToday ? session.learningActivityId : undefined,
    sourceKind: "catch_up_session",
    sourceId: String(session._id),
    family: "production",
    launchKind: "catch_up",
    credits,
    occurredAt: now,
    allowPlanReconciliation: false,
    timeZone: journey.timeZone,
  });
  const activity = await ctx.db.get(session.learningActivityId);
  if (activity)
    await ctx.db.patch(activity._id, {
      detail: `${completedDays} of ${journey.targetDays} catch-up days${!firstToday ? " · Returned today" : ""}`,
      updatedAt: now,
    });
  await emitSuccess(ctx, "catch_up_completed", String(profile.userId), {
    "learning_profile.id": String(profile._id),
    "catch_up.session_id": String(session._id),
    "catch_up.completed_days": completedDays,
    "catch_up.return_visit": !firstToday,
    "catch_up.credits": credits,
    "catch_up.milestone": milestone?.days ?? 0,
    "catch_up.meaningful_turns": meaningfulTurns,
    "catch_up.independent_turns": independentTurns,
  });
}
