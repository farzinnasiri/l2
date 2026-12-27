import type { Doc, Id } from "../../_generated/dataModel";
import { examVerdictValidator, recordExamVerdict } from "../learning_plan/challenge_exam";
import { proficiencyBand } from "../../../shared/learning-profile/proficiency";
import { savedPhrasePackTerms, savePhrasePackTerms } from "../vocabulary/interface";
import { PHRASE_PACK_SAVE_SUGGESTIONS } from "./chat_suggestions";
import { ConvexError, v, type Infer, type ObjectType } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "../../_generated/server";
import { api, internal } from "../../_generated/api";
import { assignedAccessPlanKey } from "../access/plans";
import { chatMessageCardV2Validator, chatMessageUiValidator, coachQuickActionValidator, conversationFocusRequestValidator, l2ExpressionValidator, l2ReactionValidator, phrasePackValidator, phrasePackRequestValidator } from "../../schemaValidators";
import { maybeUserId } from "../identity/interface";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import {
  conversationFocusPreview,
  validateConversationFocus,
  withOpeningStatus,
} from "./focus";
import {
  coachSessionView,
  createGeneralCoachSession,
  l2GeneralConversation,
  loadCoachSessionView,
  requireOwnedGeneralConversation,
  requireOwnedCoachSession,
} from "./sessions";
import { emitSuccess } from "../../platform/observability/wide_events";
import { actorLearningProfile, l2ActorValidator } from "../learning_profile/actor";
import { appendCoachTurn, getCoachTurnByClientId } from "./turns";
import { planChangeKind, planChangeView } from "../learning_plan/plan_changes";
import { latestReadingForConversation } from "../reading/lab_session";
import {
  applyCardActionArgs,
  applyCardActionImpl,
  cardActionResultValidator,
  checkOfferedCard,
  type CardActionResult,
} from "./cards";
import { learnerBand } from "../learning_profile/learner";

const DEFAULT_TURN_MESSAGE_LIMIT = 60;

const get = query({
  args: {
    coachSessionId: v.id("coachSessions"),
    learningProfileId: v.id("learningProfiles"),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) return null;
    const coachSession = await ctx.db.get(args.coachSessionId);
    if (!coachSession || coachSession.learningProfileId !== learningProfile._id) return null;
    return await loadCoachSessionView(ctx, coachSession);
  },
});

const createGeneral = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const { coachSessionId } = await createGeneralCoachSession(ctx, learningProfile._id);
    const coachSession = await ctx.db.get(coachSessionId);
    if (!coachSession) throw new ConvexError("Coach session was not created");
    await emitSuccess(ctx, "chat_session_create", String(userId), {
      "chat.session_id": String(coachSession.generalConversationId),
    });
    const view = await loadCoachSessionView(ctx, coachSession);
    if (!view) throw new ConvexError("Coach session was not created");
    return view;
  },
});

const createSurfaceGeneral = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const { coachSessionId } = await createGeneralCoachSession(
      ctx,
      learningProfile._id,
      undefined,
      "surface",
    );
    const coachSession = await ctx.db.get(coachSessionId);
    if (!coachSession) throw new ConvexError("Coach session was not created");
    const view = await loadCoachSessionView(ctx, coachSession);
    if (!view) throw new ConvexError("Coach session was not created");
    return view;
  },
});

const continueSurfaceGeneral = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const { userId, coachSession, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (coachSession.mode !== "general" || !generalConversation) {
      throw new ConvexError("General conversation not found");
    }
    if ((coachSession.origin ?? "chat") === "surface") {
      const now = Date.now();
      await Promise.all([
        ctx.db.patch(coachSession._id, { origin: "chat", historyVisible: true, updatedAt: now }),
        ctx.db.patch(generalConversation._id, { updatedAt: now }),
      ]);
      await emitSuccess(ctx, "omnipresent_coach_continue", String(userId), {
        "chat.session_id": String(generalConversation._id),
        "coach.session_id": String(coachSession._id),
      });
    }
    const updated = await ctx.db.get(coachSession._id);
    if (!updated) throw new ConvexError("Coach session not found");
    const view = await loadCoachSessionView(ctx, updated);
    if (!view) throw new ConvexError("General conversation not found");
    return view;
  },
});

