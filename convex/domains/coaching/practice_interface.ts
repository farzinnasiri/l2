import { ConvexError, v } from "convex/values";
import { internalQuery, mutation } from "../../_generated/server";
import { guidedPracticeHelpContext } from "../guided_learning/practice";
import { roleplayPracticeHelpContext } from "../roleplay/practice";
import { practicePreferencesValidator } from "./practice_preferences";
import { requireOwnedCoachSession } from "./sessions";

/**
 * The parts of a practice session every mode shares, reached through its Coach Session:
 * "How L2 helps" settings and the context for private help. Describe a scene keeps its own
 * versions in scene_description, which old clients still call.
 */

async function practiceSession(ctx: Parameters<typeof requireOwnedCoachSession>[0], coachSessionId: Parameters<typeof requireOwnedCoachSession>[1]) {
  const { coachSession } = await requireOwnedCoachSession(ctx, coachSessionId);
  if (coachSession.mode === "guided_learning" && coachSession.guidedLearningSessionId) {
    const session = await ctx.db.get(coachSession.guidedLearningSessionId);
    if (session) return { mode: "guided_learning" as const, session };
  }
  if (coachSession.mode === "roleplay" && coachSession.roleplaySessionId) {
    const session = await ctx.db.get(coachSession.roleplaySessionId);
    if (session) return { mode: "roleplay" as const, session };
  }
  if (coachSession.mode === "scene_description" && coachSession.sceneDescriptionSessionId) {
    const session = await ctx.db.get(coachSession.sceneDescriptionSessionId);
    if (session) return { mode: "scene_description" as const, session };
  }
  throw new ConvexError("This practice is unavailable.");
}

export const updatePreferences = mutation({
  args: { coachSessionId: v.id("coachSessions"), preferences: practicePreferencesValidator },
  returns: v.null(),
  handler: async (ctx, { coachSessionId, preferences }) => {
    const practice = await practiceSession(ctx, coachSessionId);
    const open = practice.mode === "scene_description" ? practice.session.status === "ready"
      : practice.mode === "guided_learning" ? ["active", "paused"].includes(practice.session.status)
        : ["ready", "active"].includes(practice.session.status);
    if (!open) throw new ConvexError("This practice has ended.");
    await ctx.db.patch(practice.session._id, { practicePreferences: preferences, updatedAt: Date.now() });
    return null;
  },
});

/** The situation, the learner's goal and the end of the conversation, for help above the composer. */
export const getHelpContext = internalQuery({
  args: { coachSessionId: v.id("coachSessions"), messageId: v.optional(v.string()) },
  handler: async (ctx, { coachSessionId, messageId }) => {
    const practice = await practiceSession(ctx, coachSessionId);
    if (practice.mode === "guided_learning") {
      const context = await guidedPracticeHelpContext(ctx, practice.session, messageId);
      if (!context.found) throw new ConvexError("Message not found");
      return { surface: "guided_learning" as const, ...context };
    }
    if (practice.mode === "roleplay") {
      if (messageId) throw new ConvexError("Why? isn’t available in a roleplay.");
      return { surface: "roleplay" as const, ...await roleplayPracticeHelpContext(ctx, practice.session) };
    }
    throw new ConvexError("Describe a scene has its own help.");
  },
});
