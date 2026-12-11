import { z } from "zod";
import { L2_EXPRESSIONS, type L2Expression } from "../../../shared/sensory/model";
import { L2_REACTIONS, type L2Reaction } from "../../../shared/coaching/reactions";
import { structuredOutput, conversationToolOutput, type ConversationTool } from "./service";
import { coachPromptTelemetry, type CoachPromptMessage } from "../../domains/coaching/prompts/stack";
import type { AiTextWorkload } from "../../domains/access/ai_model_policy";
import type { PhrasePackRequest } from "../../../shared/vocabulary/phrase_pack";
import { clampPhrasePackCount } from "../../../shared/vocabulary/phrase_pack";
import { normalizeTermLabel } from "../../../shared/vocabulary/labels";
import type { BaseMessageLike } from "@langchain/core/messages";
import { LEGACY_PHRASE_PACK_PROMPT, MAIN_CHAT_HARNESS_PROMPT } from "../../domains/coaching/prompts/general-conversation.prompt";

export const CONVERSATION_MOVES = [
  "react",
  "ask",
  "follow_thread",
  "tease",
  "opinion",
  "share",
  "callback",
  "celebrate",
  "comfort",
  "challenge",
  "teach",
  "help",
  "wrap_up",
] as const;

export type ConversationMove = (typeof CONVERSATION_MOVES)[number];

export const conversationReplySchema = z.object({
  move: z.object({
    kind: z.enum(CONVERSATION_MOVES).describe("The conversational move this reply makes. Decide it before writing."),
    note: z.string().max(200).describe("Private, one short line: why this move fits this moment. Never shown."),
  }).describe("Choose the move first, then write the bubbles to perform it."),
  bubbles: z.array(z.string().trim().min(1)).min(1).max(4).describe("What L2 sends, as chat bubbles in order. One bubble is often right, and a bubble can be a single word or emoji; split into 2-4 short bubbles when that is how a person would text this. Reference material the learner asked for stays in one bubble. A bubble longer than about three lines breaks lines between ideas, and two or more parallel items go one per line as a short \"- \" list. Never include JSON, phrase lists, or expression metadata."),
  expression: z.enum(L2_EXPRESSIONS).nullable().describe("A new visible L2 face expression, or null when the face should remain unchanged."),
  reaction: z.enum(L2_REACTIONS).nullable().describe("An emoji reaction on the learner's latest message, the way a friend reacts in a messaging app. Use it when the message earns a feeling: something funny, a real effort, news, a surprise. Null on most turns, and always null on practice answers you are correcting."),
  suggestions: z.array(z.string().trim().min(1).max(100)).min(2).max(4).nullable().describe("Optional 2-4 distinct short replies the learner can tap to send verbatim when choosing or authorizing a next action. Include a defer or change-direction option. Null for ordinary conversation, practice answers, or while gathering. Never include tool instructions, hidden actions, or claims on the learner's behalf."),
});

const generalConversationReplySchema = conversationReplySchema.extend({
  phrasePack: z.object({
    place: z.string().min(1).describe("The place or situation the learner named."),
    count: z.number().int().min(6).max(16).describe("How many phrases to gather."),
    label: z.string().min(1).max(24).describe("Short library label such as Gym or Restaurant."),
  }).nullable().describe("Set only after the learner clearly asked for language for a place and confirmed they want you to gather it. Otherwise null."),
  phrasePackOffer: z.object({ place: z.string(), count: z.number().int().min(6).max(16), label: z.string().max(24) }).nullable().describe("Set when this reply asks for confirmation to generate phrases. Reuse the exact label returned by lookup_phrase_pack. Not for practice or save questions."),
});

const examReplySchema = conversationReplySchema.extend({
  examVerdict: z.object({
    decision: z.enum(["continue", "passed", "not_yet"]).describe("continue while you need more evidence; passed or not_yet once you decide."),
    feedback: z.string().max(400).describe("When deciding: one or two sentences in English on what the learner showed and what is missing. Empty while continuing."),
  }).describe("Your exam decision for this turn. The bubbles must say the same thing."),
});

export type ExamVerdict = { decision: "continue" | "passed" | "not_yet"; feedback: string };

export type GeneralConversationReply = {
  content: string;
  bubbles?: string[];
  move?: { kind: ConversationMove; note: string };
  expression?: L2Expression;
  reaction?: L2Reaction;
  phrasePack?: PhrasePackRequest;
  phrasePackOffer?: PhrasePackRequest;
  suggestions?: string[];
  examVerdict?: ExamVerdict;
};