const createFocusedGeneral = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    focus: conversationFocusRequestValidator,
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const focus = await validateConversationFocus(ctx, learningProfile, args.focus, "pending");
    const { coachSessionId } = await createGeneralCoachSession(ctx, learningProfile._id, focus);
    const coachSession = await ctx.db.get(coachSessionId);
    if (!coachSession) throw new ConvexError("Coach session was not created");
    await emitSuccess(ctx, "chat_focus_attach", String(userId), {
      "chat.session_id": String(coachSession.generalConversationId),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
      "focus.language": focus.language,
      "focus.item_count": focus.kind === "terms" ? focus.termIds.length : 1,
      "focus.has_passage": focus.kind === "reading" && Boolean(focus.selectedText),
    });
    const view = await loadCoachSessionView(ctx, coachSession);
    if (!view) throw new ConvexError("Coach session was not created");
    return view;
  },
});

const getConversationFocus = query({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    return generalConversation ? await conversationFocusPreview(ctx, generalConversation) : null;
  },
});

const setConversationFocus = mutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    focus: conversationFocusRequestValidator,
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile, coachSession, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation || coachSession.mode !== "general") throw new ConvexError("General conversation not found");
    const focus = await validateConversationFocus(ctx, learningProfile, args.focus, "not_requested");
    const now = Date.now();
    await Promise.all([
      ctx.db.patch(generalConversation._id, { conversationFocus: focus, updatedAt: now }),
      ctx.db.patch(coachSession._id, { updatedAt: now }),
    ]);
    await emitSuccess(ctx, "chat_focus_attach", String(userId), {
      "chat.session_id": String(generalConversation._id),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
      "focus.language": focus.language,
      "focus.item_count": focus.kind === "terms" ? focus.termIds.length : 1,
      "focus.has_passage": focus.kind === "reading" && Boolean(focus.selectedText),
      "focus.replaced": generalConversation.conversationFocus?.status === "active",
    });
    return await conversationFocusPreview(ctx, { ...generalConversation, conversationFocus: focus });
  },
});

const removeConversationFocus = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const { userId, coachSession, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation?.conversationFocus) return null;
    const focus = {
      ...generalConversation.conversationFocus,
      status: "removed" as const,
      removedAt: Date.now(),
    };
    const now = Date.now();
    await Promise.all([
      ctx.db.patch(generalConversation._id, { conversationFocus: focus, updatedAt: now }),
      ctx.db.patch(coachSession._id, { updatedAt: now }),
    ]);
    await emitSuccess(ctx, "chat_focus_remove", String(userId), {
      "chat.session_id": String(generalConversation._id),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
    });
    return await conversationFocusPreview(ctx, { ...generalConversation, conversationFocus: focus });
  },
});

const dismissFocusedOpening = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    const focus = generalConversation?.conversationFocus;
    if (!generalConversation || !focus || focus.openingStatus === "complete") return null;
    await ctx.db.patch(generalConversation._id, {
      conversationFocus: withOpeningStatus(focus, "not_requested"),
    });
    return null;
  },
});

const listTurns = query({
  args: {
    coachSessionId: v.id("coachSessions"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) return [];
    const limit = Math.min(args.limit ?? DEFAULT_TURN_MESSAGE_LIMIT, DEFAULT_TURN_MESSAGE_LIMIT);
    const messages = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", generalConversation._id))
      .order("desc")
      .take(limit);
    return await Promise.all(messages.reverse().map(async (message) => ({
      ...message,
      images: message.imageIds?.length
        ? (await Promise.all(message.imageIds.map(async (imageId) => {
            const image = await ctx.db.get(imageId);
            if (!image || image.learningProfileId !== generalConversation.learningProfileId) return null;
            const url = await ctx.storage.getUrl(image.storageId);
            return url ? {
              id: image._id,
              fileName: image.fileName,
              mediaType: image.mediaType,
              sizeBytes: image.sizeBytes,
              width: image.width,
              height: image.height,
              url,
            } : null;
          }))).filter((image) => image !== null)
        : undefined,
      planChange: message.planChangeId ? await planChangeFor(ctx, message.planChangeId) : undefined,
    })));
  },
});

async function planChangeFor(ctx: QueryCtx, planChangeId: Id<"planChanges">) {
  const change = await ctx.db.get(planChangeId);
  return change ? await planChangeView(ctx, change) : undefined;
}

