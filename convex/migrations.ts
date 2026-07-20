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
