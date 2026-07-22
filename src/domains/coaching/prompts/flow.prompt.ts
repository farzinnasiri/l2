import type { CoachFlowContext } from "../model-runtime";
import type { ReadingLabSession } from "@/domains/reading/model";

function readingText(session: ReadingLabSession) {
  return (session.paragraphs ?? [])
    .map((paragraph) => {
      const source = paragraph.sentences.map((sentence) => sentence.text).join(" ");
      const translations = paragraph.sentences
        .map((sentence) => `${sentence.index}. ${sentence.translation}`)
        .join("\n");
      return `Paragraph ${paragraph.index}
Source: ${source}
Translations:
${translations}`;
    })
    .join("\n\n");
}

function buildReadingLabPrompt(session: ReadingLabSession) {
  const request = session.request;
  const scenario = session.scenario;

  return `FLOW: READING LAB

The user is working through one specific reading. Treat the reading as shared context.

Rules:
- Do not generate a new reading unless the user explicitly asks.
- If the user asks about meaning, grammar, tone, or a highlighted phrase, answer using this reading.
- If the user answers a comprehension question, respond like a coach: confirm what is right, repair what is wrong, then give one next step.
- If useful, ask the user to summarize, react, infer tone, or reuse a phrase.
- Keep the answer short. The reading itself is already on screen.

Reading metadata:
Title: ${session.title ?? "Untitled reading"}
Topic: ${session.topic ?? request.topic}
Format: ${request.format}
Length: ${request.length}
Difficulty: ${request.difficulty}
Language: ${request.language}
Angle: ${scenario?.angle ?? "not specified"}
Tone: ${scenario?.tone ?? "not specified"}

Reading:
${readingText(session)}`;
}

export function buildFlowPrompt(flow: CoachFlowContext) {
  if (flow.kind === "reading_lab") {
    return buildReadingLabPrompt(flow.session);
  }

  return `FLOW: GENERAL CONVERSATION

The user is in an open conversation with L2.
Keep the exchange conversational, useful, and practice-oriented.`;
}
