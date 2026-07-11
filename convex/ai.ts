"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import {
  generateMeaningSuggestions,
  getContextAwareMeaning,
  textOutput,
  translateText,
  transcribeAudio,
  generateSpeechAudio,
} from "../src/lib/ai-service";
import { Speed } from "../src/types";
import { boundedText, requireAiAccess } from "./lib/aiAccess";

export const translate = action({
  args: {
    term: v.string(),
    contextPhrase: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAiAccess(ctx, "translation", 200);
    return await translateText(boundedText(args.term, "Term", 300), args.contextPhrase?.slice(0, 1200));
  },
});

export const generateMeanings = action({
  args: {
    term: v.string(),
    language: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAiAccess(ctx, "meaning", 100);
    return await generateMeaningSuggestions(boundedText(args.term, "Term", 300), boundedText(args.language, "Language", 40));
  },
});

export const getTermMeaning = action({
  args: {
    term: v.string(),
    contextSentence: v.string(),
    language: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAiAccess(ctx, "meaning", 100);
    return await getContextAwareMeaning(
      boundedText(args.term, "Term", 300),
      boundedText(args.contextSentence, "Context", 1600),
      boundedText(args.language, "Language", 40),
    );
  },
});

export const translateChatText = action({
  args: {
    text: v.string(),
    language: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAiAccess(ctx, "translation", 200);
    const text = boundedText(args.text, "Text", 4000);
    const language = boundedText(args.language, "Language", 40);
    const prompt = `
Translate the following ${language} text into English.
Provide only the translation, nothing else.

Text: "${text}"
`.trim();

    const result = await textOutput([{ role: "user", content: prompt }], {
      model: "fast",
      temperature: 0.2,
    });
    if (!result) throw new Error("No translation response from AI");
    return result.trim();
  },
});

export const transcribe = action({
  args: {
    base64Audio: v.string(),
    mimeType: v.string(),
    language: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAiAccess(ctx, "transcription", 100);
    if (args.base64Audio.length > 15_000_000) throw new Error("Audio is too large");
    return await transcribeAudio(args.base64Audio, args.mimeType, args.language);
  },
});

export const generateSpeech = action({
  args: {
    text: v.string(),
    speed: v.union(v.literal("slow"), v.literal("normal"), v.literal("fast")),
    voiceId: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAiAccess(ctx, "speech", 300);
    if (!args.text.trim()) {
      throw new Error("Text cannot be empty");
    }
    return await generateSpeechAudio(args.text, args.speed as Speed, args.voiceId);
  },
});
