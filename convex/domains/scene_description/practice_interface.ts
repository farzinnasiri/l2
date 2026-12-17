import { ConvexError, v } from "convex/values";
import { mutation, query } from "../../_generated/server";
import { requireOwnedLearningProfile } from "../learning_profile/interface";
import { scenePracticePreferences } from "./preferences";
import { requireOwnedSceneDescriptionSession } from "./sessions";

export const updatePreferences = mutation({
  args: { id: v.id("sceneDescriptionSessions"), preferences: scenePracticePreferences },
  handler: async (ctx, { id, preferences }) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, id);
    if (session.status !== "ready") throw new ConvexError("This practice has ended.");
    await ctx.db.patch(id, { practicePreferences: preferences });
  },
});

export const returnToScene = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, { learningProfileId }) => {
    await requireOwnedLearningProfile(ctx, learningProfileId);
    const recent = await ctx.db.query("sceneDescriptionSessions")
      .withIndex("by_profile_opened_created", q => q.eq("learningProfileId", learningProfileId).eq("openedAt", undefined))
      .order("desc").take(8);
    for (const scene of recent) {
      if (scene.generation === undefined || scene.status === "completed" || scene.turnCount) continue;
      const coach = await ctx.db.get(scene.coachSessionId);
      if (coach?.sceneDescriptionSessionId !== scene._id || coach.mode !== "scene_description") continue;
      return {
        coachSessionId: scene.coachSessionId, status: scene.status,
        title: scene.plan?.title || scene.request.title || scene.request.topic || "Scene Description",
      };
    }
    return null;
  },
});
