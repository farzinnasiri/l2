import { FEATURES } from "../../../src/constants/features";
import { proficiencyDefinition } from "../../../src/domains/learning-profile/proficiency";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { env } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { requireUserId } from "../identity/interface";
import { activeCoachAppointment, markCoachAppointmentArrival, nextCoachAppointment } from "../coach_access/appointments";
import {
  releaseSpeakingReservation,
  reserveSpeakingUsage,
  settleSpeakingUsage,
  speakingBudgetProjection,
} from "../coach_access/speaking_budget";
import { recordActivityEvidence } from "../learning_plan/activity_evidence";
import {
  IMPORTED_SPEAKING_ACTIVITY_CREDITS,
  speakingActivityCredits,
  speakingActivityParticipation,
} from "../learning_plan/speaking_participation";
import {
  markSpeakingLearningActivityStarted,
  resolveSpeakingLearningActivity,
} from "../learning_plan/speaking_activity";
import {
  completeSpeakingCoachSession,
  createSpeakingCoachSession,
  markSpeakingCoachSessionStarted,
} from "../coaching/sessions";
import { emitFailure, emitSuccess } from "../../platform/observability/wide_events";
import {
  SPEAKING_ACTIVITY_SECONDS,
  SPEAKING_CYCLE_SECONDS,
  SPEAKING_DAILY_SECONDS,
  delegatedSpendRequiresClose,
  SPEAKING_MINIMUM_START_SECONDS,
  SPEAKING_MODEL_VERSION,
  SPEAKING_OBSERVATION_DRAIN_MS,
  SPEAKING_OPEN_CONVERSATION_TARGET_SECONDS,
  SPEAKING_PILOT_CONCURRENCY,
  SPEAKING_POLICY_VERSION,
  SPEAKING_PROMPT_VERSION,
  SPEAKING_RECONCILIATION_ATTEMPTS,
  SPEAKING_RECONCILIATION_RETRY_MS,
  type SpeakingHelpIntent,
  type SpeakingSessionContext,
  type SpeakingTranscriptFragment,
  type SpeakingVoice,
} from "./model";

type ReadCtx = QueryCtx | MutationCtx;

const LANGUAGE_NAMES: Record<string, string> = {
  it: "Italian",
  de: "German",
  es: "Spanish",
  fr: "French",
};

const COACH_STYLE_GUIDANCE: Record<number, string> = {
  1: "Prefer everyday phrasing and explain register only when it matters.",
  2: "Help the learner make one vague detail more concrete without turning the conversation into an interview.",
  3: "When an explanation helps, explore one useful distinction and keep it understandable.",
  4: "Offer a small chance to try the language before giving a complete answer; respect requests for more support.",
  5: "Add brief cultural or situational orientation when relevant; do not invent facts or prior encounters.",
};

function enabled() {
  return env.SPEAKING_ENABLED === "true";
}

function fail(code: string, detail?: Record<string, string | number>): never {
  throw new ConvexError({ code, ...detail });
}

function requestFingerprint(input: {
  sdp: string;
  voice: SpeakingVoice;
  requestedSeconds: number;
  learningActivityId?: Id<"masteryMissions">;
}) {
  const value = `${input.voice}\u0000${input.requestedSeconds}\u0000${input.learningActivityId ?? ""}\u0000${input.sdp}`;
  let first = 2166136261;
  let second = 3339675911;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 2246822519);
  }
  return `${value.length}:${(first >>> 0).toString(16)}:${(second >>> 0).toString(16)}`;
}

async function ownedProfile(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const userId = await requireUserId(ctx);
  const [user, learningProfile] = await Promise.all([
    ctx.db.get(userId),
    ctx.db.get(learningProfileId),
  ]);
  if (
    !user
    || !learningProfile
    || learningProfile.userId !== user._id
    || learningProfile.setupStatus !== "completed"
  ) fail("SPEAKING_PROFILE_NOT_FOUND");
  return { user: user!, learningProfile: learningProfile! };
}

export async function sessionContext(
  learningProfile: Doc<"learningProfiles">,
  activity: Doc<"masteryMissions"> | null,
): Promise<SpeakingSessionContext> {
  const planned = activity?.launch.kind === "speaking" ? activity.launch : null;
  const beginner = (learningProfile.proficiency ?? 1) <= 1;
  const learningLanguage = LANGUAGE_NAMES[learningProfile.language] ?? learningProfile.language;
  return {
    learningLanguage,
    clarificationLanguage: learningProfile.language === "it"
      ? "English"
      : "a language the learner asks to use",
    startingLevelDescription: proficiencyDefinition(learningProfile.proficiency ?? 1).desc,
    beginnerSupport: beginner,
    coachStyleGuidance: beginner
      ? null
      : COACH_STYLE_GUIDANCE[learningProfile.persona ?? 0] ?? null,
    mode: planned ? "planned_practice" : "open_conversation",
    topic: planned?.topic?.slice(0, 120)
      ?? (beginner ? null : learningProfile.interests?.[0]?.slice(0, 120))
      ?? null,
    communicationAim: planned?.communicationAim.slice(0, 240) ?? null,
    usefulChunks: [],
    recentContext: null,
  };
}

