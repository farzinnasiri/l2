import { COACHING_CONFIG } from "../../../src/domains/coaching/config";
import type { CoachMessage } from "../../../src/domains/coaching/model";
import { buildFlowPrompt } from "../../../src/domains/coaching/prompts/flow.prompt";
import { buildCoachPromptStack, logCoachPromptStack } from "../../../src/domains/coaching/prompts/stack";
import { buildGeneralConversationModePrompt, buildQuestionCadencePrompt } from "../../../src/domains/coaching/prompts/general-conversation.prompt";
import { buildQuickActionPrompt } from "../../../src/domains/coaching/prompts/quick-action.prompt";
import type { CoachTurnContext } from "../../../src/domains/coaching/model-runtime";
import { buildConversationFocusPrompt } from "../../../src/domains/coaching/prompts/conversation-focus.prompt";
import { runCoachTurn, runExpressiveCoachTurn } from "../../platform/ai/coach_turn";
import { runGeneralConversationTurn, type GeneralConversationReply } from "../../platform/ai/general_conversation";
import { buildCoachSurfacePrompt } from "../../../src/domains/l2-presence/prompts/surface-context.prompt";
import { buildSceneDescriptionCoachPrompt } from "../scene_description/prompts/coach.prompt";
import type { SceneDescriptionSessionDirection } from "../../../src/domains/scene-description/policy";
import { buildConversationRecallPrompt } from "../../../src/domains/coaching/prompts/conversation-recall.prompt";
import { buildDailyMoodPrompt } from "../../../src/domains/coaching/prompts/daily-mood.prompt";
import { FEATURES } from "../../../src/constants/features";

function historyMessages(history: CoachMessage[]) {
  return history.map((message) => ({
    role: message.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: message.content,
  }));
}

export function promptTimestamp(date: Date) {
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

function currentMomentPrompt(date: Date) {
  return `CURRENT MOMENT\nThe current UTC time is ${promptTimestamp(date)}. Use this only when time is genuinely relevant. Never expose or reproduce this timestamp in a reply.`;
}

export async function generateCoachReply(
  context: CoachTurnContext,
): Promise<GeneralConversationReply & { sessionDirection?: SceneDescriptionSessionDirection }> {
  if (context.flow.kind === "general") {
    const isOpenConversation = !context.surfaceContext || context.surfaceContext.kind === "home";
    const isOrdinaryGeneralConversation = !context.surfaceContext && !context.conversationFocus;
    const questionCadencePrompt = isOrdinaryGeneralConversation
      ? buildQuestionCadencePrompt(context.history)
      : undefined;
    const dailyMoodPrompt = FEATURES.DAILY_MOOD_CHECK_IN_ENABLED
      ? buildDailyMoodPrompt(context.dailyMood, context.profile.displayName)
      : undefined;
    const messages = buildCoachPromptStack({
      profile: context.profile,
      learningLanguage: context.learningLanguage,
      adaptivePosture: isOrdinaryGeneralConversation ? "open_conversation" : "learning_activity",
      flowPrompt: context.surfaceContext
        ? buildCoachSurfacePrompt(context.surfaceContext)
        : buildFlowPrompt(context.flow),
      extraSystemPrompts: [
        ...(isOpenConversation ? [buildGeneralConversationModePrompt()] : []),
        ...(context.conversationRecall?.excerpts.length
          ? [buildConversationRecallPrompt(context.conversationRecall)]
          : []),
        ...(context.coachBrief ? [context.coachBrief] : []),
        ...(context.conversationFocus ? [buildConversationFocusPrompt(context.conversationFocus)] : []),
        ...(context.quickAction ? [buildQuickActionPrompt(context.quickAction)] : []),
        ...(context.openingInstruction ? [context.openingInstruction] : []),
        ...(questionCadencePrompt ? [questionCadencePrompt] : []),
        ...(dailyMoodPrompt ? [dailyMoodPrompt] : []),
        currentMomentPrompt(new Date()),
      ],
      history: historyMessages(context.history),
      userMessage: context.userMessage,
    });
    logCoachPromptStack("general", messages);
    return await runGeneralConversationTurn(
      messages,
      context.profile.accessPlanKey,
      isOpenConversation ? "generalConversation" : "contextualCoach",
    );
  }

  const request = {
    mode: context.flow.kind,
    profile: context.profile,
    learningLanguage: context.learningLanguage,
    flowPrompt: context.flow.kind === "scene_description"
      ? buildSceneDescriptionCoachPrompt(context.flow.session)
      : buildFlowPrompt(context.flow),
    extraSystemPrompts: context.quickAction ? [buildQuickActionPrompt(context.quickAction)] : undefined,
    history: historyMessages(context.history),
    userMessage: context.userMessage,
    temperature: 0.75,
    maxTokens: COACHING_CONFIG.maxResponseTokens,
  };
  if (context.flow.kind === "scene_description") {
    return await runExpressiveCoachTurn(request);
  }
  const content = await runCoachTurn(request);
  return { content };
}
