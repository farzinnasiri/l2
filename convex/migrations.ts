import { Migrations } from "@convex-dev/migrations";
import { ConvexError } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import schema from "./schema";
import { ensureCoachEntitlement } from "./domains/coach_access/policy";
import { timeZoneFromLegacyClocks } from "./domains/learning_profile/clock";

export const migrations = new Migrations(components.migrations, { schema });
export const run = migrations.runner();

export const backfillLearnerTimeZone = migrations.define({
  table: "learningProfiles",
  migrateOne: async (ctx, profile) => {
    const timeZone = await timeZoneFromLegacyClocks(ctx, profile);
    if (timeZone) return { budgetTimeZone: timeZone };
  },
});

export const clearClaimAppointments = migrations.define({
  table: "coachAccessClaims",
  migrateOne: (_ctx, claim) => claim.occurrenceId === undefined ? undefined : { occurrenceId: undefined },
});

export const clearPlanAppointments = migrations.define({
  table: "masteryPlans",
  migrateOne: (_ctx, plan) => plan.appointmentOccurrenceId === undefined && plan.scheduleRevision === undefined
    ? undefined : { appointmentOccurrenceId: undefined, scheduleRevision: undefined },
});

export const clearChatSessionAppointments = migrations.define({
  table: "chatSessions",
  migrateOne: (_ctx, session) => session.appointmentOccurrenceId === undefined ? undefined : { appointmentOccurrenceId: undefined },
});

export const clearCoachSessionAppointments = migrations.define({
  table: "coachSessions",
  migrateOne: (_ctx, session) => session.appointmentOccurrenceId === undefined ? undefined : { appointmentOccurrenceId: undefined },
});

export const clearSpeakingSessionAppointments = migrations.define({
  table: "speakingSessions",
  migrateOne: (_ctx, session) => session.appointmentOccurrenceId === undefined ? undefined : { appointmentOccurrenceId: undefined },
});

export const clearAppointmentFields = migrations.runner([
  internal.migrations.clearClaimAppointments,
  internal.migrations.clearPlanAppointments,
  internal.migrations.clearChatSessionAppointments,
  internal.migrations.clearCoachSessionAppointments,
  internal.migrations.clearSpeakingSessionAppointments,
]);

export const backfillUserCoachAccess = migrations.define({
  table: "users",
  migrateOne: async (ctx, user) => {
    if (user.role === undefined) await ctx.db.patch(user._id, { role: "learner" });
    await ensureCoachEntitlement(ctx, user._id);
  },
});

export const backfillActivityAvailability = migrations.define({
  table: "masteryMissions",
  migrateOne: (_ctx, mission) => {
    if (mission.availability !== undefined) return;
    return {
      availability: mission.launch.kind === "practice" || mission.launch.kind === "digest" || mission.launch.kind === "capture"
        ? "anytime" as const
        : "coach_window" as const,
    };
  },
});

export const backfillCoachSessionGeneralConversation = migrations.define({
  table: "coachSessions",
  migrateOne: (_ctx, coachSession) => {
    if (coachSession.generalConversationId !== undefined || coachSession.legacyChatSessionId === undefined) return;
    return { generalConversationId: coachSession.legacyChatSessionId };
  },
});

export const removeLegacyCoachSessionConversationField = migrations.define({
  table: "coachSessions",
  migrateOne: (_ctx, coachSession) => {
    if (coachSession.legacyChatSessionId === undefined) return;
    return { legacyChatSessionId: undefined };
  },
});

export const mergeLegacyReadingLabCoachSessions = migrations.define({
  table: "readingLabPieces",
  migrateOne: async (ctx, reading) => {
    if (!reading.coachSessionId) return;
    const legacySession = await ctx.db.get(reading.coachSessionId);
    if (legacySession?.mode !== "reading_lab") return;
    const conversation = await ctx.db.get(reading.sessionId);
    if (!conversation?.coachSessionId) return;
    const canonicalSession = await ctx.db.get(conversation.coachSessionId);
    if (!canonicalSession || canonicalSession.mode !== "general") return;
    const latestReading = await ctx.db
      .query("readingLabPieces")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", reading.sessionId))
      .order("desc")
      .first();
    await ctx.db.patch(canonicalSession._id, {
      readingLabSessionId: latestReading?._id,
      historyVisible: latestReading?.status === "ready" ? true : canonicalSession.historyVisible,
      updatedAt: Math.max(canonicalSession.updatedAt, latestReading?.updatedAt ?? 0),
    });
    await ctx.db.delete(legacySession._id);
    return { coachSessionId: canonicalSession._id };
  },
});

type ConsolidatedFocus = {
  canonicalIssue: string;
  title: string;
  detail: string;
};

const initiativeAndFollowThrough: ConsolidatedFocus = {
  canonicalIssue: "initiative-and-follow-through",
  title: "Take initiative and follow through",
  detail: "Give complete replies, act on corrections, and carry the practical task to its next clear step without repeated prompting.",
};

const clarificationAndRepair: ConsolidatedFocus = {
  canonicalIssue: "clarification-and-repair",
  title: "Clarify uncertainty and repair misunderstandings",
  detail: "Ask a concise clarification question, confirm corrected information, and adjust the response before continuing.",
};