export async function speakingAvailability(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  if (!enabled()) return { enabled: false, canStart: false, reason: "feature_disabled" as const };
  const { user, learningProfile } = await ownedProfile(ctx, learningProfileId);
  if (learningProfile.language !== "it") {
    return { enabled: true, canStart: false, reason: "unsupported_language" as const };
  }
  const schedule = await ctx.db
    .query("coachSchedules")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id))
    .unique();
  const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
  if (calendarGated && schedule?.status !== "active") {
    return { enabled: true, canStart: false, reason: "no_schedule" as const };
  }
  const now = Date.now();
  const timeZone = (calendarGated ? undefined : learningProfile.budgetTimeZone) ?? schedule?.timeZone ?? "UTC";
  const [appointment, nextAppointment, budget, active] = await Promise.all([
    calendarGated ? activeCoachAppointment(ctx, learningProfile._id, now) : null,
    calendarGated ? nextCoachAppointment(ctx, learningProfile._id, now) : null,
    speakingBudgetProjection(ctx, { user, timeZone, now }),
    ctx.db
      .query("speakingSessions")
      .withIndex("by_userId_and_activeKey", (q) =>
        q.eq("userId", user._id).eq("activeKey", "active"),
      )
      .unique(),
  ]);
  const base = {
    enabled: true,
    dailyRemainingSeconds: budget.dailyRemainingSeconds,
    cycleRemainingSeconds: budget.cycleRemainingSeconds,
    dailyResetsAt: budget.day.endAt,
    cycleRenewsAt: budget.cycle.endAt,
    nextAppointment: nextAppointment
      ? { id: nextAppointment._id, startAt: nextAppointment.startAt, endAt: nextAppointment.endAt }
      : null,
  };
  if (active) {
    return { ...base, canStart: false, reason: "active_session" as const, activeSessionId: active._id };
  }
  if (budget.cycleRemainingSeconds < SPEAKING_MINIMUM_START_SECONDS) {
    return { ...base, canStart: false, reason: "cycle_budget" as const };
  }
  if (calendarGated && !appointment) {
    return { ...base, canStart: false, reason: "appointment_later" as const };
  }
  if (!calendarGated && budget.startAttemptsRemaining <= 0) {
    return { ...base, canStart: false, reason: "daily_budget" as const, canUseCycleAllowance: false };
  }
  const canUseCycleAllowance = budget.dailyRemainingSeconds < SPEAKING_MINIMUM_START_SECONDS;
  const maximumSeconds = Math.floor(Math.min(
    budget.cycleRemainingSeconds,
    ((appointment?.endAt ?? Number.POSITIVE_INFINITY) - now) / 1_000,
    calendarGated || canUseCycleAllowance ? Number.POSITIVE_INFINITY : budget.dailyRemainingSeconds,
    (budget.day.endAt - now) / 1_000,
    (budget.cycle.endAt - now) / 1_000,
  ));
  if (maximumSeconds < SPEAKING_MINIMUM_START_SECONDS) {
    return { ...base, canStart: false, reason: "not_enough_time" as const, maximumSeconds };
  }
  if (budget.dailyRemainingSeconds < SPEAKING_MINIMUM_START_SECONDS) {
    return {
      ...base,
      canStart: false,
      canUseCycleAllowance: true,
      reason: "daily_budget" as const,
      appointmentId: appointment?._id,
      maximumSeconds,
    };
  }
  return {
    ...base,
    canStart: true,
    reason: "available" as const,
    appointmentId: appointment?._id,
    maximumSeconds,
  };
}