const sessionForRequest = query({
  args: { coachSessionId: v.id("coachSessions"), clientRequestId: v.string() },
  returns: v.union(v.id("coachSessions"), v.null()),
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) return null;
    const [guidedLearning, roleplay] = await Promise.all([
      ctx.db.query("guidedLearningSessions").withIndex("by_chatSessionId_and_clientRequestId", (q) => q
        .eq("chatSessionId", generalConversation._id).eq("clientRequestId", args.clientRequestId)).unique(),
      ctx.db.query("roleplaySessions").withIndex("by_chatSessionId_and_clientRequestId", (q) => q
        .eq("chatSessionId", generalConversation._id).eq("clientRequestId", args.clientRequestId)).unique(),
    ]);
    return (guidedLearning ?? roleplay)?.coachSessionId ?? null;
  },
});

const CARRY_ON_WINDOW_MS = 3 * 24 * 60 * 60_000;
const CARRY_ON_LOOKBACK = 24;
const PREPARING_LIMIT_MS = 10 * 60_000;

const carryOnItemValidator = v.object({
  coachSessionId: v.id("coachSessions"),
  kind: v.union(v.literal("reading_lab"), v.literal("guided_learning"), v.literal("roleplay"), v.literal("scene_description")),
  title: v.string(),
  state: v.union(v.literal("preparing"), v.literal("ready"), v.literal("underway"), v.literal("failed")),
});

function preparingOrFailed(updatedAt: number, now: number) {
  return now - updatedAt < PREPARING_LIMIT_MS ? "preparing" as const : "failed" as const;
}

async function unfinishedPractice(ctx: QueryCtx, session: Doc<"coachSessions">, now: number): Promise<Infer<typeof carryOnItemValidator> | null> {
  const coachSessionId = session._id;
  if (session.guidedLearningSessionId) {
    const lesson = await ctx.db.get(session.guidedLearningSessionId);
    if (!lesson || !["starting", "active", "paused", "failed"].includes(lesson.status)) return null;
    return { coachSessionId, kind: "guided_learning", title: lesson.request.target.label,
      state: lesson.status === "starting" ? preparingOrFailed(lesson.updatedAt, now) : lesson.status === "failed" ? "failed"
        : lesson.turnCount ? "underway" : "ready" };
  }
  if (session.roleplaySessionId) {
    const roleplay = await ctx.db.get(session.roleplaySessionId);
    if (!roleplay || roleplay.status === "completed") return null;
    return { coachSessionId, kind: "roleplay", title: roleplay.scenario?.title ?? roleplay.request.learningFocus?.label ?? "Your roleplay",
      state: roleplay.status === "draft" ? preparingOrFailed(roleplay.updatedAt, now) : roleplay.status === "failed" ? "failed"
        : roleplay.turnCount ? "underway" : "ready" };
  }
  if (session.sceneDescriptionSessionId) {
    const scene = await ctx.db.get(session.sceneDescriptionSessionId);
    if (!scene || scene.status === "completed") return null;
    return { coachSessionId, kind: "scene_description", title: scene.plan?.title ?? scene.request.title ?? scene.request.topic ?? "Your scene",
      state: scene.status === "failed" ? "failed" : scene.status !== "ready" ? preparingOrFailed(scene.updatedAt, now)
        : scene.turnCount ? "underway" : "ready" };
  }
  if (!session.generalConversationId) return null;
  const reading = await latestReadingForConversation(ctx, session.generalConversationId);
  if (!reading || reading.consumedAt) return null;
  return { coachSessionId, kind: "reading_lab", title: reading.title ?? reading.topic ?? reading.request.topic ?? "Today’s news",
    state: reading.status === "ready" ? "ready" : reading.status === "failed" ? "failed" : preparingOrFailed(reading.updatedAt, now) };
}

const carryOn = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.array(carryOnItemValidator),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const recent = await ctx.db.query("coachSessions")
      .withIndex("by_learningProfileId_and_historyVisible_and_updatedAt", (q) => q
        .eq("learningProfileId", learningProfile._id).eq("historyVisible", true).gt("updatedAt", now - CARRY_ON_WINDOW_MS))
      .order("desc").take(CARRY_ON_LOOKBACK);
    const items = await Promise.all(recent.map((session) => unfinishedPractice(ctx, session, now)));
    return items.filter((item) => item !== null).slice(0, 3);
  },
});

const HISTORY_OPENING_CHARACTERS = 90;