const orthographyAndLanguageControl: ConsolidatedFocus = {
  canonicalIssue: "orthography-and-language-control",
  title: "Keep common accents and target-language forms automatic",
  detail: "Use common accents consistently and avoid slipping into similar forms from another language.",
};

const learningFocusConsolidation: Record<string, ConsolidatedFocus | null> = {
  "front-desk-number-first-script": initiativeAndFollowThrough,
  "front-desk-booking-confirmation-script": initiativeAndFollowThrough,
  "backup-dinner-solution-script": initiativeAndFollowThrough,
  "time-and-meeting-point-confirmation": initiativeAndFollowThrough,
  "direct-uncertainty-repair": clarificationAndRepair,
  "booking-status-distinction": clarificationAndRepair,
  "standard-immigration-phrasing": null,
  "italian-accents-and-language-control": null,
  "explicitly-complete-multi-part-replies": null,
  "use-correct-availability-phrases": null,
  "handle-upsell-quickly": null,
  "tell-the-time-basic": null,
  "use-accents-common-words": orthographyAndLanguageControl,
};

const historicalReviewConsolidation: Record<string, ConsolidatedFocus> = {
  "Lead with the case number and urgency": initiativeAndFollowThrough,
  "Automate the booking confirmation script": initiativeAndFollowThrough,
  "Execute a backup dinner plan": initiativeAndFollowThrough,
  "Automate time and meeting-point confirmations": initiativeAndFollowThrough,
  "Handle an uncertain surname directly": clarificationAndRepair,
  "Distinguish booking statuses precisely": clarificationAndRepair,
  "Use accents in common questions and replies": orthographyAndLanguageControl,
};

export const consolidateLearningFocuses = internalMutation({
  args: {},
  handler: async (ctx) => {
    const oldFocuses = await ctx.db.query("learningActions").take(200);
    const consolidatedIssues = new Set(Object.values(learningFocusConsolidation)
      .filter((focus): focus is ConsolidatedFocus => focus !== null)
      .map((focus) => focus.canonicalIssue));
    const unknownIssues = oldFocuses
      .filter((focus) =>
        !(focus.canonicalIssue in learningFocusConsolidation)
        && !consolidatedIssues.has(focus.canonicalIssue),
      )
      .map((focus) => focus.canonicalIssue);
    if (unknownIssues.length > 0) {
      throw new ConvexError(`Refusing to discard unknown learning focuses: ${unknownIssues.join(", ")}`);
    }

    const sessions = await ctx.db.query("roleplaySessions").take(500);
    type EvidenceSource = { session: Doc<"roleplaySessions">; evidence: string };
    const groups = new Map<string, { target: ConsolidatedFocus; sources: EvidenceSource[] }>();
    for (const session of sessions) {
      for (const action of session.review?.nextActions ?? []) {
        const target = historicalReviewConsolidation[action.title];
        if (!target) continue;
        const groupKey = `${session.learningProfileId}:${target.canonicalIssue}`;
        const group = groups.get(groupKey) ?? { target, sources: [] };
        group.sources.push({ session, evidence: action.detail ?? action.title });
        groups.set(groupKey, group);
      }
    }

    const previousEvidence = await ctx.db.query("learningFocusEvidence").take(500);
    for (const evidence of previousEvidence) await ctx.db.delete(evidence._id);
    for (const focus of oldFocuses) await ctx.db.delete(focus._id);

    let insertedFocuses = 0;
    let insertedEvidence = 0;
    for (const group of groups.values()) {
      const sourcesBySession = new Map(group.sources.map((source) => [source.session._id, source]));
      const sources = [...sourcesBySession.values()];
      if (sources.length < 2) continue;
      const first = sources[0];
      const learningProfile = await ctx.db.get(first.session.learningProfileId);
      if (!learningProfile) throw new ConvexError("Learning profile not found during learning focus consolidation");
      const observedTimes = sources.map((source) => source.session.completedAt ?? source.session.updatedAt);
      const learningFocusId = await ctx.db.insert("learningActions", {
        learningProfileId: first.session.learningProfileId,
        language: learningProfile.language,
        canonicalIssue: group.target.canonicalIssue,
        title: group.target.title,
        detail: group.target.detail,
        occurrenceCount: sources.length,
        lastSeenAt: Math.max(...observedTimes),
        createdAt: Math.min(...observedTimes),
        updatedAt: Date.now(),
      });
      insertedFocuses += 1;
      for (const source of sources) {
        const observedAt = source.session.completedAt ?? source.session.updatedAt;
        await ctx.db.insert("learningFocusEvidence", {
          learningProfileId: source.session.learningProfileId,
          learningFocusId,
          roleplaySessionId: source.session._id,
          evidence: source.evidence,
          observedAt,
          createdAt: Date.now(),
        });
        insertedEvidence += 1;
      }
    }

    return {
      status: "consolidated",
      removedFocuses: oldFocuses.length,
      insertedFocuses,
      insertedEvidence,
    };
  },
});