export async function admitSpeakingSession(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    learningActivityId?: Id<"masteryMissions">;
    requestId: string;
    voice: SpeakingVoice;
    requestedSeconds: 180 | 6000;
    useCycleAllowance?: boolean;
    sdp: string;
  },
) {
  if (!enabled()) fail("SPEAKING_DISABLED");
  if (
    input.requestId.length < 8
    || input.requestId.length > 100
    || input.sdp.length < 10
    || input.sdp.length > 65_536
    || !input.sdp.startsWith("v=0")
  ) fail("SPEAKING_INVALID_REQUEST");
  const { user, learningProfile } = await ownedProfile(ctx, input.learningProfileId);
  if (learningProfile.language !== "it") fail("SPEAKING_LANGUAGE_NOT_PILOTED");
  const fingerprint = requestFingerprint(input);
  const existing = await ctx.db
    .query("speakingSessions")
    .withIndex("by_userId_and_requestId", (q) =>
      q.eq("userId", user._id).eq("requestId", input.requestId),
    )
    .unique();
  if (existing) {
    if (existing.requestFingerprint !== fingerprint) fail("SPEAKING_REQUEST_ID_REUSED");
    return { speakingSessionId: existing._id, lifecycle: existing.lifecycle, reservedSeconds: existing.reservedSeconds };
  }
  const active = await ctx.db
    .query("speakingSessions")
    .withIndex("by_userId_and_activeKey", (q) =>
      q.eq("userId", user._id).eq("activeKey", "active"),
    )
    .unique();
  if (active) fail("SPEAKING_SESSION_ALREADY_OPEN", { speakingSessionId: String(active._id) });
  const activeProjectSessions = await ctx.db
    .query("speakingSessions")
    .withIndex("by_activeKey_and_updatedAt", (q) => q.eq("activeKey", "active"))
    .order("desc")
    .take(SPEAKING_PILOT_CONCURRENCY);
  if (activeProjectSessions.length >= SPEAKING_PILOT_CONCURRENCY) fail("SPEAKING_PILOT_AT_CAPACITY");
  const schedule = await ctx.db
    .query("coachSchedules")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id))
    .unique();
  const now = Date.now();
  const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
  const appointment = calendarGated && schedule?.status === "active"
    ? await activeCoachAppointment(ctx, learningProfile._id, now)
    : null;
  if (calendarGated && (!schedule || !appointment)) fail(schedule ? "SPEAKING_APPOINTMENT_REQUIRED" : "SPEAKING_SCHEDULE_REQUIRED");
  const timeZone = (calendarGated ? undefined : learningProfile.budgetTimeZone) ?? schedule?.timeZone ?? "UTC";
  const learningActivity = await resolveSpeakingLearningActivity(
    ctx,
    learningProfile._id,
    input.learningActivityId,
  );
  const context = await sessionContext(learningProfile, learningActivity);
  const recommendedSeconds = context.mode === "planned_practice"
    ? SPEAKING_ACTIVITY_SECONDS
    : SPEAKING_OPEN_CONVERSATION_TARGET_SECONDS;
  const reservation = await reserveSpeakingUsage(ctx, {
    user,
    timeZone,
    appointmentEndsAt: appointment?.endAt,
    requestedSeconds: input.requestedSeconds,
    allowDailyOverage: context.mode === "open_conversation" && (calendarGated || input.useCycleAllowance === true),
    requireDailyStartAllowance: !input.useCycleAllowance,
    now,
  });
  if (reservation.kind === "denied") fail(reservation.code);
  if (!calendarGated && !learningProfile.budgetTimeZone) {
    await ctx.db.patch(learningProfile._id, { budgetTimeZone: timeZone });
  }
  const conversationCutoffAt = now + Math.min(
    reservation.reservedSeconds,
    recommendedSeconds,
  ) * 1_000;
  const hardDeadlineAt = now + reservation.reservedSeconds * 1_000;
  const speakingSessionId = await ctx.db.insert("speakingSessions", {
    userId: user._id,
    learningProfileId: learningProfile._id,
    learningActivityId: input.learningActivityId,
    appointmentOccurrenceId: appointment?._id,
    requestId: input.requestId,
    requestFingerprint: fingerprint,
    activeKey: "active",
    lifecycle: "reserved",
    clientOfferSdp: input.sdp,
    requestedSeconds: input.requestedSeconds,
    reservedSeconds: reservation.reservedSeconds,
    dayWindowId: reservation.dayWindowId,
    cycleWindowId: reservation.cycleWindowId,
    startsAt: now,
    conversationCutoffAt,
    hardDeadlineAt,
    policyVersion: SPEAKING_POLICY_VERSION,
    promptVersion: SPEAKING_PROMPT_VERSION,
    modelVersion: SPEAKING_MODEL_VERSION,
    voice: input.voice,
    mode: context.mode,
    contextJson: JSON.stringify(context),
    lastObservedUsageSeconds: 0,
    delegatedSpendUsd: 0,
    delegatedResponseCount: 0,
    finalizationStatus: "pending",
    transcriptComplete: false,
    reviewStatus: "not_requested",
    evidenceStatus: "pending",
    createdAt: now,
    updatedAt: now,
  });
  const coachSessionId = await createSpeakingCoachSession(ctx, {
    learningProfileId: learningProfile._id,
    speakingSessionId,
    appointmentOccurrenceId: appointment?._id,
    now,
  });
  await ctx.db.patch(speakingSessionId, { coachSessionId });
  await markSpeakingLearningActivityStarted(ctx, learningActivity, now);
  await ctx.scheduler.runAfter(0, internal.domains.speaking.actions_interface.observeSession, { speakingSessionId });
  await ctx.scheduler.runAt(hardDeadlineAt, internal.domains.speaking.actions_interface.watchdog, { speakingSessionId });
  await emitSuccess(ctx, "speaking_session_admission", String(user._id), {
    "speaking.session_id": String(speakingSessionId),
    "speaking.profile_id": String(learningProfile._id),
    ...(appointment ? { "speaking.appointment_id": String(appointment._id) } : {}),
    "speaking.reserved_seconds": reservation.reservedSeconds,
    "speaking.voice": input.voice,
    "speaking.mode": context.mode,
    "speaking.policy_version": SPEAKING_POLICY_VERSION,
    "speaking.prompt_version": SPEAKING_PROMPT_VERSION,
    "speaking.model_version": SPEAKING_MODEL_VERSION,
    "speaking.request_id": input.requestId,
  });
  return { speakingSessionId, lifecycle: "reserved" as const, reservedSeconds: reservation.reservedSeconds };
}

export async function ownedSpeakingSession(
  ctx: ReadCtx,
  speakingSessionId: Id<"speakingSessions">,
) {
  const userId = await requireUserId(ctx);
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.userId !== userId) fail("SPEAKING_SESSION_NOT_FOUND");
  return session!;
}