async function learnerOpening(ctx: QueryCtx, generalConversationId: Id<"chatSessions">) {
  const opening = await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", generalConversationId))
    .take(6);
  const content = opening.find((message) => message.role === "user" && message.content.trim())?.content.trim();
  if (!content) return null;
  const line = content.replace(/\s+/g, " ");
  return line.length > HISTORY_OPENING_CHARACTERS ? `${line.slice(0, HISTORY_OPENING_CHARACTERS - 1).trimEnd()}…` : line;
}

const listHistory = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const sessions = await ctx.db.query("coachSessions")
      .withIndex("by_learningProfileId_and_historyVisible_and_updatedAt", (q) => q
        .eq("learningProfileId", learningProfile._id)
        .eq("historyVisible", true))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...sessions,
      page: await Promise.all(sessions.page.map(async (coachSession) => {
        const generalConversation = coachSession.generalConversationId
          ? await ctx.db.get(coachSession.generalConversationId)
          : null;
        if (generalConversation && generalConversation.learningProfileId !== learningProfile._id) return null;
        const [reading, roleplay, guidedLearning, sceneDescription, speaking] = await Promise.all([
          coachSession.generalConversationId ? latestReadingForConversation(ctx, coachSession.generalConversationId) : null,
          coachSession.roleplaySessionId ? ctx.db.get(coachSession.roleplaySessionId) : null,
          coachSession.guidedLearningSessionId ? ctx.db.get(coachSession.guidedLearningSessionId) : null,
          coachSession.sceneDescriptionSessionId ? ctx.db.get(coachSession.sceneDescriptionSessionId) : null,
          coachSession.speakingSessionId ? ctx.db.get(coachSession.speakingSessionId) : null,
        ]);
        const view = coachSessionView(coachSession, generalConversation, reading);
        const unanswered = generalConversation && coachSession.mode === "general" && !generalConversation.turnCount
          && !reading && !generalConversation.conversationFocus;
        if (!view || unanswered) return null;
        return {
          coachSession: view,
          conversationFocusPreview: generalConversation
            ? await conversationFocusPreview(ctx, generalConversation)
            : null,
          learnerOpening: generalConversation && coachSession.mode === "general" && !reading
            ? await learnerOpening(ctx, generalConversation._id)
            : null,
          readingLabSession: reading ? {
            _id: reading._id,
            title: reading.title,
            topic: reading.topic ?? reading.request.topic,
            status: reading.status,
            format: reading.request.format,
            estimatedReadTime: reading.estimatedReadTime,
            createdAt: reading.createdAt,
          } : null,
          roleplaySession: roleplay ? {
            _id: roleplay._id,
            title: roleplay.scenario?.title,
            status: roleplay.status,
            setting: roleplay.scenario?.setting,
            createdAt: roleplay.createdAt,
          } : null,
          guidedLearningSession: guidedLearning ? {
            _id: guidedLearning._id,
            targetLabel: guidedLearning.request.target.label,
            targetOutcome: guidedLearning.request.target.outcome,
            difficulty: guidedLearning.request.difficulty,
            status: guidedLearning.status,
            createdAt: guidedLearning.createdAt,
          } : null,
          sceneDescriptionSession: sceneDescription ? {
            _id: sceneDescription._id,
            title: sceneDescription.plan?.title ?? sceneDescription.request.title ?? sceneDescription.request.topic,
            status: sceneDescription.status,
            style: sceneDescription.style,
            difficulty: sceneDescription.request.difficulty,
            complexity: sceneDescription.request.complexity,
            createdAt: sceneDescription.createdAt,
          } : null,
          speakingSession: speaking ? {
            _id: speaking._id,
            source: speaking.source,
            mode: speaking.mode,
            voice: speaking.voice,
            finalUsageSeconds: speaking.finalUsageSeconds,
            finalizationStatus: speaking.finalizationStatus,
            evidenceStatus: speaking.evidenceStatus,
            createdAt: speaking.createdAt,
          } : null,
        };
      })).then((items) => items.filter((item) => item !== null)),
    };
  },
});

const complete = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { coachSession } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (coachSession.status === "completed") return null;
    const now = Date.now();
    await ctx.db.patch(coachSession._id, { status: "completed", completedAt: now, updatedAt: now });
    return null;
  },
});

const removeFromHistory = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { coachSession } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (coachSession.historyVisible) await ctx.db.patch(coachSession._id, { historyVisible: false });
    return null;
  },
});

