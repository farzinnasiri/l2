import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import { env, type MutationCtx, type QueryCtx } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { resolveSpeakingLearningActivity, markSpeakingLearningActivityStarted } from "../learning_plan/speaking_activity";
import { createSpeakingCoachSession, completeSpeakingCoachSession } from "../coaching/sessions";
import { emitFailure, emitSuccess } from "../../platform/observability/wide_events";
import { parseExternalSpeakingConversation } from "../../../src/domains/speaking/external-conversation";
import { ownedSpeakingSession, sessionContext, speakingEvidence } from "./sessions";
import { SPEAKING_POLICY_VERSION, type SpeakingSessionContext } from "./model";
import { externalVoiceInstructions, EXTERNAL_SPEAKING_PROMPT_VERSION } from "./prompts/external-voice.prompt";

type ExportInput = {
  learningProfileId: Id<"learningProfiles">;
  learningActivityId?: Id<"masteryMissions">;
};

function pendingKey(learningActivityId?: Id<"masteryMissions">) {
  return `external:${learningActivityId ?? "open"}`;
}

async function pendingSession(ctx: QueryCtx | MutationCtx, input: ExportInput) {
  return await ctx.db.query("speakingSessions")
    .withIndex("by_learningProfileId_and_activeKey", (q) => q
      .eq("learningProfileId", input.learningProfileId)
      .eq("activeKey", pendingKey(input.learningActivityId)))
    .unique();
}

export async function pendingExternalSpeakingSession(ctx: QueryCtx | MutationCtx, input: ExportInput) {
  await requireCompletedLearningProfile(ctx, input.learningProfileId);
  return await pendingSession(ctx, input);
}