export function speakingSessionView(session: Doc<"speakingSessions">) {
  const answerAvailable = session.providerAnswerSdp
    && session.answerExpiresAt
    && session.answerExpiresAt > Date.now();
  return {
    id: session._id,
    source: session.source,
    externalConclusion: session.externalConclusion,
    lifecycle: session.lifecycle,
    voice: session.voice,
    mode: session.mode,
    startsAt: session.startsAt,
    reservedSeconds: session.reservedSeconds,
    conversationCutoffAt: session.conversationCutoffAt,
    hardDeadlineAt: session.hardDeadlineAt,
    providerAnswerSdp: answerAvailable ? session.providerAnswerSdp : undefined,
    answerExpiresAt: session.answerExpiresAt,
    providerStartedAt: session.providerStartedAt,
    lastObservedUsageSeconds: session.lastObservedUsageSeconds,
    finalUsageSeconds: session.finalUsageSeconds,
    finalizationStatus: session.finalizationStatus,
    finalReason: session.finalReason,
    transcriptComplete: session.transcriptComplete,
    evidenceStatus: session.evidenceStatus,
    failureCode: session.failureCode,
    closedAt: session.closedAt,
  };
}

export async function claimForCreation(ctx: MutationCtx, speakingSessionId: Id<"speakingSessions">) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.source === "external" || session.lifecycle !== "reserved") return null;
  const now = Date.now();
  const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
  const appointment = calendarGated ? await activeCoachAppointment(ctx, session.learningProfileId, now) : null;
  if (now >= session.hardDeadlineAt || (calendarGated && (!appointment || appointment._id !== session.appointmentOccurrenceId))) {
    await failBeforeProvider(ctx, speakingSessionId, "SPEAKING_RESERVATION_EXPIRED");
    return null;
  }
  await ctx.db.patch(session._id, { lifecycle: "creating", creationStartedAt: now, updatedAt: now });
  return { ...session, lifecycle: "creating" as const };
}

export async function persistProviderSession(
  ctx: MutationCtx,
  input: {
    speakingSessionId: Id<"speakingSessions">;
    providerSessionId: string;
    providerExpiresAt?: number;
  },
) {
  const session = await ctx.db.get(input.speakingSessionId);
  if (!session || (session.lifecycle !== "creating" && session.lifecycle !== "closing")) return null;
  const now = Date.now();
  await ctx.db.patch(session._id, {
    providerSessionId: input.providerSessionId,
    providerExpiresAt: input.providerExpiresAt,
    clientOfferSdp: undefined,
    updatedAt: now,
  });
  return await ctx.db.get(session._id);
}

export async function markObserverReady(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  providerAnswerSdp: string,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || !session.providerSessionId || session.lifecycle !== "creating") return null;
  const now = Date.now();
  await ctx.db.patch(session._id, {
    observerReadyAt: now,
    providerAnswerSdp,
    answerExpiresAt: now + 60_000,
    updatedAt: now,
  });
  return await ctx.db.get(session._id);
}

export async function markProviderStarted(ctx: MutationCtx, speakingSessionId: Id<"speakingSessions">) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.source === "external" || (session.lifecycle !== "creating" && session.lifecycle !== "active")) return null;
  const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
  const now = Date.now();
  if (calendarGated ? !session.appointmentOccurrenceId : now >= session.hardDeadlineAt) return null;
  await ctx.db.patch(session._id, { lifecycle: "active", providerStartedAt: session.providerStartedAt ?? now, updatedAt: now });
  if (calendarGated && session.appointmentOccurrenceId) {
    await markCoachAppointmentArrival(ctx, session.appointmentOccurrenceId, session.learningProfileId, now);
  }
  await markSpeakingCoachSessionStarted(ctx, session.coachSessionId, now);
  return await ctx.db.get(session._id);
}

export async function markOpeningSent(ctx: MutationCtx, speakingSessionId: Id<"speakingSessions">) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.lifecycle !== "active" || session.openingSentAt) return false;
  await ctx.db.patch(session._id, { openingSentAt: Date.now(), updatedAt: Date.now() });
  return true;
}

export async function markWindDownSent(ctx: MutationCtx, speakingSessionId: Id<"speakingSessions">) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.lifecycle !== "active" || session.windDownSentAt) return false;
  await ctx.db.patch(session._id, { windDownSentAt: Date.now(), updatedAt: Date.now() });
  return true;
}

export async function acknowledgeInstruction(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  kind: "opening" | "wind_down" | "help",
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session) return;
  const now = Date.now();
  await ctx.db.patch(session._id, {
    ...(kind === "opening" ? { openingAcknowledgedAt: now } : {}),
    ...(kind === "wind_down" ? { windDownAcknowledgedAt: now } : {}),
    ...(kind === "help" ? { lastHelpAcknowledgedAt: now } : {}),
    updatedAt: now,
  });
}

export async function rejectInstruction(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  code: string,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session) return;
  await ctx.db.patch(session._id, {
    instructionFailureCode: code.slice(0, 120),
    updatedAt: Date.now(),
  });
}

export async function recordTranscriptBatch(
  ctx: MutationCtx,
  input: {
    speakingSessionId: Id<"speakingSessions">;
    batchId: string;
    sequence: number;
    fragments: SpeakingTranscriptFragment[];
  },
) {
  if (!input.fragments.length) return null;
  const existing = await ctx.db
    .query("speakingTranscriptBatches")
    .withIndex("by_speakingSessionId_and_batchId", (q) =>
      q.eq("speakingSessionId", input.speakingSessionId).eq("batchId", input.batchId),
    )
    .unique();
  if (existing) return existing._id;
  return await ctx.db.insert("speakingTranscriptBatches", {
    ...input,
    createdAt: Date.now(),
  });
}

