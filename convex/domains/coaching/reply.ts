import { COACHING_CONFIG } from "../../../src/domains/coaching/config";
import type { CoachMessage } from "../../../src/domains/coaching/model";
import { buildFlowPrompt } from "../../../src/domains/coaching/prompts/flow.prompt";
import { buildCoachPromptStack, logCoachPromptStack } from "../../../src/domains/coaching/prompts/stack";
import { buildGeneralConversationPersonality } from "../../../src/domains/coaching/prompts/general-conversation.prompt";
import type { CoachQuickAction, CoachTurnContext } from "../../../src/domains/coaching/model-runtime";
import { buildConversationFocusPrompt } from "../../../src/domains/coaching/prompts/conversation-focus.prompt";
import { runCoachTurn } from "../../platform/ai/coach_turn";
import { runGeneralConversationTurn, type GeneralConversationReply } from "../../platform/ai/general_conversation";

function historyMessages(history: CoachMessage[]) {
  return history.map((message) => ({
    role: message.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: `[${promptTimestamp(message.createdAt)}] ${message.content}`,
  }));
}

export function promptTimestamp(date: Date) {
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

function buildQuickActionPrompt(action: CoachQuickAction) {
  const prompts: Record<CoachQuickAction, string> = {
    main_idea: `QUICK ACTION: MAIN IDEA
The user asked for help with the main idea. Do not simply summarize and stop. Help them notice the central claim, then ask for a short response in the learning language.`,
    vocabulary: `QUICK ACTION: VOCABULARY
The user asked for useful vocabulary. Pick a small number of high-value words or phrases from the reading, explain them in context, and ask the user to reuse one.`,
    grammar: `QUICK ACTION: GRAMMAR
The user asked for a grammar point. Choose one structure that matters in the reading. Explain it briefly in context and give one tiny practice prompt.`,
    discuss: `QUICK ACTION: DISCUSS
The user wants to discuss the ideas in the reading. Ask a concrete opinion question tied to the reading's topic. Keep it conversational, not academic.`,
    simplify: `QUICK ACTION: SIMPLIFY
Restate your previous response in simpler, shorter language appropriate for the learner's level. Preserve the meaning, use more familiar words and sentence structures, and do not add a new lesson or question.`,
    explain_more: `QUICK ACTION: EXPLAIN MORE
Elaborate on your previous response. Clarify the idea with one useful detail or concrete example, while staying concise and appropriate for the learner's level.`,
    help_reply: `QUICK ACTION: HELP ME REPLY
The learner's mind has gone blank. Help them form their own response to the current conversation. Offer two short, natural reply options in the learning language with meaningfully different directions or tones. Add a brief English gloss only if it helps at their level.`,
    term_nuance: `QUICK ACTION: TERM NUANCE
Explain the selected term's most useful nuance in context, then continue the conversation naturally.`,
    term_memory: `QUICK ACTION: MAKE THE TERM MEMORABLE
Create one vivid, personally usable association or contrast. Do not claim it is now learned.`,
    term_use: `QUICK ACTION: USE THE TERM
Help the learner express one natural thought with the selected term, then invite their own version.`,
    terms_connect: `QUICK ACTION: CONNECT TERMS
Show a useful relationship between one or two selected terms, then invite a natural response.`,
    terms_compare: `QUICK ACTION: COMPARE TERMS
Briefly contrast the selected terms that are easiest to confuse or most useful together.`,
    terms_use: `QUICK ACTION: USE SELECTED TERMS
Start a natural exchange that creates a reason to use one or two selected terms. Do not force all of them.`,
  };
  return prompts[action];
}

export async function generateCoachReply(context: CoachTurnContext): Promise<GeneralConversationReply> {
  if (context.flow.kind === "general") {
    const messages = buildCoachPromptStack({
      profile: context.profile,
      learningLanguage: context.learningLanguage,
      flowPrompt: buildFlowPrompt(context.flow),
      extraSystemPrompts: [
        buildGeneralConversationPersonality(context.profile, context.learningLanguage),
        ...(context.coachBrief ? [context.coachBrief] : []),
        ...(context.conversationFocus ? [buildConversationFocusPrompt(context.conversationFocus)] : []),
        ...(context.quickAction ? [buildQuickActionPrompt(context.quickAction)] : []),
        ...(context.openingInstruction ? [context.openingInstruction] : []),
      ],
      history: historyMessages(context.history),
      userMessage: `[${promptTimestamp(new Date())}] ${context.userMessage}`,
    });
    logCoachPromptStack("general", messages);
    return await runGeneralConversationTurn(messages, context.profile.accessPlanKey);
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