/** Adds the chat guidance for the tools in play (the Main Chat harness or the legacy phrase tools) to the system prompt. */
export function prepareConversationPrompt(messages: CoachPromptMessage[], harness: boolean): CoachPromptMessage[] {
  return messages.map((message): CoachPromptMessage => {
    if (message.role !== "system") return message;
    if (message.content.startsWith("THIS IS A CHAT\n")) {
      const guidance = harness ? MAIN_CHAT_HARNESS_PROMPT : LEGACY_PHRASE_PACK_PROMPT;
      return { ...message, content: `${message.content}\n\n${guidance}` };
    }
    if (harness && message.content.startsWith("PHRASES IN THIS TALK\n")) {
      return { ...message, content: message.content.replace(
        "Use save_phrase_pack only when the learner asks. Use the message ID and exact selected terms; pass null for terms to save the whole card.",
        "Direct the learner to the card's save control when they ask to save a legacy pack.",
      ) };
    }
    return message;
  });
}

export async function runGeneralConversationTurn(
  messages: CoachPromptMessage[],
  accessPlanKey?: string,
  workload: Extract<AiTextWorkload, "generalConversation" | "contextualCoach"> = "generalConversation",
  tools?: ConversationTool[],
  options: { exam?: boolean } = {},
): Promise<GeneralConversationReply> {
  if (options.exam) return await runExamTurn(messages, accessPlanKey);
  const harness = tools?.some(({ name }) => name === "offer");
  const prompt = prepareConversationPrompt(messages, Boolean(harness));
  const providerMessages: BaseMessageLike[] = prompt.map((message) => ({
    role: message.role,
    content: message.images?.length
      ? [
          { type: "text", text: message.content },
          ...message.images.map((image) => ({
            type: "image_url",
            image_url: { url: image.url, detail: image.detail ?? "auto" },
          })),
        ]
      : message.content,
  }));
  const providerTools = harness && tools ? tools.map((tool): ConversationTool => {
    const schema = z.strictObject({ request: tool.schema });
    return {
      ...tool, schema,
      execute: (input) => tool.execute(schema.parse(input).request),
    };
  }) : tools;
  const toolOptions = { model: workload, accessPlanKey, telemetryProperties: coachPromptTelemetry(prompt) };
  const response: z.infer<typeof conversationReplySchema> & Partial<z.infer<typeof generalConversationReplySchema>> = providerTools
    ? await conversationToolOutput(harness ? conversationReplySchema : generalConversationReplySchema, providerMessages, providerTools, toolOptions)
    : await structuredOutput(generalConversationReplySchema, providerMessages, {
        name: "chat_general_turn",
        model: workload,
        temperature: 0.78,
        maxTokens: workload === "generalConversation" ? 2_048 : 240,
        accessPlanKey,
        telemetryProperties: toolOptions.telemetryProperties,
      });
  const phrasePack = response.phrasePack
    ? {
        place: response.phrasePack.place.trim(),
        count: clampPhrasePackCount(response.phrasePack.count),
        label: normalizeTermLabel(response.phrasePack.label) ?? response.phrasePack.place.trim().slice(0, 24),
      }
    : undefined;
  const suggestions = [...new Set(response.suggestions ?? [])];
  const bubbles = response.bubbles.map(cleanBubble).filter(Boolean);
  return {
    content: bubbles.join("\n\n"),
    bubbles,
    move: response.move,
    suggestions: response.phrasePack || suggestions.length < 2 ? undefined : suggestions,
    phrasePackOffer: response.phrasePackOffer ?? undefined,
    expression: response.expression ?? undefined,
    reaction: response.reaction ?? undefined,
    phrasePack: phrasePack?.place ? phrasePack : undefined,
  };
}

/** L2 never texts with em dashes (models still slip one in now and then); a comma reads the same in chat. */
export function cleanBubble(bubble: string) {
  return bubble.trim().replace(/\s*\u2014\s*/gu, ", ").replace(/,\s*$/u, "").trim();
}

async function runExamTurn(messages: CoachPromptMessage[], accessPlanKey?: string): Promise<GeneralConversationReply> {
  const providerMessages: BaseMessageLike[] = messages.map((message) => ({ role: message.role, content: message.content }));
  const response = await structuredOutput(examReplySchema, providerMessages, {
    name: "chat_challenge_exam_turn",
    model: "generalConversation",
    temperature: 0.6,
    maxTokens: 2_048,
    accessPlanKey,
    telemetryProperties: coachPromptTelemetry(messages),
  });
  const bubbles = response.bubbles.map((bubble: string) => bubble.trim()).filter(Boolean);
  return {
    content: bubbles.join("\n\n"),
    bubbles,
    move: response.move,
    expression: response.expression ?? undefined,
    examVerdict: { decision: response.examVerdict.decision, feedback: response.examVerdict.feedback.trim() },
  };
}