export async function recordUsageSnapshot(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  seconds: number,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.lifecycle === "closed") return;
  await ctx.db.patch(session._id, {
    lastObservedUsageSeconds: Math.max(session.lastObservedUsageSeconds, Math.max(0, seconds)),
    updatedAt: Date.now(),
  });
}

export async function recordBackendUsage(
  ctx: MutationCtx,
  input: Omit<Doc<"speakingBackendUsage">, "_id" | "_creationTime" | "createdAt">,
) {
  const session = await ctx.db.get(input.speakingSessionId);
  if (!session) return { inserted: false, shouldClose: false };
  const existing = await ctx.db
    .query("speakingBackendUsage")
    .withIndex("by_speakingSessionId_and_responseId", (q) =>
      q.eq("speakingSessionId", input.speakingSessionId).eq("responseId", input.responseId),
    )
    .unique();
  if (existing) {
    return {
      inserted: false,
      shouldClose: Boolean(session.delegatedSpendGuardTriggeredAt),
    };
  }
  const now = Date.now();
  const estimatedCostUsd = Math.max(0, input.estimatedCostUsd);
  const delegatedSpendUsd = (session.delegatedSpendUsd ?? 0) + estimatedCostUsd;
  const shouldClose = delegatedSpendRequiresClose(delegatedSpendUsd);
  await ctx.db.insert("speakingBackendUsage", {
    ...input,
    estimatedCostUsd,
    createdAt: now,
  });
  await ctx.db.patch(session._id, {
    delegatedSpendUsd,
    delegatedResponseCount: (session.delegatedResponseCount ?? 0) + 1,
    delegatedSpendGuardTriggeredAt: shouldClose
      ? session.delegatedSpendGuardTriggeredAt ?? now
      : undefined,
    updatedAt: now,
  });
  await emitSuccess(ctx, "speaking_delegated_response_observed", String(session.userId), {
    "speaking.session_id": String(session._id),
    "ai.observation_kind": "provider_nested_response",
    "ai.response_id": input.responseId,
    "ai.model": input.model,
    "ai.outcome": input.outcome,
    "ai.input_tokens": input.inputTokens,
    "ai.cached_input_tokens": input.cachedInputTokens,
    "ai.output_tokens": input.outputTokens,
    "ai.reasoning_tokens": input.reasoningTokens,
    "ai.estimated_cost_usd": estimatedCostUsd,
    "ai.session_delegated_spend_usd": delegatedSpendUsd,
    "ai.spend_guard_triggered": shouldClose,
  });
  return { inserted: true, shouldClose };
}

export async function speakingEvidence(
  ctx: MutationCtx,
  session: Doc<"speakingSessions">,
) {
  const batches = await ctx.db
    .query("speakingTranscriptBatches")
    .withIndex("by_speakingSessionId_and_sequence", (q) => q.eq("speakingSessionId", session._id))
    .order("asc")
    .take(128);
  const fragments = batches.flatMap((batch) => batch.fragments);
  const participation = speakingActivityParticipation({
    mode: session.mode,
    hasLinkedActivity: Boolean(session.learningActivityId),
    transcriptComplete: session.transcriptComplete,
    fragments,
    source: session.source,
  });
  if (!participation.qualifies) {
    return { evidenceStatus: "not_earned" as const, participation };
  }
  const evidence = await recordActivityEvidence(ctx, {
    userId: session.userId,
    learningProfileId: session.learningProfileId,
    activityId: session.learningActivityId,
    sourceKind: "speaking_session",
    sourceId: String(session._id),
    family: "production",
    launchKind: "speaking",
    credits: session.source === "external" ? IMPORTED_SPEAKING_ACTIVITY_CREDITS : speakingActivityCredits(participation.observedInteractionMs),
    occurredAt: session.source === "external" ? session.closedAt! : session.providerStartedAt ?? session.startsAt,
    allowPlanReconciliation: Boolean(session.learningActivityId),
  });
  return {
    evidenceStatus: evidence ? "awarded" as const : "not_earned" as const,
    participation,
  };
}

