import { CHAT_CONFIG } from "@/constants/chat-config";
import type { ChatMessage } from "@/types/chat";
import { buildFlowPrompt } from "./flow-prompts";
import { runCoachTurn } from "./runtime";
import type { CoachQuickAction, CoachTurnContext } from "./types";

function historyMessages(history: ChatMessage[]) {
  return history.map((message) => ({
    role: message.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: message.content,
  }));
}

function buildQuickActionPrompt(action: CoachQuickAction) {
  const prompts: Record<CoachQuickAction, string> = {
    main_idea: `QUICK ACTION: MAIN IDEA
The user asked for help with the main idea. Do not simply summarize and stop. Help them notice the central claim, then ask for a short response in the target language.`,
    vocabulary: `QUICK ACTION: VOCABULARY
The user asked for useful vocabulary. Pick a small number of high-value words or phrases from the reading, explain them in context, and ask the user to reuse one.`,
    grammar: `QUICK ACTION: GRAMMAR
The user asked for a grammar point. Choose one structure that matters in the reading. Explain it briefly in context and give one tiny practice prompt.`,
    discuss: `QUICK ACTION: DISCUSS
The user wants to discuss the ideas in the reading. Ask a concrete opinion question tied to the reading's topic. Keep it conversational, not academic.`,
  };
  return prompts[action];
}

export async function generateCoachReply(context: CoachTurnContext) {
  return await runCoachTurn({
    mode: context.flow.kind === "reading_lab" ? "reading_lab" : "general",
    profile: context.profile,
    targetLanguage: context.targetLanguage,
    flowPrompt: buildFlowPrompt(context.flow),
    extraSystemPrompts: context.quickAction ? [buildQuickActionPrompt(context.quickAction)] : undefined,
    history: historyMessages(context.history),
    userMessage: context.userMessage,
    temperature: 0.75,
    maxTokens: CHAT_CONFIG.maxResponseTokens,
  });
}
