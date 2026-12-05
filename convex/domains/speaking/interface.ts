import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import {
  speakingHelpIntentValidator,
  speakingVoiceValidator,
} from "../../schemaValidators";
import {
  admitSpeakingSession,
  acknowledgeInstruction,
  authorizeHelp,
  claimForCreation,
  completeObservation,
  consumeAnswer,
  failBeforeProvider,
  finalizeAfterObservationDeadline,
  markObserverReady,
  markOpeningSent,
  markProviderStarted,
  markReconciling,
  markWindDownSent,
  ownedSpeakingSession,
  persistProviderSession,
  prepareWatchdog,
  recordBackendUsage,
  recordProviderTerminal,
  recordTerminalWithoutUsage,
  recordTranscriptBatch,
  recordUsageSnapshot,
  rejectInstruction,
  requestClose,
  resolveQuarantinedSession,
  speakingAvailability,
  speakingSessionView,
} from "./sessions";
import {
  createConvexWideEvent,
  scheduleWideEvent,
} from "../../platform/observability/wide_events";

const ADMISSION_DENIAL_CODES = new Set([
  "SPEAKING_DISABLED",
  "SPEAKING_INVALID_REQUEST",
  "SPEAKING_PROFILE_NOT_FOUND",
  "SPEAKING_LANGUAGE_NOT_PILOTED",
  "SPEAKING_REQUEST_ID_REUSED",
  "SPEAKING_SESSION_ALREADY_OPEN",
  "SPEAKING_PILOT_AT_CAPACITY",
  "SPEAKING_ACTIVITY_NOT_AVAILABLE",
  "SPEAKING_ACTIVITY_BLOCKED",
  "SPEAKING_START_ATTEMPTS_EXHAUSTED",
  "SPEAKING_CYCLE_BUDGET_EXHAUSTED",
  "SPEAKING_DAILY_BUDGET_EXHAUSTED",
  "SPEAKING_NOT_ENOUGH_TIME",
]);

function admissionDenialCode(error: unknown) {
  if (!(error instanceof ConvexError)) return null;
  const data: unknown = error.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const code = (data as { code?: unknown }).code;
  return typeof code === "string" && ADMISSION_DENIAL_CODES.has(code)
    ? code
    : null;
}

const legacySpeakingRefreshArgs = { refreshMinute: v.optional(v.number()) };

const transcriptFragmentValidator = v.object({
  speaker: v.union(v.literal("learner"), v.literal("l2")),
  eventId: v.string(),
  delta: v.string(),
  startMs: v.number(),
  endMs: v.number(),
  receiverSequence: v.number(),
});

export const availability = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    ...legacySpeakingRefreshArgs,
  },
  handler: async (ctx, args) => await speakingAvailability(ctx, args.learningProfileId),
});

export const admit = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    learningActivityId: v.optional(v.id("masteryMissions")),
    requestId: v.string(),
    voice: speakingVoiceValidator,
    requestedSeconds: v.union(v.literal(180), v.literal(6000)),
    useCycleAllowance: v.optional(v.boolean()),
    sdp: v.string(),
  },
  handler: async (ctx, args) => {
    try {
      return await admitSpeakingSession(ctx, args);
    } catch (error) {
      const code = admissionDenialCode(error);
      if (!code) throw error;
      const event = createConvexWideEvent("speaking_session_admission_denied")
        .set("speaking.profile_id", String(args.learningProfileId))
        .set("speaking.requested_seconds", args.requestedSeconds)
        .set("speaking.mode", args.learningActivityId ? "planned_practice" : "open_conversation")
        .failure(code, code.toLowerCase().replaceAll("_", "-"));
      await scheduleWideEvent(ctx, event);
      return { denied: true as const, code };
    }
  },
});

export const get = query({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => speakingSessionView(
    await ownedSpeakingSession(ctx, args.speakingSessionId),
  ),
});

export const transcript = query({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => {
    await ownedSpeakingSession(ctx, args.speakingSessionId);
    return await ctx.db
      .query("speakingTranscriptBatches")
      .withIndex("by_speakingSessionId_and_sequence", (q) =>
        q.eq("speakingSessionId", args.speakingSessionId),
      )
      .order("asc")
      .take(128);
  },
});

export const acknowledgeAnswer = mutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => {
    await consumeAnswer(ctx, args.speakingSessionId);
    return null;
  },
});

export const end = mutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await requestClose(ctx, args.speakingSessionId),
});

export const _claimForCreation = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await claimForCreation(ctx, args.speakingSessionId),
});

export const _persistProviderSession = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    providerSessionId: v.string(),
    providerExpiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => await persistProviderSession(ctx, args),
});

export const _markObserverReady = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), providerAnswerSdp: v.string() },
  handler: async (ctx, args) => await markObserverReady(
    ctx,
    args.speakingSessionId,
    args.providerAnswerSdp,
  ),
});

export const _markProviderStarted = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await markProviderStarted(ctx, args.speakingSessionId),
});

