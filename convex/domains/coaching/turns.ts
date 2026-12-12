import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { markCoachResultPersisted } from "../coach_access/claims";
import { proposeChallengeCard } from "./cards";
import type { CoachQuickAction } from "./model_runtime";
import type { ChatMessageUi, PhrasePackRequest } from "../../../shared/vocabulary/phrase_pack";

async function replyByPositionForTurnsBeforeReplyIds(
  ctx: QueryCtx | MutationCtx,
  generalConversation: Doc<"chatSessions">,
  learnerSequence: number,
) {
  return await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_sequence", (q) => q
      .eq("sessionId", generalConversation._id)
      .gt("sequence", learnerSequence))
    .first();
}

export async function getCoachTurnByClientId(
  ctx: QueryCtx | MutationCtx,
  generalConversation: Doc<"chatSessions">,
  clientTurnId: string,
) {
  const turnMessages = await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_clientTurnId", (q) => q
      .eq("sessionId", generalConversation._id)
      .eq("clientTurnId", clientTurnId))
    .take(2);
  const learnerMessage = turnMessages.find((message) => message.role === "user");
  if (!learnerMessage || learnerMessage.sequence === undefined) return null;
  const coachMessage = turnMessages.find((message) => message.role === "assistant")
    ?? await replyByPositionForTurnsBeforeReplyIds(ctx, generalConversation, learnerMessage.sequence);
  return { userMessage: learnerMessage, assistantMessage: coachMessage, turnCount: generalConversation.turnCount };
}