export async function exportExternalSpeakingSession(ctx: MutationCtx, input: ExportInput) {
  if (env.SPEAKING_ENABLED !== "true") throw new ConvexError("Speaking isn’t available right now.");
  const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, input.learningProfileId);
  const activity = await resolveSpeakingLearningActivity(ctx, input.learningProfileId, input.learningActivityId);
  let session = await pendingSession(ctx, input);
  if (!session) {
    const context = await sessionContext(learningProfile, activity);
    const now = Date.now();
    const id = await ctx.db.insert("speakingSessions", {
      userId,
      learningProfileId: learningProfile._id,
      learningActivityId: input.learningActivityId,
      source: "external",
      activeKey: pendingKey(input.learningActivityId),
      requestId: "",
      requestFingerprint: "external",
      lifecycle: "reserved",
      requestedSeconds: 300,
      reservedSeconds: 0,
      startsAt: now,
      conversationCutoffAt: now + 300_000,
      hardDeadlineAt: now + 300_000,
      policyVersion: SPEAKING_POLICY_VERSION,
      promptVersion: EXTERNAL_SPEAKING_PROMPT_VERSION,
      modelVersion: "external-unverified",
      voice: learningProfile.voice === "gleam" ? "gleam" : "meridian",
      mode: context.mode,
      contextJson: JSON.stringify(context),
      lastObservedUsageSeconds: 0,
      finalizationStatus: "pending",
      transcriptComplete: false,
      reviewStatus: "not_requested",
      evidenceStatus: "pending",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(id, { requestId: String(id) });
    session = (await ctx.db.get(id))!;
    await emitSuccess(ctx, "speaking_external_export", String(userId), {
      "speaking.session_id": String(id),
      "speaking.profile_id": String(learningProfile._id),
      "speaking.mode": context.mode,
      "speaking.prompt_version": EXTERNAL_SPEAKING_PROMPT_VERSION,
    });
  }
  return {
    speakingSessionId: session._id,
    prompt: externalVoiceInstructions(JSON.parse(session.contextJson) as SpeakingSessionContext, String(session._id)),
  };
}

export async function importExternalSpeakingSession(
  ctx: MutationCtx,
  input: { speakingSessionId: Id<"speakingSessions">; result: string },
) {
  const session = await ownedSpeakingSession(ctx, input.speakingSessionId);
  if (session.source !== "external") throw new ConvexError("This conversation started in L2. It can’t accept an external result.");
  let conversation;
  try {
    conversation = parseExternalSpeakingConversation(input.result);
    const context = JSON.parse(session.contextJson) as SpeakingSessionContext;
    if (conversation.sessionId !== String(session._id) || conversation.learningLanguage !== context.learningLanguage) {
      throw new Error("This result belongs to a different conversation. Return to the Learning Profile where you copied its prompt.");
    }
  } catch (error) {
    await emitFailure(ctx, "speaking_external_import", String(session.userId), "EXTERNAL_RESULT_INVALID", {
      "speaking.session_id": String(session._id),
      "speaking.result_length": input.result.length,
    });
    // Return the rejection so its event commits without any conversation or evidence writes.
    return { error: error instanceof Error ? error.message : "Could not read this conversation." };
  }
  const fragments = conversation.turns.map((turn, index) => ({
    speaker: turn.speaker,
    eventId: `external-${index}`,
    delta: turn.text,
    // This source supplies words, not verified audio timing.
    startMs: 0,
    endMs: 0,
    receiverSequence: index,
  }));
  if (session.lifecycle === "closed") {
    const saved = await ctx.db.query("speakingTranscriptBatches")
      .withIndex("by_speakingSessionId_and_batchId", (q) => q
        .eq("speakingSessionId", session._id).eq("batchId", "external-import"))
      .unique();
    if (session.externalConclusion !== conversation.conclusion
      || session.transcriptComplete !== conversation.transcriptComplete
      || saved?.fragments.length !== fragments.length
      || saved.fragments.some((fragment, index) => fragment.speaker !== fragments[index]!.speaker || fragment.delta !== fragments[index]!.delta)) {
      await emitFailure(ctx, "speaking_external_import", String(session.userId), "EXTERNAL_RESULT_CONFLICT", {
        "speaking.session_id": String(session._id),
      });
      return { error: "This conversation was already saved with a different result." };
    }
    return { speakingSessionId: session._id, evidenceStatus: session.evidenceStatus };
  }
  if (session.lifecycle !== "reserved") throw new ConvexError("This conversation can’t accept a result.");
  // Keep the conversation if its original Activity has gone away, without completing a different Activity.
  const activity = await resolveSpeakingLearningActivity(ctx, session.learningProfileId, session.learningActivityId, true);
  const now = Date.now();
  await ctx.db.insert("speakingTranscriptBatches", {
    speakingSessionId: session._id,
    batchId: "external-import",
    sequence: 0,
    fragments,
    createdAt: now,
  });
  const coachSessionId = await createSpeakingCoachSession(ctx, {
    learningProfileId: session.learningProfileId,
    speakingSessionId: session._id,
    now,
  });
  await ctx.db.patch(session._id, {
    coachSessionId,
    learningActivityId: activity?._id,
    activeKey: undefined,
    lifecycle: "closed",
    finalizationStatus: "confirmed",
    finalReason: "external_import",
    transcriptComplete: conversation.transcriptComplete,
    externalConclusion: conversation.conclusion,
    closedAt: now,
    updatedAt: now,
  });
  await markSpeakingLearningActivityStarted(ctx, activity, now);
  const assessed = await speakingEvidence(ctx, (await ctx.db.get(session._id))!);
  await ctx.db.patch(session._id, { evidenceStatus: assessed.evidenceStatus });
  await completeSpeakingCoachSession(ctx, { coachSessionId, historyVisible: true, now });
  await emitSuccess(ctx, "speaking_external_import", String(session.userId), {
    "speaking.session_id": String(session._id),
    "speaking.profile_id": String(session.learningProfileId),
    "speaking.source": "external-unverified",
    "speaking.turn_count": fragments.length,
    "speaking.learner_groups": assessed.participation.meaningfulGroups,
    "speaking.learner_words": assessed.participation.meaningfulWords,
    "speaking.transcript_complete": conversation.transcriptComplete,
    "speaking.evidence_status": assessed.evidenceStatus,
  });
  return { speakingSessionId: session._id, evidenceStatus: assessed.evidenceStatus };
}
