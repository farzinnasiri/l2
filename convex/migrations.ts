import { Migrations } from "@convex-dev/migrations";
import { components } from "./_generated/api";
import schema from "./schema";

export const migrations = new Migrations(components.migrations, { schema });

export const backfillGeneralCoachSessions = migrations.define({
  table: "chatSessions",
  migrateOne: async (ctx, session) => {
    if (session.turnCount === 0) return;
    const existing = await ctx.db
      .query("coachSessions")
      .withIndex("by_legacyChatSessionId_and_mode", (q) =>
        q.eq("legacyChatSessionId", session._id).eq("mode", "general"),
      )
      .unique();
    if (existing) return;
    await ctx.db.insert("coachSessions", {
      userId: session.userId,
      mode: "general",
      historyVisible: true,
      legacyChatSessionId: session._id,
      turnCount: session.turnCount,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    });
  },
});

export const backfillReadingCoachSessions = migrations.define({
  table: "readingLabPieces",
  migrateOne: async (ctx, piece) => {
    if (piece.coachSessionId) return;
    const existing = await ctx.db
      .query("coachSessions")
      .withIndex("by_readingLabSessionId", (q) => q.eq("readingLabSessionId", piece._id))
      .unique();
    const coachSessionId = existing?._id ?? await ctx.db.insert("coachSessions", {
      userId: piece.userId,
      mode: "reading_lab",
      historyVisible: piece.status === "ready",
      legacyChatSessionId: piece.sessionId,
      readingLabSessionId: piece._id,
      turnCount: 0,
      createdAt: piece.createdAt,
      updatedAt: piece.updatedAt,
    });
    await ctx.db.patch(piece._id, { coachSessionId });
  },
});

export const backfillRoleplayCoachSessions = migrations.define({
  table: "roleplaySessions",
  migrateOne: async (ctx, roleplay) => {
    if (roleplay.coachSessionId) return;
    const existing = await ctx.db
      .query("coachSessions")
      .withIndex("by_roleplaySessionId", (q) => q.eq("roleplaySessionId", roleplay._id))
      .unique();
    const coachSessionId = existing?._id ?? await ctx.db.insert("coachSessions", {
      userId: roleplay.userId,
      mode: "roleplay",
      historyVisible: roleplay.status === "ready" || roleplay.status === "active" || roleplay.status === "completed",
      legacyChatSessionId: roleplay.chatSessionId,
      roleplaySessionId: roleplay._id,
      turnCount: roleplay.turnCount,
      createdAt: roleplay.createdAt,
      updatedAt: roleplay.updatedAt,
    });
    await ctx.db.patch(roleplay._id, {
      coachSessionId,
      reviewStatus: roleplay.review ? "ready" : roleplay.status === "completed" ? "pending" : undefined,
    });
  },
});

export const backfillRoleplayMessageSequence = migrations.define({
  table: "roleplayMessages",
  migrateOne: async (ctx, message) => {
    if (message.sequence !== undefined) return;
    const messages = await ctx.db
      .query("roleplayMessages")
      .withIndex("by_roleplaySessionId_and_createdAt", (q) => q.eq("roleplaySessionId", message.roleplaySessionId))
      .order("asc")
      .take(120);
    const sequence = messages.findIndex((candidate) => candidate._id === message._id);
    if (sequence >= 0) await ctx.db.patch(message._id, { sequence });
  },
});

export const linkGeneralCoachSessions = migrations.define({
  table: "chatSessions",
  migrateOne: async (ctx, session) => {
    if (session.coachSessionId || session.turnCount === 0) return;
    const coachSession = await ctx.db
      .query("coachSessions")
      .withIndex("by_legacyChatSessionId_and_mode", (q) =>
        q.eq("legacyChatSessionId", session._id).eq("mode", "general"),
      )
      .unique();
    if (coachSession) await ctx.db.patch(session._id, { coachSessionId: coachSession._id });
  },
});

export const backfillChatMessageSequence = migrations.define({
  table: "chatMessages",
  migrateOne: async (ctx, message) => {
    if (message.sequence !== undefined) return;
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", message.sessionId))
      .order("asc")
      .take(80);
    const sequence = messages.findIndex((candidate) => candidate._id === message._id);
    if (sequence >= 0) await ctx.db.patch(message._id, { sequence });
  },
});

export const backfillMasteryProfile = migrations.define({
  table: "users",
  migrateOne: async (ctx, user) => {
    await ctx.db.patch(user._id, {
      learningGoals: user.learningGoals ?? user.missions ?? [],
      trainingRhythm: user.trainingRhythm ?? "flow",
      exposureChannels: user.exposureChannels?.length ? user.exposureChannels : ["l2_only"],
    });
  },
});

export const run = migrations.runner();