export async function appendCoachTurn(
  ctx: MutationCtx,
  generalConversation: Doc<"chatSessions">,
  input: {
    clientTurnId: string;
    expectedTurnCount: number;
    learnerContent: string;
    imageIds?: Id<"conversationImages">[];
    coachContent: string;
    coachExpression?: Doc<"chatMessages">["expression"];
    learnerReaction?: Doc<"chatMessages">["reaction"];
    coachPlanChangeId?: Doc<"chatMessages">["planChangeId"];
    coachUi?: ChatMessageUi;
    phrasePackOffer?: PhrasePackRequest;
    suggestions?: string[];
    coachFollowUp?: string;
    coachExtraBubbles?: string[];
    coachGatheringPlace?: string;
    accessClaimId?: Id<"coachAccessClaims">;
    showInHistory?: boolean;
    indexForRecall?: boolean;
    quickAction?: CoachQuickAction;
    sceneSupport?: Doc<"chatMessages">["sceneSupport"];
  },
) {
  const existing = await getCoachTurnByClientId(ctx, generalConversation, input.clientTurnId);
  if (existing) {
    await markCoachResultPersisted(ctx, input.accessClaimId, {
      learningProfileId: generalConversation.learningProfileId,
      capabilities: ["general_conversation", "conversation_focus", "reading_lab_discuss", "scene_description_turn"],
      accessKey: `chat:${generalConversation._id}:${input.clientTurnId}`,
    });
    return existing;
  }
  if (generalConversation.turnCount !== input.expectedTurnCount) throw new ConvexError("COACH_TURN_CONFLICT");
  const imageIds = input.imageIds ?? [];
  if (imageIds.length > 4 || new Set(imageIds).size !== imageIds.length) {
    throw new ConvexError("Add no more than 4 images");
  }
  const images = await Promise.all(imageIds.map((imageId) => ctx.db.get(imageId)));
  if (images.some((image) => !image
    || image.learningProfileId !== generalConversation.learningProfileId
    || image.clientTurnId !== input.clientTurnId
    || image.messageId)) {
    throw new ConvexError("Image is unavailable");
  }
  const coachUi = input.coachUi?.kind === "card_v2"
    ? await proposeChallengeCard(ctx, (await ctx.db.get(generalConversation.learningProfileId))!, input.coachUi)
    : input.coachUi;
  const now = Date.now();
  const extraBubbles = (input.coachExtraBubbles ?? []).map((bubble) => bubble.trim()).filter(Boolean);
  const latestMessage = await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", generalConversation._id))
    .order("desc")
    .first();
  const sequence = (latestMessage?.sequence ?? -1) + 1;
  const learnerMessageId = await ctx.db.insert("chatMessages", {
    sessionId: generalConversation._id,
    role: "user",
    content: input.learnerContent,
    imageIds: imageIds.length ? imageIds : undefined,
    sequence,
    clientTurnId: input.clientTurnId,
    quickAction: input.quickAction,
    sceneSupport: input.sceneSupport?.length ? input.sceneSupport : undefined,
    reaction: input.learnerReaction,
    recallEligible: input.indexForRecall || undefined,
    createdAt: now,
  });
  await Promise.all(imageIds.map((imageId) => ctx.db.patch(imageId, { messageId: learnerMessageId })));
  const coachMessageId = await ctx.db.insert("chatMessages", {
    sessionId: generalConversation._id,
    role: "assistant",
    content: input.coachContent,
    expression: input.coachExpression,
    ui: coachUi,
    planChangeId: input.coachPlanChangeId,
    phrasePackOffer: input.phrasePackOffer,
    suggestions: extraBubbles.length ? undefined : input.suggestions,
    sequence: sequence + 1,
    clientTurnId: input.clientTurnId,
    createdAt: now,
  });
  let gatheringMessageId: Id<"chatMessages"> | undefined;
  let nextSequence = sequence + 2;
  for (const [index, bubble] of extraBubbles.entries()) {
    await ctx.db.insert("chatMessages", {
      sessionId: generalConversation._id,
      role: "assistant",
      content: bubble,
      suggestions: index === extraBubbles.length - 1 ? input.suggestions : undefined,
      sequence: nextSequence,
      createdAt: now,
    });
    nextSequence += 1;
  }
  if (input.coachGatheringPlace) {
    gatheringMessageId = await ctx.db.insert("chatMessages", {
      sessionId: generalConversation._id,
      role: "assistant",
      content: "",
      ui: { kind: "phrase_pack_gathering", place: input.coachGatheringPlace },
      sequence: nextSequence,
      createdAt: now + 1,
    });
    nextSequence += 1;
  }
  if (input.coachFollowUp?.trim()) {
    await ctx.db.insert("chatMessages", {
      sessionId: generalConversation._id,
      role: "assistant",
      content: input.coachFollowUp.trim(),
      sequence: nextSequence,
      createdAt: now + 2,
    });
  }
  const turnCount = generalConversation.turnCount + 1;
  await ctx.db.patch(generalConversation._id, { turnCount, updatedAt: now });
  if (generalConversation.coachSessionId) {
    await ctx.db.patch(generalConversation.coachSessionId, {
      historyVisible: input.showInHistory ?? true,
      turnCount,
      updatedAt: now,
    });
  }
  await markCoachResultPersisted(ctx, input.accessClaimId, {
    learningProfileId: generalConversation.learningProfileId,
    capabilities: ["general_conversation", "conversation_focus", "reading_lab_discuss", "scene_description_turn"],
    accessKey: `chat:${generalConversation._id}:${input.clientTurnId}`,
  });
  if (input.indexForRecall) {
    await ctx.scheduler.runAfter(0, internal.domains.coaching.recall.actions.indexCompletedTurn, {
      sourceConversationId: generalConversation._id,
      sourceUserMessageId: learnerMessageId,
      sourceAssistantMessageId: coachMessageId,
    });
    await ctx.scheduler.runAfter(0, internal.domains.coaching.portrait.actions.refresh, {
      learningProfileId: generalConversation.learningProfileId,
      currentConversationId: generalConversation._id,
    });
  }
  return {
    userMessage: (await ctx.db.get(learnerMessageId))!,
    assistantMessage: await ctx.db.get(coachMessageId),
    gatheringMessageId,
    turnCount,
  };
}