async function finalizeProviderTerminal(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  emitObservationRecovery = false,
) {
  let session = await ctx.db.get(speakingSessionId);
  if (!session || session.providerTerminalUsageSeconds === undefined) return session;
  const now = Date.now();
  const accountingAlreadyFinal = session.finalizationStatus === "confirmed";
  const finalSeconds = Math.max(0, Math.ceil(session.providerTerminalUsageSeconds));
  if (!accountingAlreadyFinal) {
    await settleSpeakingUsage(ctx, session, finalSeconds, now);
    await ctx.db.patch(session._id, {
      activeKey: undefined,
      lifecycle: "closed",
      finalUsageSeconds: finalSeconds,
      lastObservedUsageSeconds: Math.max(session.lastObservedUsageSeconds, finalSeconds),
      finalizationStatus: "confirmed",
      finalReason: (session.providerTerminalReason ?? "closed").slice(0, 120),
      providerAnswerSdp: undefined,
      answerExpiresAt: undefined,
      nextReconciliationAt: undefined,
      closedAt: now,
      updatedAt: now,
    });
    session = (await ctx.db.get(session._id))!;
  }

  const assessed = await speakingEvidence(ctx, session);
  const evidenceStatus = session.evidenceStatus === "awarded"
    ? "awarded"
    : assessed.evidenceStatus;
  if (session.evidenceStatus !== evidenceStatus) {
    await ctx.db.patch(session._id, { evidenceStatus, updatedAt: now });
  }
  const backendUsage = await ctx.db
    .query("speakingBackendUsage")
    .withIndex("by_speakingSessionId", (q) => q.eq("speakingSessionId", session._id))
    .take(128);
  await completeSpeakingCoachSession(ctx, {
    coachSessionId: session.coachSessionId,
    historyVisible: Boolean(session.providerStartedAt),
    now,
  });
  if (!accountingAlreadyFinal) {
    await emitSuccess(ctx, "speaking_session_final", String(session.userId), {
      "speaking.session_id": String(session._id),
      "speaking.provider_session_id": session.providerSessionId ?? "missing",
      "speaking.reserved_seconds": session.reservedSeconds,
      "speaking.final_seconds": finalSeconds,
      "speaking.final_reason": session.providerTerminalReason ?? "closed",
      "speaking.transcript_complete": session.transcriptComplete,
      "speaking.learner_groups": assessed.participation.meaningfulGroups,
      "speaking.learner_words": assessed.participation.meaningfulWords,
      "speaking.learner_speech_ms": assessed.participation.learnerSpeechMs,
      "speaking.observed_interaction_ms": assessed.participation.observedInteractionMs,
      "speaking.evidence_status": evidenceStatus,
      "speaking.voice": session.voice,
      "speaking.mode": session.mode,
      "speaking.policy_version": session.policyVersion,
      "speaking.prompt_version": session.promptVersion,
      "speaking.model_version": session.modelVersion,
      "speaking.startup_latency_ms": session.providerStartedAt && session.creationStartedAt
        ? Math.max(0, session.providerStartedAt - session.creationStartedAt)
        : -1,
      "speaking.live_estimated_cost_usd": finalSeconds / 60 * 0.05,
      "speaking.pricing_version": "2026-09-13",
      "speaking.delegated_response_count": backendUsage.length,
      "speaking.delegated_estimated_cost_usd": backendUsage.reduce(
        (total, usage) => total + usage.estimatedCostUsd,
        0,
      ),
    });
  }
  if (emitObservationRecovery) {
    await emitSuccess(
      ctx,
      "speaking_session_observation_recovered",
      String(session.userId),
      {
        "speaking.session_id": String(session._id),
        "speaking.transcript_complete": session.transcriptComplete,
        "speaking.observation_gap": session.observationGapReason ?? "none",
        "speaking.learner_groups": assessed.participation.meaningfulGroups,
        "speaking.learner_words": assessed.participation.meaningfulWords,
        "speaking.learner_speech_ms": assessed.participation.learnerSpeechMs,
        "speaking.observed_interaction_ms": assessed.participation.observedInteractionMs,
        "speaking.evidence_status": evidenceStatus,
      },
    );
  }
  return await ctx.db.get(session._id);
}

export async function recordProviderTerminal(
  ctx: MutationCtx,
  input: {
    speakingSessionId: Id<"speakingSessions">;
    finalSeconds: number;
    reason: string;
  },
) {
  const session = await ctx.db.get(input.speakingSessionId);
  if (!session || session.lifecycle === "failed") return session;
  if (session.finalizationStatus === "confirmed") return session;
  const now = Date.now();
  await ctx.db.patch(session._id, {
    activeKey: undefined,
    lifecycle: session.lifecycle === "closed" ? "closed" : "closing",
    providerTerminalAt: session.providerTerminalAt ?? now,
    providerTerminalUsageSeconds: Math.max(
      session.providerTerminalUsageSeconds ?? 0,
      Math.max(0, Math.ceil(input.finalSeconds)),
    ),
    providerTerminalReason: input.reason.slice(0, 120),
    updatedAt: now,
  });
  if (
    !session.observationCompletedAt
    && session.providerTerminalUsageSeconds === undefined
  ) {
    await ctx.scheduler.runAfter(
      SPEAKING_OBSERVATION_DRAIN_MS,
      internal.domains.speaking.actions_interface.finalizeAfterObservation,
      { speakingSessionId: session._id },
    );
  }
  return await ctx.db.get(session._id);
}

export async function completeObservation(
  ctx: MutationCtx,
  input: {
    speakingSessionId: Id<"speakingSessions">;
    finalSeconds: number;
    reason: string;
    transcriptGapCode?: string;
    observationGapCode?: string;
  },
) {
  const session = await ctx.db.get(input.speakingSessionId);
  if (!session || session.lifecycle === "failed") return session;
  const now = Date.now();
  const shouldEmitObservationRecovery = session.finalizationStatus === "confirmed"
    && !session.observationCompletedAt;
  await ctx.db.patch(session._id, {
    activeKey: undefined,
    observationCompletedAt: session.observationCompletedAt ?? now,
    transcriptComplete: !input.transcriptGapCode,
    transcriptGapReason: input.transcriptGapCode?.slice(0, 120),
    observationGapReason: input.observationGapCode?.slice(0, 120),
    providerTerminalAt: session.providerTerminalAt ?? now,
    providerTerminalUsageSeconds: Math.max(
      session.providerTerminalUsageSeconds ?? 0,
      Math.max(0, Math.ceil(input.finalSeconds)),
    ),
    providerTerminalReason: input.reason.slice(0, 120),
    updatedAt: now,
  });
  return await finalizeProviderTerminal(
    ctx,
    session._id,
    shouldEmitObservationRecovery,
  );
}

