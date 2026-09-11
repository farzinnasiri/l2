import { ConvexError, v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import { coachSurfaceRefValidator } from "../../schemaValidators";
import type { CoachSurfaceRef } from "../../../src/domains/l2-presence/model";
import { requireOwnedCoachSession } from "./sessions";
import { getCoachTurnByClientId } from "./turns";
import { resolveCoachSurfaceContext } from "./surface_context";

const HISTORY_LIMIT = 60;

const prepare = internalQuery({
  args: {
    coachSessionId: v.id("coachSessions"),
    clientTurnId: v.string(),
    surface: coachSurfaceRefValidator,
  },
  handler: async (ctx, args) => {
    const { coachSession, generalConversation, learningProfile } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation || coachSession.mode !== "general") {
      throw new ConvexError("General conversation not found");
    }
    if (coachSession.origin !== "surface") {
      throw new ConvexError("This conversation is not attached to a product surface");
    }
    const [persisted, history, surfaceContext] = await Promise.all([
      getCoachTurnByClientId(ctx, generalConversation, args.clientTurnId),
      ctx.db.query("chatMessages")
        .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", generalConversation._id))
        .order("desc")
        .take(HISTORY_LIMIT),
      resolveCoachSurfaceContext(ctx, learningProfile, args.surface as CoachSurfaceRef),
    ]);
    return {
      generalConversationId: generalConversation._id,
      learningProfile,
      persisted,
      history: history.reverse(),
      surfaceContext,
    };
  },
});

const homeContext = internalQuery({
  args: {
    coachSessionId: v.id("coachSessions"),
    localDate: v.string(),
    timeZone: v.string(),
  },
  handler: async (ctx, args) => {
    const { coachSession, learningProfile, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (coachSession.origin !== "chat" || coachSession.mode !== "general" || !generalConversation || generalConversation.conversationFocus) {
      throw new ConvexError("Planning context requires an ordinary General Conversation");
    }
    return resolveCoachSurfaceContext(ctx, learningProfile, {
      kind: "home", localDate: args.localDate, timeZone: args.timeZone, now: Date.now(),
    });
  },
});

export { prepare, homeContext };
