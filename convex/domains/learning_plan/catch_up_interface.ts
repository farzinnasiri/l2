import { catchUpUnlocked } from "./journey_availability";
import { ConvexError, v } from "convex/values";
import { internalQuery, mutation, query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { requireUserId } from "../identity/interface";
import {
  createGeneralCoachSession,
  requireOwnedCoachSession,
  requireOwnedGeneralConversation,
} from "../coaching/sessions";
import {
  addLocalDays,
  assertTimeZone,
  localDateAt,
  localMinuteAt,
  instantForLocal,
} from "../../platform/time/local_calendar";
import {
  CATCH_UP_POLICY,
  catchUpPeriod,
  catchUpTurnLimit,
} from "../../../src/domains/learning-plan/catch-up";
import { FEATURES } from "../../../src/constants/features";
import {
  activeCatchUpForConversation,
  catchUpJourney,
  catchUpPromptContext,
  catchUpsForDate,
  ensureCatchUpActivity,
  journeyAvailable,
} from "./catch_up";
import { ensureLearningPlan } from "./interface";
import { catchUpOpening } from "./catch_up_opening";
import { emitSuccess } from "../../platform/observability/wide_events";

const profileArgs = { learningProfileId: v.id("learningProfiles") };

export const get = query({
  // Refresh key invalidates time-dependent subscriptions; server time remains authoritative.
  args: { ...profileArgs, refreshKey: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    if (!FEATURES.CATCH_UP_JOURNEY_ENABLED) return null;
    const journey = await catchUpJourney(ctx, args.learningProfileId);
    if (!journey)
      return {
        userId,
        journey: null,
        unlocked: await catchUpUnlocked(ctx, args.learningProfileId),
        sessions: [],
        canStart: false,
        nextReturnAt: null,
        nextRefreshAt: null,
      };
    const now = Date.now();
    const sessions = await catchUpsForDate(
      ctx,
      journey._id,
      localDateAt(now, journey.timeZone),
    );
    const first = sessions.find((session) => session.ordinal === 1);
    const current = sessions.find(
      (session) => session.status === "active" || session.status === "paused",
    );
    const today = localDateAt(now, journey.timeZone);
    const returnCandidate =
      first?.completedAt && first.period !== "evening"
        ? Math.max(
            first.completedAt + CATCH_UP_POLICY.returnGapHours * 3_600_000,
            instantForLocal(
              today,
              first.period === "morning" ? 12 * 60 : 18 * 60,
              journey.timeZone,
            ),
          )
        : null;
    const nextReturnAt =
      returnCandidate &&
      localDateAt(returnCandidate, journey.timeZone) === today
        ? returnCandidate
        : null;
    const returnAllowed = Boolean(
      nextReturnAt &&
      now >= nextReturnAt &&
      first?.period !== catchUpPeriod(localMinuteAt(now, journey.timeZone)),
    );
    return {
      userId,
      unlocked: true,
      journey: {
        ...journey,
        expired:
          journey.status !== "paused" &&
          localDateAt(now, journey.timeZone) > journey.endsOn,
      },
      sessions,
      canStart:
        journeyAvailable(journey, now) &&
        (Boolean(current && current.turnCount < catchUpTurnLimit(current.phase)) ||
          sessions.length === 0 ||
          (sessions.length === 1 && returnAllowed)),
      nextReturnAt,
      nextRefreshAt: journeyAvailable(journey, now)
        ? Math.min(
            instantForLocal(addLocalDays(today, 1), 0, journey.timeZone),
            sessions.length === 1 && nextReturnAt && nextReturnAt > now
              ? nextReturnAt
              : Infinity,
          )
        : null,
    };
  },
});

export const enroll = mutation({
  args: {
    ...profileArgs,
    targetDays: v.union(v.literal(30), v.literal(60), v.literal(90)),
    timeZone: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    if (!FEATURES.CATCH_UP_JOURNEY_ENABLED)
      throw new ConvexError("Catch-up Journeys are not available");
    const existing = await catchUpJourney(ctx, learningProfile._id);
    if (existing) return existing._id;
    if (!(await catchUpUnlocked(ctx, learningProfile._id)))
      throw new ConvexError("Complete a Learning Activity to unlock this Journey.");
    const timeZone = assertTimeZone(args.timeZone);
    const now = Date.now();
    const startedOn = localDateAt(now, timeZone);
    const journeyId = await ctx.db.insert("catchUpJourneys", {
      learningProfileId: learningProfile._id,
      status: "active",
      targetDays: args.targetDays,
      completedDays: 0,
      startedOn,
      endsOn: addLocalDays(startedOn, args.targetDays * 3 - 1),
      timeZone,
      remindersEnabled: false,
      reminderMinute: 20 * 60,
      reminderWeekdays: [1, 2, 3, 4, 5, 6, 7],
      remindersWithoutReturn: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ensureLearningPlan(ctx, {
      userId,
      learningProfile,
      localDate: startedOn,
      timeZone,
    });
    await emitSuccess(ctx, "catch_up_journey_enrolled", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "catch_up.target_days": args.targetDays,
    });
    return journeyId;
  },
});

export const update = mutation({
  args: {
    ...profileArgs,
    status: v.optional(
      v.union(v.literal("active"), v.literal("paused"), v.literal("ended")),
    ),
    remindersEnabled: v.optional(v.boolean()),
    reminderMinute: v.optional(v.number()),
    reminderWeekdays: v.optional(v.array(v.number())),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const journey = await catchUpJourney(ctx, args.learningProfileId);
    if (!journey) throw new ConvexError("Journey not found");
    if (
      args.reminderMinute !== undefined &&
      (!Number.isInteger(args.reminderMinute) ||
        args.reminderMinute < 6 * 60 ||
        args.reminderMinute > 23 * 60)
    )
      throw new ConvexError("Choose a reminder time between 06:00 and 23:00");
    if (
      args.reminderWeekdays &&
      (!args.reminderWeekdays.length ||
        args.reminderWeekdays.length > 7 ||
        args.reminderWeekdays.some(
          (day) => !Number.isInteger(day) || day < 1 || day > 7,
        ))
    )
      throw new ConvexError("Choose at least one reminder day");
    if (
      args.status &&
      args.status !== journey.status &&
      (journey.status === "completed" || journey.status === "ended")
    )
      throw new ConvexError("This Journey has ended");
    const now = Date.now();
    const today = localDateAt(now, journey.timeZone);
    // Pausing preserves the number of calendar days still available.
    let endsOn = journey.endsOn;
    if (
      args.status === "active" &&
      journey.status === "paused" &&
      journey.pausedOn
    ) {
      const elapsed = Math.max(
        0,
        Math.round(
          (Date.parse(today) - Date.parse(journey.pausedOn)) / 86_400_000,
        ),
      );
      endsOn = addLocalDays(endsOn, elapsed);
    }
    if (
      (args.status === "active" ||
        (args.status === "paused" && journey.status !== "paused")) &&
      today > endsOn
    )
      throw new ConvexError(
        "The Journey window has ended. Your progress is saved.",
      );
    await ctx.db.patch(journey._id, {
      ...(args.status
        ? {
            status: args.status,
            pausedOn: args.status === "paused" ? journey.pausedOn ?? today : undefined,
            endsOn,
          }
        : {}),
      ...(args.remindersEnabled !== undefined
        ? { remindersEnabled: args.remindersEnabled, remindersWithoutReturn: 0 }
        : {}),
      ...(args.reminderMinute !== undefined
        ? { reminderMinute: args.reminderMinute }
        : {}),
      ...(args.reminderWeekdays
        ? { reminderWeekdays: [...new Set(args.reminderWeekdays)] }
        : {}),
      updatedAt: now,
    });
    const plan = await ctx.db
      .query("masteryPlans")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q
          .eq("learningProfileId", journey.learningProfileId)
          .eq("localDate", today),
      )
      .unique();
    if (plan) await ensureCatchUpActivity(ctx, plan);
    await emitSuccess(ctx, "catch_up_journey_updated", String(userId), {
      "learning_profile.id": String(journey.learningProfileId),
      "catch_up.status": args.status ?? journey.status,
      "catch_up.reminders": args.remindersEnabled ?? journey.remindersEnabled,
    });
    return null;
  },
});

export const start = mutation({
  args: profileArgs,
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const journey = await catchUpJourney(ctx, learningProfile._id);
    const now = Date.now();
    if (!journey || !journeyAvailable(journey, now))
      throw new ConvexError("Start or resume your Catch-up Journey first");
    const localDate = localDateAt(now, journey.timeZone);
    const sessions = await catchUpsForDate(ctx, journey._id, localDate);
    const existing = sessions.find(
      (session) => session.status === "active" || session.status === "paused",
    );
    if (existing && existing.turnCount < catchUpTurnLimit(existing.phase)) {
      await ctx.db.patch(existing._id, { status: "active", updatedAt: now });
      await ctx.db.patch(journey._id, {
        remindersWithoutReturn: 0,
        updatedAt: now,
      });
      return existing.coachSessionId;
    }
    if (
      sessions.length >= 2 ||
      sessions.some((session) => session.status !== "completed")
    )
      throw new ConvexError(
        "You've finished your catch-ups for today. Come back tomorrow.",
      );
    const period = catchUpPeriod(localMinuteAt(now, journey.timeZone));
    if (
      sessions.length &&
      (sessions[0].period === period ||
        now <
          (sessions[0].completedAt ?? now) +
            CATCH_UP_POLICY.returnGapHours * 3_600_000)
    )
      throw new ConvexError(
        "Come back later, when there's more of your day to talk about.",
      );
    const planId = await ensureLearningPlan(ctx, {
      userId,
      learningProfile,
      localDate,
      timeZone: journey.timeZone,
    });
    const plan = await ctx.db.get(planId);
    const learningActivityId = plan
      ? await ensureCatchUpActivity(ctx, plan)
      : null;
    if (!learningActivityId)
      throw new ConvexError("Could not prepare today's catch-up");
    const { coachSessionId, generalConversationId } =
      await createGeneralCoachSession(ctx, learningProfile._id);
    await ctx.db.insert("catchUpSessions", {
      learningProfileId: learningProfile._id,
      journeyId: journey._id,
      coachSessionId,
      generalConversationId,
      learningActivityId,
      localDate,
      period,
      ordinal: sessions.length + 1,
      status: "active",
      turnCount: 0,
      phase: "sharing",
      meaningfulTurns: 0,
      independentTurns: 0,
      startedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("chatMessages", {
      sessionId: generalConversationId,
      role: "assistant",
      content: catchUpOpening(
        learningProfile.language,
        period,
        learningProfile.proficiency ?? 1,
        sessions.length > 0,
      ),
      sequence: 0,
      expression: "happy",
      createdAt: now,
    });
    await ctx.db.patch(coachSessionId, { historyVisible: true });
    const activity = await ctx.db.get(learningActivityId);
    if (activity?.status === "pending")
      await ctx.db.patch(learningActivityId, {
        status: "in_progress",
        startedAt: now,
        updatedAt: now,
      });
    await ctx.db.patch(journey._id, {
      remindersWithoutReturn: 0,
      updatedAt: now,
    });
    await emitSuccess(ctx, "catch_up_started", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "catch_up.return_visit": sessions.length > 0,
      "catch_up.period": period,
    });
    return coachSessionId;
  },
});

export const forConversation = query({
  args: {
    coachSessionId: v.id("coachSessions"),
    refreshKey: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    // A saved browser selection can outlive its conversation, or belong to a
    // different account that previously used this browser.
    const coachSession = await ctx.db.get(args.coachSessionId);
    if (!coachSession) return null;
    const learningProfile = await ctx.db.get(coachSession.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) return null;
    await requireOwnedCoachSession(ctx, args.coachSessionId);
    const session = await ctx.db
      .query("catchUpSessions")
      .withIndex("by_coachSessionId", (q) =>
        q.eq("coachSessionId", args.coachSessionId),
      )
      .unique();
    if (!session) return null;
    const journey = await ctx.db.get(session.journeyId);
    const now = Date.now();
    const today = journey ? localDateAt(now, journey.timeZone) : null;
    const isToday = session.localDate === today;
    return {
      ...session,
      active: Boolean(
        await activeCatchUpForConversation(ctx, session.generalConversationId),
      ),
      isToday,
      nextRefreshAt: journey && today && isToday
        ? instantForLocal(addLocalDays(today, 1), 0, journey.timeZone)
        : null,
      completedDays: journey?.completedDays ?? 0,
      targetDays: journey?.targetDays ?? 30,
    };
  },
});

export const pauseConversation = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const { userId } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    const session = await ctx.db
      .query("catchUpSessions")
      .withIndex("by_coachSessionId", (q) =>
        q.eq("coachSessionId", args.coachSessionId),
      )
      .unique();
    if (session?.status === "active") {
      await ctx.db.patch(session._id, {
        status: "paused",
        updatedAt: Date.now(),
      });
      await emitSuccess(ctx, "catch_up_paused", String(userId), {
        "catch_up.session_id": String(session._id),
      });
    }
    return null;
  },
});

export const forPrompt = internalQuery({
  args: { generalConversationId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    await requireOwnedGeneralConversation(ctx, args.generalConversationId);
    const session = await activeCatchUpForConversation(
      ctx,
      args.generalConversationId,
    );
    return session
      ? {
          sessionId: session._id,
          context: await catchUpPromptContext(ctx, session),
        }
      : null;
  },
});