const getGeneralConversationId = internalQuery({
  args: { coachSessionId: v.id("coachSessions") },
  returns: v.id("chatSessions"),
  handler: async (ctx, args) => {
    const { coachSession, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    const supportsConversationTurns = coachSession.mode === "general"
      || coachSession.mode === "reading_lab"
      || coachSession.mode === "scene_description";
    if (!supportsConversationTurns || !generalConversation) {
      throw new ConvexError("General conversation not found");
    }
    return generalConversation._id;
  },
});

const getLaunchContext = internalQuery({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const { coachSession, learningProfile, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General conversation not found");
    return {
      coachSessionId: coachSession._id,
      generalConversationId: generalConversation._id,
      learningProfileId: learningProfile._id,
      mode: coachSession.mode,
      origin: coachSession.origin ?? "chat",
    };
  },
});

const getTurnByClientId = internalQuery({
  args: { coachSessionId: v.id("coachSessions"), clientTurnId: v.string() },
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General conversation not found");
    return await getCoachTurnByClientId(ctx, generalConversation, args.clientTurnId);
  },
});

export const applyCardAction = mutation({
  args: applyCardActionArgs,
  returns: cardActionResultValidator,
  handler: applyCardActionImpl,
});

const conversationCardValidator = v.object({
  messageId: v.id("chatMessages"),
  card: chatMessageCardV2Validator,
});

export const getConversationCards = query({
  args: { learningProfileId: v.id("learningProfiles"), generalConversationId: v.id("chatSessions") },
  returns: v.array(conversationCardValidator),
  handler: async (ctx, args): Promise<Array<Infer<typeof conversationCardValidator>>> => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const conversation = await ctx.db.get(args.generalConversationId);
    if (conversation?.learningProfileId !== learningProfile._id) throw new ConvexError("Conversation not found");
    const messages = await ctx.db.query("chatMessages").withIndex("by_sessionId_and_ui_kind", (q) =>
      q.eq("sessionId", conversation._id).eq("ui.kind", "card_v2")).order("desc").take(DEFAULT_TURN_MESSAGE_LIMIT);
    return messages.flatMap(({ _id, role, ui }) => role === "assistant" && ui?.kind === "card_v2"
      ? [{ messageId: _id, card: ui }]
      : []);
  },
});

const harnessActivityValidator = v.object({
  id: v.id("masteryMissions"),
  title: v.string(),
  kind: v.string(),
  revision: v.number(),
  change: v.union(v.literal("swap"), v.literal("light_day"), v.null()),
});

type HarnessActivity = Infer<typeof harnessActivityValidator>;

export const l2ListOpenActivities = internalQuery({
  args: { actor: l2ActorValidator },
  returns: v.array(harnessActivityValidator),
  handler: async (ctx, { actor }): Promise<HarnessActivity[]> => {
    const { _id: learningProfileId } = await actorLearningProfile(ctx, actor, actor.learningProfileId);
    const groups = await Promise.all((["pending", "in_progress"] as const).map((status) =>
      ctx.db.query("masteryMissions").withIndex("by_learningProfileId_and_status", (q) =>
        q.eq("learningProfileId", learningProfileId).eq("status", status)).order("desc").take(3)));
    return groups.flat().filter(({ launch }) => launch.kind !== "capture")
      .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3)
      .map((activity) => ({
        id: activity._id, title: activity.title, kind: activity.launch.kind, revision: activity.updatedAt,
        change: activity.status === "pending" ? planChangeKind(activity) : null,
      }));
  },
});

const harnessTurnEffectValidator = v.union(
  v.object({ kind: v.literal("offer"), card: chatMessageCardV2Validator }),
  v.object({ kind: v.literal("apply"), result: cardActionResultValidator }),
);
type HarnessTurnEffect = Infer<typeof harnessTurnEffectValidator>;

const harnessTurnArgs = {
  generalConversationId: v.id("chatSessions"),
  clientTurnId: v.string(),
  requestFingerprint: v.string(),
};

type HarnessTurnArgs = ObjectType<typeof harnessTurnArgs>;

async function readHarnessTurnEffect(
  ctx: QueryCtx,
  args: HarnessTurnArgs,
): Promise<HarnessTurnEffect | null> {
  const receipt = await ctx.db.query("chatActionReceipts").withIndex("by_conversationId_and_clientTurnId", (q) =>
    q.eq("conversationId", args.generalConversationId).eq("clientTurnId", args.clientTurnId)).unique();
  if (!receipt) return null;
  if (receipt.fingerprint !== args.requestFingerprint) throw new ConvexError("Turn ID already used");
  return receipt.resultJson ? JSON.parse(receipt.resultJson) as HarnessTurnEffect : null;
}

