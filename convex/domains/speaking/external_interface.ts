import { v } from "convex/values";
import { mutation, query } from "../../_generated/server";
import { exportExternalSpeakingSession, importExternalSpeakingSession, pendingExternalSpeakingSession } from "./external_sessions";

const exportArgs = {
  learningProfileId: v.id("learningProfiles"),
  learningActivityId: v.optional(v.id("masteryMissions")),
};

export const pending = query({
  args: exportArgs,
  returns: v.union(v.null(), v.id("speakingSessions")),
  handler: async (ctx, args) => (await pendingExternalSpeakingSession(ctx, args))?._id ?? null,
});

export const exportPrompt = mutation({
  args: exportArgs,
  returns: v.object({ speakingSessionId: v.id("speakingSessions"), prompt: v.string() }),
  handler: exportExternalSpeakingSession,
});

export const importConversation = mutation({
  args: { speakingSessionId: v.id("speakingSessions"), result: v.string() },
  returns: v.union(
    v.object({ error: v.string() }),
    v.object({ speakingSessionId: v.id("speakingSessions"), evidenceStatus: v.union(v.literal("pending"), v.literal("awarded"), v.literal("not_earned")) }),
  ),
  handler: importExternalSpeakingSession,
});
