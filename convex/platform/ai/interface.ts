"use node";

import { v } from "convex/values";
import { z } from "zod";
import { action } from "../../_generated/server";
import {
  generateMeaningSuggestions,
  structuredOutput,
  getContextAwareMeaning,
  textOutput,
  translateText,
  transcribeAudio,
} from "./service";
import { generateSpeechAudio } from "./speech";
import { Speed } from "../audio/model";
import { boundedText, requireAiAccess } from "./access";
import { sentenceLines, withoutEchoedQuotes } from "./plain_text";
import { translatedLinesValidator } from "../../schemaValidators";
import { createConvexWideEvent, scheduleWideEvent } from "../observability/wide_events";
import { withL2AiTrace } from "../observability/ai_telemetry";
import { LANGUAGES } from "../../../shared/learning-profile/languages";

const translate = action({
  args: {
    term: v.string(),
    contextPhrase: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "translation", 200);
    return await withL2AiTrace(ctx, {
      actorId: String(profile._id),
      feature: "translation",
    }, async () => await translateText(
      boundedText(args.term, "Term", 300),
      args.contextPhrase?.slice(0, 1200),
      profile.accessPlanKey,
    ));
  },
});

const generateMeanings = action({
  args: {
    term: v.string(),
  },
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "meaning", 100);
    return await withL2AiTrace(ctx, {
      actorId: String(profile._id),
      feature: "term_meanings",
    }, async () => await generateMeaningSuggestions(
      boundedText(args.term, "Term", 300),
      LANGUAGES[profile.learningLanguage].label,
      profile.accessPlanKey,
    ));
  },
});

const getTermMeaning = action({
  args: {
    term: v.string(),
    contextSentence: v.string(),
  },
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "meaning", 100);
    return await withL2AiTrace(ctx, {
      actorId: String(profile._id),
      feature: "term_meaning",
    }, async () => await getContextAwareMeaning(
      boundedText(args.term, "Term", 300),
      boundedText(args.contextSentence, "Context", 1600),
      LANGUAGES[profile.learningLanguage].label,
      profile.accessPlanKey,
    ));
  },
});

const translateCoachText = action({
  args: {
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "translation", 200);
    const text = boundedText(args.text, "Text", 4000);
    const language = LANGUAGES[profile.learningLanguage].label;
    const prompt = `
If the following text is in English, translate it into natural ${language}. Otherwise translate it into English.
Keep its Markdown formatting, such as bold, italics, lists and line breaks, on the matching words.
Provide only the translation, without surrounding quotation marks, nothing else.

Text: "${text}"
`.trim();

    const result = await withL2AiTrace(ctx, {
      actorId: String(profile._id),
      feature: "chat_translation",
    }, async () => await textOutput([{ role: "user", content: prompt }], {
      name: "translate_chat_text",
      model: "translation",
      temperature: 0.2,
      accessPlanKey: profile.accessPlanKey,
    }));
    if (!result) throw new Error("No translation response from AI");
    return withoutEchoedQuotes(result, text);
  },
});

const translateLines = action({
  args: { text: v.string() },
  returns: translatedLinesValidator,
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "translation", 200);
    const lines = sentenceLines(boundedText(args.text, "Text", 4000));
    const language = LANGUAGES[profile.learningLanguage].label;
    const { translations } = await withL2AiTrace(ctx, {
      actorId: String(profile._id),
      feature: "chat_translation",
    }, async () => await structuredOutput(
      z.object({ translations: z.array(z.string()).length(lines.length) }),
      `Translate each numbered line of one message. Lines in English go into natural ${language}; every other line goes into natural English.
Read the message as a whole, but return exactly one translation for each line, in order, without its number. Keep **bold** on the matching words.

${lines.map((line, index) => `${index + 1}. ${line}`).join("\n")}`,
      { name: "translate_chat_lines", model: "translation", temperature: 0.2, accessPlanKey: profile.accessPlanKey },
    ));
    return lines.map((text, index) => ({ text, translation: translations[index]!.trim() }));
  },
});

const transcribe = action({
  args: {
    base64Audio: v.string(),
    mimeType: v.string(),
  },
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "transcription", 100);
    const event = createConvexWideEvent("transcription_request")
      .setUser(String(profile._id))
      .set("audio.mime_type", args.mimeType)
      .set("audio.language", LANGUAGES[profile.learningLanguage].label)
      .set("audio.encoded_bytes", args.base64Audio.length)
      .startTiming("total");
    try {
      if (args.base64Audio.length > 15_000_000) throw new Error("Audio is too large");
      const result = await transcribeAudio(
        args.base64Audio,
        args.mimeType,
        LANGUAGES[profile.learningLanguage].label,
      );
      event.endTiming("total").set("transcription.character_count", result.length).success();
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Transcription failed");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

const generateSpeech = action({
  args: {
    text: v.string(),
    speed: v.union(v.literal("slow"), v.literal("normal"), v.literal("fast")),
    voiceId: v.string(),
    language: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const profile = await requireAiAccess(ctx, "speech", 300);
    if (!args.text.trim()) {
      throw new Error("Text cannot be empty");
    }
    const language = args.language?.trim() || LANGUAGES[profile.learningLanguage].label;
    return await generateSpeechAudio(args.text, args.speed as Speed, args.voiceId, language);
  },
});

export {
  translate,
  generateMeanings,
  getTermMeaning,
  translateCoachText,
  translateLines,
  transcribe,
  generateSpeech,
};
