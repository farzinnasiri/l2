import { ConvexError, v } from "convex/values";
import { internalMutation, query } from "../../_generated/server";
import {
  sceneDescriptionPlanValidator,
  sceneDescriptionRequestValidator,
  sceneDescriptionStatusValidator,
  sceneDescriptionStyleValidator,
} from "../../schemaValidators";
import { requireOwnedCoachSession } from "../coaching/sessions";
import { markCoachResultPersisted } from "../coach_access/claims";
import { requireOwnedSceneDescriptionSession } from "./sessions";

const get = query({
  args: { sceneDescriptionSessionId: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.sceneDescriptionSessionId);
    const imageUrl = session.imageStorageId
      ? await ctx.storage.getUrl(session.imageStorageId)
      : null;
    return { ...session, imageUrl };
  },
});

const getForConversation = query({
  args: { generalConversationId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.query("sceneDescriptionSessions")
      .withIndex("by_chatSessionId_and_createdAt", (q) => q.eq("chatSessionId", args.generalConversationId))
      .order("desc")
      .first();
    if (!session) return null;
    await requireOwnedSceneDescriptionSession(ctx, session._id);
    const coachSession = await ctx.db.get(session.coachSessionId);
    if (coachSession?.mode !== "scene_description" || coachSession.sceneDescriptionSessionId !== session._id) {
      return null;
    }
    const imageUrl = session.imageStorageId
      ? await ctx.storage.getUrl(session.imageStorageId)
      : null;
    return { ...session, imageUrl };
  },
});

const createPending = internalMutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    clientRequestId: v.string(),
    learningActivityId: v.optional(v.id("masteryMissions")),
    request: sceneDescriptionRequestValidator,
    style: sceneDescriptionStyleValidator,
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    retryIncomplete: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { coachSession, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General Conversation not found");
    const existing = await ctx.db.query("sceneDescriptionSessions")
      .withIndex("by_chatSessionId_and_clientRequestId", (q) => q
        .eq("chatSessionId", generalConversation._id)
        .eq("clientRequestId", args.clientRequestId))
      .unique();
    const now = Date.now();
    if (existing) {
      if (args.retryIncomplete && existing.status !== "ready") {
        await ctx.db.patch(existing._id, {
          status: "queued",
          request: args.request,
          style: args.style,
          plan: undefined,
          imageStorageId: undefined,
          imageMediaType: undefined,
          imageModel: undefined,
          error: undefined,
          readyAt: undefined,
          updatedAt: now,
        });
        await ctx.db.patch(coachSession._id, {
          mode: "scene_description",
          sceneDescriptionSessionId: existing._id,
          appointmentOccurrenceId: args.appointmentOccurrenceId,
          accessLeaseExpiresAt: args.accessLeaseExpiresAt,
          updatedAt: now,
        });
        return { session: await ctx.db.get(existing._id), created: true };
      }
      return { session: existing, created: false };
    }

    const id = await ctx.db.insert("sceneDescriptionSessions", {
      learningProfileId: generalConversation.learningProfileId,
      chatSessionId: generalConversation._id,
      coachSessionId: coachSession._id,
      clientRequestId: args.clientRequestId,
      masteryMissionId: args.learningActivityId,
      status: "queued",
      request: args.request,
      style: args.style,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(coachSession._id, {
      mode: "scene_description",
      sceneDescriptionSessionId: id,
      appointmentOccurrenceId: args.appointmentOccurrenceId,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      updatedAt: now,
    });
    return { session: await ctx.db.get(id), created: true };
  },
});

const updateStatus = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    status: sceneDescriptionStatusValidator,
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status === "ready") throw new ConvexError("Generated Scene is already ready");
    await ctx.db.patch(session._id, { status: args.status, updatedAt: Date.now() });
    return null;
  },
});

const complete = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    plan: sceneDescriptionPlanValidator,
    imageStorageId: v.id("_storage"),
    imageMediaType: v.string(),
    imageModel: v.string(),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status === "ready") return session;
    if (session.status === "failed") throw new ConvexError("Generated Scene cannot be completed after failure");
    const now = Date.now();
    const latestMessage = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", session.chatSessionId))
      .order("desc")
      .first();
    await ctx.db.insert("chatMessages", {
      sessionId: session.chatSessionId,
      role: "assistant",
      content: args.plan.openingQuestion,
      expression: "thinking",
      sequence: (latestMessage?.sequence ?? -1) + 1,
      createdAt: now,
    });
    await ctx.db.patch(session._id, {
      status: "ready",
      plan: args.plan,
      imageStorageId: args.imageStorageId,
      imageMediaType: args.imageMediaType,
      imageModel: args.imageModel,
      error: undefined,
      readyAt: now,
      updatedAt: now,
    });
    await Promise.all([
      ctx.db.patch(session.coachSessionId, { historyVisible: true, updatedAt: now }),
      ctx.db.patch(session.chatSessionId, { updatedAt: now }),
    ]);
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["scene_description_start"],
      accessKey: `scene-description:${session.chatSessionId}:${session.clientRequestId}`,
    });
    return await ctx.db.get(session._id);
  },
});

const fail = internalMutation({
  args: { id: v.id("sceneDescriptionSessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status === "ready") return null;
    await ctx.db.patch(session._id, {
      status: "failed",
      error: args.error,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export {
  get,
  getForConversation,
  createPending,
  updateStatus,
  complete,
  fail,
};
