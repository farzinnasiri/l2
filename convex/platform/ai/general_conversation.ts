import { z } from "zod";
import { L2_EXPRESSIONS, type L2Expression } from "@/platform/sensory/model";
import { structuredOutput, conversationToolOutput, type ConversationTool } from "./service";
import { coachPromptTelemetry, type CoachPromptMessage } from "../../../src/domains/coaching/prompts/stack";
import type { AiTextWorkload } from "../../domains/access/ai_model_policy";
import type { PhrasePackRequest } from "../../../src/domains/vocabulary/phrase-pack";
import { clampPhrasePackCount } from "../../../src/domains/vocabulary/phrase-pack";
import { normalizeTermLabel } from "../../../src/domains/vocabulary/labels";
import type { BaseMessageLike } from "@langchain/core/messages";
import { LEGACY_PHRASE_PACK_PROMPT, MAIN_CHAT_HARNESS_PROMPT } from "../../../src/domains/coaching/prompts/general-conversation.prompt";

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

const conversationReplySchema = z.object({
  catchUpProgress: z.object({
    meaningful: z.boolean().describe("Whether the current learner message meaningfully communicates their day in the Learning Language."),
    independent: z.boolean().describe("Whether the learner contributed their own meaning rather than copying your wording."),
    requestRecap: z.boolean().describe("Whether this reply asks the learner to bring their day together in their own words."),
    complete: z.boolean().describe("Whether the learner has now given a clear recap after you asked for one, suitable for their level."),
    observation: z.string().max(500).describe("A short note about what the learner told you, or empty if unfinished."),
  }).nullable().describe("Only for an explicitly active Catch-up Journey conversation. Otherwise null."),
  move: z.object({
    kind: z.enum(CONVERSATION_MOVES).describe("The conversational move this reply makes. Decide it before writing."),
    note: z.string().max(200).describe("Private, one short line: why this move fits this moment. Never shown."),
  }).describe("Choose the move first, then write the bubbles to perform it."),
  bubbles: z.array(z.string().trim().min(1)).min(1).max(4).describe("What L2 sends, as chat bubbles in order. One bubble is often right, and a bubble can be a single word or emoji; split into 2-4 short bubbles when that is how a person would text this. Reference material the learner asked for stays in one bubble. Never include JSON, phrase lists, or expression metadata."),
  expression: z.enum(L2_EXPRESSIONS).nullable().describe("A new visible L2 face expression, or null when the face should remain unchanged."),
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

export type GeneralConversationReply = {
  /** All bubbles joined, for flows that store one message. */
  content: string;
  bubbles?: string[];
  move?: { kind: ConversationMove; note: string };
  catchUpProgress?: import("../../../src/domains/learning-plan/catch-up").CatchUpProgress;
  expression?: L2Expression;
  phrasePack?: PhrasePackRequest;
  phrasePackOffer?: PhrasePackRequest;
  suggestions?: string[];
};

export async function runGeneralConversationTurn(
  messages: CoachPromptMessage[],
  accessPlanKey?: string,
  workload: Extract<AiTextWorkload, "generalConversation" | "contextualCoach"> = "generalConversation",
  tools?: ConversationTool[],
): Promise<GeneralConversationReply> {
  const harness = tools?.some(({ name }) => name === "offer");
  const prompt = messages.map((message): CoachPromptMessage => {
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
  // Responses requires a JSON object at the root. Keep each closed union under
  // request on the wire while executors receive the original domain input.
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
        // The completion budget includes reasoning as well as the short reply.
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
  const bubbles = response.bubbles.map((bubble: string) => bubble.trim()).filter(Boolean);
  return {
    content: bubbles.join("\n\n"),
    bubbles,
    move: response.move,
    catchUpProgress: response.catchUpProgress ?? undefined,
    suggestions: response.phrasePack || suggestions.length < 2 ? undefined : suggestions,
    phrasePackOffer: response.phrasePackOffer ?? undefined,
    expression: response.expression ?? undefined,
    phrasePack: phrasePack?.place ? phrasePack : undefined,
  };
}
