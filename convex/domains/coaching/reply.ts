import { COACHING_CONFIG } from "../../../src/domains/coaching/config";
import type { CoachMessage } from "../../../src/domains/coaching/model";
import { buildFlowPrompt } from "../../../src/domains/coaching/prompts/flow.prompt";
import { buildCoachPromptStack, logCoachPromptStack } from "../../../src/domains/coaching/prompts/stack";
import { buildGeneralConversationModePrompt } from "../../../src/domains/coaching/prompts/general-conversation.prompt";
import { buildQuickActionPrompt } from "../../../src/domains/coaching/prompts/quick-action.prompt";
import type { CoachTurnContext } from "../../../src/domains/coaching/model-runtime";
import { buildConversationFocusPrompt } from "../../../src/domains/coaching/prompts/conversation-focus.prompt";
import { runCoachTurn } from "../../platform/ai/coach_turn";
import { runGeneralConversationTurn, type GeneralConversationReply } from "../../platform/ai/general_conversation";
import { buildCoachSurfacePrompt } from "../../../src/domains/l2-presence/prompts/surface-context.prompt";

function historyMessages(history: CoachMessage[]) {
  return history.map((message) => ({
    role: message.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: `[${promptTimestamp(message.createdAt)}] ${message.content}`,
  }));
}

export function promptTimestamp(date: Date) {
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

export async function generateCoachReply(context: CoachTurnContext): Promise<GeneralConversationReply> {
  if (context.flow.kind === "general") {
    const isOpenConversation = !context.surfaceContext || context.surfaceContext.kind === "home";
    const messages = buildCoachPromptStack({
      profile: context.profile,
      learningLanguage: context.learningLanguage,
      flowPrompt: context.surfaceContext
        ? buildCoachSurfacePrompt(context.surfaceContext)
        : buildFlowPrompt(context.flow),
      extraSystemPrompts: [
        ...(isOpenConversation ? [buildGeneralConversationModePrompt()] : []),
        ...(context.coachBrief ? [context.coachBrief] : []),
        ...(context.conversationFocus ? [buildConversationFocusPrompt(context.conversationFocus)] : []),
        ...(context.quickAction ? [buildQuickActionPrompt(context.quickAction)] : []),
        ...(context.openingInstruction ? [context.openingInstruction] : []),
      ],
      history: historyMessages(context.history),
      userMessage: `[${promptTimestamp(new Date())}] ${context.userMessage}`,
    });
    logCoachPromptStack("general", messages);
    return await runGeneralConversationTurn(
      messages,
      context.profile.accessPlanKey,
      isOpenConversation ? "generalConversation" : "contextualCoach",
    );
  }

  const content = await runCoachTurn({
    mode: context.flow.kind === "reading_lab" ? "reading_lab" : "general",
    profile: context.profile,
    learningLanguage: context.learningLanguage,
    flowPrompt: buildFlowPrompt(context.flow),
    extraSystemPrompts: context.quickAction ? [buildQuickActionPrompt(context.quickAction)] : undefined,
    history: historyMessages(context.history),
    userMessage: context.userMessage,
    temperature: 0.75,
    maxTokens: COACHING_CONFIG.maxResponseTokens,
  });
  return { content };
}