export const getHarnessTurnEffect = internalQuery({
  args: { actor: l2ActorValidator, ...harnessTurnArgs },
  returns: v.union(harnessTurnEffectValidator, v.null()),
  handler: async (ctx, { actor, ...args }): Promise<HarnessTurnEffect | null> => {
    await l2GeneralConversation(ctx, actor, args.generalConversationId);
    return readHarnessTurnEffect(ctx, args);
  },
});

async function persistHarnessTurnEffect(
  ctx: MutationCtx,
  args: HarnessTurnArgs,
  learningProfileId: Id<"learningProfiles">,
  effect: HarnessTurnEffect,
) {
  const now = Date.now();
  await ctx.db.insert("chatActionReceipts", {
    learningProfileId, conversationId: args.generalConversationId,
    clientTurnId: args.clientTurnId, submissionId: `turn:${args.generalConversationId}:${args.clientTurnId}`,
    action: effect.kind, fingerprint: args.requestFingerprint, status: "completed",
    resultJson: JSON.stringify(effect), createdAt: now, updatedAt: now,
  });
  return effect;
}

export const stageHarnessOffer = internalMutation({
  args: { actor: l2ActorValidator, ...harnessTurnArgs, expectedTurnCount: v.number(), card: chatMessageCardV2Validator },
  returns: harnessTurnEffectValidator,
  handler: async (ctx, { actor, ...args }): Promise<HarnessTurnEffect> => {
    const generalConversation = await l2GeneralConversation(ctx, actor, args.generalConversationId);
    const previous = await readHarnessTurnEffect(ctx, args);
    if (previous) return previous;
    if (generalConversation.turnCount !== args.expectedTurnCount) throw new ConvexError("COACH_TURN_CONFLICT");
    const learningProfile = await actorLearningProfile(ctx, actor, generalConversation.learningProfileId);
    await checkOfferedCard(ctx, learningProfile, args.card);
    return persistHarnessTurnEffect(ctx, args, generalConversation.learningProfileId, { kind: "offer", card: args.card });
  },
});

export const applyHarnessTurnCard = internalMutation({
  args: {
    ...harnessTurnArgs,
    expectedTurnCount: v.number(),
    messageId: applyCardActionArgs.messageId,
    expectedCardRevision: applyCardActionArgs.expectedCardRevision,
    action: v.union(v.literal("primary"), v.literal("save_selection")),
    itemKeys: applyCardActionArgs.itemKeys,
  },
  returns: harnessTurnEffectValidator,
  handler: async (ctx, args): Promise<HarnessTurnEffect> => {
    const { generalConversation } = await requireOwnedGeneralConversation(ctx, args.generalConversationId);
    const previous = await readHarnessTurnEffect(ctx, args);
    if (previous) return previous;
    if (generalConversation.turnCount !== args.expectedTurnCount) throw new ConvexError("COACH_TURN_CONFLICT");
    const message = await ctx.db.get(args.messageId);
    if (message?.sessionId !== generalConversation._id) throw new ConvexError("Card not found");
    const result: CardActionResult = await ctx.runMutation(api.domains.coaching.interface.applyCardAction, {
      learningProfileId: generalConversation.learningProfileId,
      messageId: args.messageId, expectedCardRevision: args.expectedCardRevision,
      action: args.action, itemKeys: args.itemKeys,
      submissionId: `apply:${args.generalConversationId}:${args.clientTurnId}`,
    });
    return persistHarnessTurnEffect(ctx, args, generalConversation.learningProfileId, { kind: "apply", result });
  },
});

const savePhrasePack = mutation({
  args: { messageId: v.id("chatMessages"), terms: v.optional(v.array(v.string())) },
  returns: v.object({ saved: v.number(), labeled: v.number() }),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message || message.ui?.kind !== "phrase_pack") throw new ConvexError("Phrase pack not found");
    const { generalConversation } = await requireOwnedGeneralConversation(ctx, message.sessionId);
    const pack = message.ui.pack;
    const selected = args.terms ? new Set(args.terms) : null;
    if (selected && [...selected].some((term) => !pack.phrases.some((item) => item.term === term))) throw new ConvexError("Term is not in this phrase pack");
    return await savePhrasePackTerms(ctx, {
      learningProfileId: generalConversation.learningProfileId,
      place: pack.place, label: pack.label,
      phrases: pack.phrases.filter((item) => !selected || selected.has(item.term)),
    });
  },
});

