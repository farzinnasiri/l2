import { Migrations } from "@convex-dev/migrations";
import { components } from "./_generated/api";
import schema from "./schema";
import { ensureCoachEntitlement } from "./domains/coach_access/policy";

export const migrations = new Migrations(components.migrations, { schema });
export const run = migrations.runner();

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