export const _markOpeningSent = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await markOpeningSent(ctx, args.speakingSessionId),
});

export const _markWindDownSent = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await markWindDownSent(ctx, args.speakingSessionId),
});

export const _recordTranscriptBatch = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    batchId: v.string(),
    sequence: v.number(),
    fragments: v.array(transcriptFragmentValidator),
  },
  handler: async (ctx, args) => await recordTranscriptBatch(ctx, args),
});

export const _recordUsageSnapshot = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), seconds: v.number() },
  handler: async (ctx, args) => await recordUsageSnapshot(ctx, args.speakingSessionId, args.seconds),
});

export const _recordBackendUsage = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    responseId: v.string(),
    model: v.string(),
    serviceTier: v.optional(v.string()),
    inputTokens: v.number(),
    cachedInputTokens: v.number(),
    outputTokens: v.number(),
    reasoningTokens: v.number(),
    outcome: v.string(),
    estimatedCostUsd: v.number(),
    pricingVersion: v.string(),
  },
  handler: async (ctx, args) => await recordBackendUsage(ctx, args),
});

export const _acknowledgeInstruction = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    kind: v.union(v.literal("opening"), v.literal("wind_down"), v.literal("help")),
  },
  handler: async (ctx, args) => await acknowledgeInstruction(ctx, args.speakingSessionId, args.kind),
});

export const _rejectInstruction = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), code: v.string() },
  handler: async (ctx, args) => await rejectInstruction(ctx, args.speakingSessionId, args.code),
});

export const _recordProviderTerminal = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), finalSeconds: v.number(), reason: v.string() },
  handler: async (ctx, args) => await recordProviderTerminal(ctx, args),
});

export const _recordTerminalWithoutUsage = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), reason: v.string(), code: v.string() },
  handler: async (ctx, args) => await recordTerminalWithoutUsage(ctx, args),
});

export const _completeObservation = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    finalSeconds: v.number(),
    reason: v.string(),
    transcriptGapCode: v.optional(v.string()),
    observationGapCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => await completeObservation(ctx, args),
});

export const _finalizeAfterObservationDeadline = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await finalizeAfterObservationDeadline(ctx, args.speakingSessionId),
});

export const _failBeforeProvider = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), code: v.string() },
  handler: async (ctx, args) => await failBeforeProvider(ctx, args.speakingSessionId, args.code),
});

export const _markReconciling = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), code: v.string() },
  handler: async (ctx, args) => await markReconciling(ctx, args.speakingSessionId, args.code),
});

export const _resolveQuarantined = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    resolution: v.union(v.literal("confirmed_usage"), v.literal("confirmed_no_charge")),
    finalSeconds: v.optional(v.number()),
    reason: v.string(),
  },
  handler: async (ctx, args) => await resolveQuarantinedSession(ctx, args),
});

export const _authorizeHelp = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions"), intent: speakingHelpIntentValidator },
  handler: async (ctx, args) => await authorizeHelp(ctx, args.speakingSessionId, args.intent),
});

export const _forControl = internalQuery({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.speakingSessionId);
    if (
      !session?.providerSessionId
      || session.lifecycle === "closed"
      || session.lifecycle === "failed"
      || session.lifecycle === "quarantined"
      || session.providerTerminalAt
    ) return null;
    return {
      providerSessionId: session.providerSessionId,
      lifecycle: session.lifecycle,
    };
  },
});

export const _forObservationContinuation = internalQuery({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.speakingSessionId);
    if (
      !session?.providerSessionId
      || (session.lifecycle !== "active" && session.lifecycle !== "closing")
      || session.providerTerminalAt
      || Date.now() >= session.hardDeadlineAt
    ) return null;
    const latestBatch = (await ctx.db
      .query("speakingTranscriptBatches")
      .withIndex("by_speakingSessionId_and_sequence", (q) =>
        q.eq("speakingSessionId", args.speakingSessionId),
      )
      .order("desc")
      .take(1))[0];
    return {
      session,
      nextBatchSequence: (latestBatch?.sequence ?? -1) + 1,
    };
  },
});

export const _recordObservationGaps = internalMutation({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    transcriptGapCode: v.optional(v.string()),
    observationGapCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.speakingSessionId);
    if (!session || session.lifecycle === "closed" || session.lifecycle === "failed") return;
    await ctx.db.patch(session._id, {
      transcriptGapReason: session.transcriptGapReason ?? args.transcriptGapCode?.slice(0, 120),
      observationGapReason: session.observationGapReason ?? args.observationGapCode?.slice(0, 120),
      updatedAt: Date.now(),
    });
  },
});

export const _prepareWatchdog = internalMutation({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => await prepareWatchdog(ctx, args.speakingSessionId),
});

export const _activeSessionIds = internalQuery({
  args: {},
  handler: async (ctx) => (await ctx.db
    .query("speakingSessions")
    .withIndex("by_activeKey_and_updatedAt", (q) => q.eq("activeKey", "active"))
    .take(10))
    .map((session) => session._id),
});