const phrasePackSaveState = query({
  args: { messageId: v.id("chatMessages") },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message || message.ui?.kind !== "phrase_pack") return [];
    const { generalConversation } = await requireOwnedGeneralConversation(ctx, message.sessionId);
    const pack = message.ui.pack;
    return await savedPhrasePackTerms(ctx, {
      learningProfileId: generalConversation.learningProfileId,
      label: pack.label,
      phrases: pack.phrases,
    });
  },
});

const resolvePhrasePackMessage = internalMutation({
  args: {
    messageId: v.id("chatMessages"),
    pack: phrasePackValidator,
    followUp: v.string(),
    failed: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message || message.ui?.kind !== "phrase_pack_gathering") return null;
    if (args.failed) {
      await ctx.db.patch(args.messageId, {
        ui: undefined,
        content: "I couldn’t pull those phrases just now. Say the word and I’ll try again.",
      });
      return null;
    }
    await ctx.db.patch(args.messageId, {
      content: "",
      ui: { kind: "phrase_pack", pack: args.pack },
    });
    const latest = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", message.sessionId))
      .order("desc")
      .first();
    await ctx.db.insert("chatMessages", {
      sessionId: message.sessionId,
      role: "assistant",
      content: args.followUp,
      suggestions: PHRASE_PACK_SAVE_SUGGESTIONS,
      sequence: (latest?.sequence ?? message.sequence ?? 0) + 1,
      createdAt: Date.now(),
    });
    return null;
  },
});

const appendTurn = internalMutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    learnerContent: v.string(),
    imageIds: v.optional(v.array(v.id("conversationImages"))),
    coachContent: v.string(),
    coachExpression: v.optional(l2ExpressionValidator),
    learnerReaction: v.optional(l2ReactionValidator),
    coachPlanChangeId: v.optional(v.id("planChanges")),
    coachUi: v.optional(chatMessageUiValidator),
    phrasePackOffer: v.optional(phrasePackRequestValidator),
    suggestions: v.optional(v.array(v.string())),
    coachFollowUp: v.optional(v.string()),
    coachExtraBubbles: v.optional(v.array(v.string())),
    phrasePackGeneration: v.optional(v.object({
      request: phrasePackRequestValidator,
      excludeTerms: v.array(v.string()),
    })),
    accessClaimId: v.optional(v.id("coachAccessClaims")),
    showInHistory: v.optional(v.boolean()),
    indexForRecall: v.optional(v.boolean()),
    quickAction: v.optional(coachQuickActionValidator),
    challengeExamVerdict: v.optional(examVerdictValidator),
  },
  handler: async (ctx, args) => {
    const { generalConversation, learningProfile } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General conversation not found");
    const { challengeExamVerdict, ...turn } = args;
    const result = await appendCoachTurn(ctx, generalConversation, {
      ...turn,
      coachGatheringPlace: args.phrasePackGeneration?.request.place,
    });
    if (challengeExamVerdict) await recordExamVerdict(ctx, generalConversation, challengeExamVerdict);
    if (args.phrasePackGeneration && "gatheringMessageId" in result && result.gatheringMessageId) {
      await ctx.scheduler.runAfter(0, internal.domains.coaching.actions_interface.completePhrasePack, {
        gatheringMessageId: result.gatheringMessageId,
        userId: learningProfile.userId,
        generalConversationId: generalConversation._id,
        learningProfileId: learningProfile._id,
        ...args.phrasePackGeneration.request,
        excludeTerms: args.phrasePackGeneration.excludeTerms,
        language: learningProfile.language,
        cefr: proficiencyBand(learnerBand(learningProfile)),
        accessPlanKey: await assignedAccessPlanKey(ctx, learningProfile.userId),
      });
    }
    return result;
  },
});

export {
  get,
  createGeneral,
  createSurfaceGeneral,
  continueSurfaceGeneral,
  createFocusedGeneral,
  getConversationFocus,
  setConversationFocus,
  removeConversationFocus,
  dismissFocusedOpening,
  listTurns,
  listHistory,
  sessionForRequest,
  carryOn,
  removeFromHistory,
  complete,
  getGeneralConversationId,
  getLaunchContext,
  getTurnByClientId,
  appendTurn,
  resolvePhrasePackMessage,
  savePhrasePack,
  phrasePackSaveState,
};