export async function finalizeAfterObservationDeadline(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.finalizationStatus === "confirmed") return session;
  if (session.providerTerminalUsageSeconds === undefined) return session;
  if (!session.observationCompletedAt) {
    await ctx.db.patch(session._id, {
      transcriptComplete: false,
      transcriptGapReason: "LIVE_OBSERVATION_DRAIN_TIMEOUT",
      observationGapReason: "LIVE_OBSERVATION_DRAIN_TIMEOUT",
      updatedAt: Date.now(),
    });
  }
  return await finalizeProviderTerminal(ctx, session._id);
}

export async function failBeforeProvider(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  code: string,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.providerSessionId || session.lifecycle === "failed") return;
  const now = Date.now();
  await releaseSpeakingReservation(ctx, session, now);
  await ctx.db.patch(session._id, {
    activeKey: undefined,
    lifecycle: "failed",
    finalizationStatus: "confirmed",
    failureCode: code.slice(0, 120),
    closedAt: now,
    updatedAt: now,
  });
  await completeSpeakingCoachSession(ctx, {
    coachSessionId: session.coachSessionId,
    historyVisible: false,
    now,
  });
  await emitFailure(ctx, "speaking_session_failure", String(session.userId), code, {
    "speaking.session_id": String(session._id),
    "speaking.lifecycle": "failed",
    "speaking.reserved_seconds": session.reservedSeconds,
    "speaking.policy_version": session.policyVersion,
  });
}

export async function markReconciling(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  code: string,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (
    !session
    || session.lifecycle === "closed"
    || session.lifecycle === "failed"
    || session.lifecycle === "quarantined"
  ) return;
  const now = Date.now();
  const attempts = (session.reconciliationAttempts ?? 0) + 1;
  if (now >= session.hardDeadlineAt && attempts >= SPEAKING_RECONCILIATION_ATTEMPTS) {
    await quarantineUnresolved(ctx, session._id, code, attempts);
    return;
  }
  const nextReconciliationAt = Math.max(
    session.hardDeadlineAt,
    now + SPEAKING_RECONCILIATION_RETRY_MS,
  );
  await ctx.db.patch(session._id, {
    lifecycle: "reconciling",
    finalizationStatus: "incomplete",
    transcriptComplete: false,
    transcriptGapReason: code.slice(0, 120),
    observationGapReason: code.slice(0, 120),
    failureCode: code.slice(0, 120),
    reconciliationAttempts: attempts,
    nextReconciliationAt,
    updatedAt: now,
  });
  if (!session.nextReconciliationAt || session.nextReconciliationAt <= now) {
    await ctx.scheduler.runAt(
      nextReconciliationAt,
      internal.domains.speaking.actions_interface.watchdog,
      { speakingSessionId: session._id },
    );
  }
  await emitFailure(ctx, "speaking_session_failure", String(session.userId), code, {
    "speaking.session_id": String(session._id),
    "speaking.provider_session_id": session.providerSessionId ?? "missing",
    "speaking.lifecycle": "reconciling",
    "speaking.reserved_seconds": session.reservedSeconds,
    "speaking.observed_seconds": session.lastObservedUsageSeconds,
    "speaking.policy_version": session.policyVersion,
  });
}

async function quarantineUnresolved(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  code: string,
  attempts: number,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (!session || session.lifecycle === "closed" || session.lifecycle === "failed") return session;
  const now = Date.now();
  await ctx.db.patch(session._id, {
    activeKey: undefined,
    lifecycle: "quarantined",
    finalizationStatus: "incomplete",
    transcriptComplete: false,
    transcriptGapReason: code.slice(0, 120),
    observationGapReason: code.slice(0, 120),
    evidenceStatus: "not_earned",
    failureCode: code.slice(0, 120),
    reconciliationAttempts: attempts,
    nextReconciliationAt: undefined,
    providerAnswerSdp: undefined,
    answerExpiresAt: undefined,
    quarantinedAt: now,
    closedAt: now,
    updatedAt: now,
  });
  await completeSpeakingCoachSession(ctx, {
    coachSessionId: session.coachSessionId,
    historyVisible: Boolean(session.providerStartedAt),
    now,
  });
  await emitFailure(ctx, "speaking_session_failure", String(session.userId), code, {
    "speaking.session_id": String(session._id),
    "speaking.provider_session_id": session.providerSessionId ?? "missing",
    "speaking.lifecycle": "quarantined",
    "speaking.reserved_seconds": session.reservedSeconds,
    "speaking.observed_seconds": session.lastObservedUsageSeconds,
    "speaking.reconciliation_attempts": attempts,
    "speaking.policy_version": session.policyVersion,
  });
  return await ctx.db.get(session._id);
}

