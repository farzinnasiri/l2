import { z } from "zod";

export const EXTERNAL_SPEAKING_RESULT_LIMIT = 128_000;

const externalConversationSchema = z.object({
  version: z.literal(1),
  sessionId: z.string().min(1).max(100),
  learningLanguage: z.string().min(1).max(80),
  transcriptComplete: z.boolean(),
  turns: z.array(z.object({
    speaker: z.enum(["learner", "l2"]),
    text: z.string().trim().min(1).max(4_000),
  })).min(2).max(200),
  conclusion: z.string().trim().min(1).max(2_000),
});

export type ExternalSpeakingConversation = z.infer<typeof externalConversationSchema>;

export function parseExternalSpeakingConversation(text: string): ExternalSpeakingConversation {
  if (text.length > EXTERNAL_SPEAKING_RESULT_LIMIT) {
    throw new Error("That result is too long. Ask your voice app for a conversation under 200 turns.");
  }
  const cleaned = text.trim().replace(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i, "$1");
  let value: unknown;
  try {
    value = JSON.parse(cleaned);
  } catch {
    throw new Error("Paste the complete result your voice app gave you, including the opening and closing braces.");
  }
  const parsed = externalConversationSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error("This result is missing part of the conversation. Ask your voice app to export it again using the format in the prompt.");
  }
  if (!parsed.data.turns.some((turn) => turn.speaker === "learner")
    || !parsed.data.turns.some((turn) => turn.speaker === "l2")) {
    throw new Error("The result needs both your words and L2’s replies.");
  }
  return parsed.data;
}