export async function recordTerminalWithoutUsage(
  ctx: MutationCtx,
  input: {
    speakingSessionId: Id<"speakingSessions">;
    reason: string;
    code: string;
  },
) {
  const session = await ctx.db.get(input.speakingSessionId);
  if (!session || session.lifecycle === "closed" || session.lifecycle === "failed") return session;
  const now = Date.now();
  await ctx.db.patch(session._id, {
    providerTerminalAt: session.providerTerminalAt ?? now,
    providerTerminalReason: input.reason.slice(0, 120),
    updatedAt: now,
  });
  return await quarantineUnresolved(
    ctx,
    session._id,
    input.code,
    Math.max(session.reconciliationAttempts ?? 0, SPEAKING_RECONCILIATION_ATTEMPTS),
  );
}

export async function resolveQuarantinedSession(
  ctx: MutationCtx,
  input: {
    speakingSessionId: Id<"speakingSessions">;
    resolution: "confirmed_usage" | "confirmed_no_charge";
    finalSeconds?: number;
    reason: string;
  },
) {
  const session = await ctx.db.get(input.speakingSessionId);
  if (!session || session.lifecycle !== "quarantined") return session;
  const now = Date.now();
  if (input.resolution === "confirmed_usage") {
    if (input.finalSeconds === undefined || !Number.isFinite(input.finalSeconds) || input.finalSeconds < 0) {
      fail("SPEAKING_INVALID_OPERATIONAL_RESOLUTION");
    }
    await ctx.db.patch(session._id, {
      providerTerminalUsageSeconds: Math.ceil(input.finalSeconds),
      providerTerminalReason: input.reason.slice(0, 120),
      providerTerminalAt: session.providerTerminalAt ?? now,
      updatedAt: now,
    });
    return await finalizeProviderTerminal(ctx, session._id);
  }
  await releaseSpeakingReservation(ctx, session, now);
  await ctx.db.patch(session._id, {
    lifecycle: "failed",
    finalizationStatus: "confirmed",
    finalReason: input.reason.slice(0, 120),
    failureCode: "OPERATIONALLY_CONFIRMED_NO_CHARGE",
    updatedAt: now,
  });
  return await ctx.db.get(session._id);
}

export async function consumeAnswer(ctx: MutationCtx, speakingSessionId: Id<"speakingSessions">) {
  const session = await ownedSpeakingSession(ctx, speakingSessionId);
  await ctx.db.patch(session._id, { providerAnswerSdp: undefined, answerExpiresAt: undefined, updatedAt: Date.now() });
}

export async function requestClose(ctx: MutationCtx, speakingSessionId: Id<"speakingSessions">) {
  const session = await ownedSpeakingSession(ctx, speakingSessionId);
  if (session.source === "external") fail("SPEAKING_EXTERNAL_SESSION");
  if (
    session.lifecycle === "closed"
    || session.lifecycle === "failed"
    || session.lifecycle === "quarantined"
    || session.lifecycle === "closing"
    || session.lifecycle === "reconciling"
  ) return null;
  const now = Date.now();
  if (session.lifecycle === "reserved" && !session.creationStartedAt && !session.providerSessionId) {
    await failBeforeProvider(ctx, speakingSessionId, "SPEAKING_CANCELLED_BEFORE_PROVIDER");
    return null;
  }
  await ctx.db.patch(session._id, { lifecycle: "closing", closeRequestedAt: now, updatedAt: now });
  if (session.providerSessionId) {
    await ctx.scheduler.runAfter(0, internal.domains.speaking.actions_interface.closeSession, { speakingSessionId });
  }
  return null;
}

export async function prepareWatchdog(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
) {
  const session = await ctx.db.get(speakingSessionId);
  if (
    !session
    || session.lifecycle === "closed"
    || session.lifecycle === "failed"
    || session.lifecycle === "quarantined"
    || session.providerTerminalAt
  ) return false;
  if (session.providerSessionId) return true;
  if (Date.now() >= session.hardDeadlineAt) {
    await quarantineUnresolved(
      ctx,
      speakingSessionId,
      "LIVE_PROVIDER_ID_UNAVAILABLE_AT_DEADLINE",
      Math.max(session.reconciliationAttempts ?? 0, SPEAKING_RECONCILIATION_ATTEMPTS),
    );
    return false;
  }
  if (session.creationStartedAt) {
    await markReconciling(ctx, speakingSessionId, "LIVE_CREATE_RESULT_MISSING");
    return false;
  }
  await failBeforeProvider(ctx, speakingSessionId, "SPEAKING_RESERVATION_STALE");
  return false;
}

export async function authorizeHelp(
  ctx: MutationCtx,
  speakingSessionId: Id<"speakingSessions">,
  intent: SpeakingHelpIntent,
) {
  const session = await ownedSpeakingSession(ctx, speakingSessionId);
  const now = Date.now();
  if (session.lifecycle !== "active" || !session.providerSessionId) fail("SPEAKING_SESSION_NOT_ACTIVE");
  if ((session.lastHelpAt ?? 0) > now - 750 || (session.helpCount ?? 0) >= 12) fail("SPEAKING_HELP_RATE_LIMITED");
  await ctx.db.patch(session._id, { lastHelpAt: now, helpCount: (session.helpCount ?? 0) + 1, updatedAt: now });
  return { providerSessionId: session.providerSessionId, intent };
}

export const speakingLimits = {
  dailySeconds: SPEAKING_DAILY_SECONDS,
  cycleSeconds: SPEAKING_CYCLE_SECONDS,
  recommendedSeconds: SPEAKING_ACTIVITY_SECONDS,
};
