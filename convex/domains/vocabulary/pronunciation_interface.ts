"use node";

import { ConvexError, v } from "convex/values";
import { z } from "zod";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { isShortPronunciationTarget, MAX_PRONUNCIATION_SECONDS, PRONUNCIATION_SAMPLE_RATE } from "../../../shared/audio/pronunciation";
import { OPENAI_AUDIO_SAMPLE_RATE } from "../../../shared/audio/encoding";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { requireAiAccess } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { pronunciationPracticeEnabled } from "../../platform/features";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { pronunciationPrompt } from "./prompts/pronunciation.prompt";
import type { ActionCtx } from "../../_generated/server";
import { generateReferencePcm } from "../../platform/ai/speech";
import { TTS_VOICES } from "../../platform/ai/models";
import { acousticAssessor } from "./pronunciation/acoustic";
import type { PronunciationAudio, PronunciationAssessor } from "./pronunciation/assessor";
import { decodePcm } from "./pronunciation/signal";

/** The engine behind Say it. Swap this for another PronunciationAssessor to change how takes are scored. */
const assessor: PronunciationAssessor = acousticAssessor;

/** Native voices the engine calibrates against, besides the one the learner heard. */
const REFERENCE_VOICES = ["Kore", "Charon", "Aoede", "Puck"];
const OTHER_REFERENCES = 2;

export const phonetics = action({
  args: { learningProfileId: v.id("learningProfiles"), term: v.string(), format: v.optional(v.literal("respelling")) },
  handler: async (ctx, { learningProfileId, term, format }) => {
    if (!pronunciationPracticeEnabled()) throw new ConvexError("Pronunciation practice is off.");
    if (!isShortPronunciationTarget(term)) throw new ConvexError("Use one sound, word, or short phrase.");
    const profile = await requireAiAccess(ctx, "pronunciation_phonetics", 40, learningProfileId);
    return await withL2AiTrace(ctx, { actorId: String(profile._id), feature: "pronunciation_phonetics" }, async () => {
      const { pronunciation } = await structuredOutput(z.object({ pronunciation: z.string().nullable() }),
        pronunciationPrompt(term.trim(), LANGUAGES[profile.learningLanguage].label, format ?? "ipa"), {
          name: "pronunciation_phonetics", model: "translation", temperature: 0, accessPlanKey: profile.accessPlanKey,
          maxTokens: 300, timeoutMs: 8_000, maxRetries: 0,
        });
      const guide = pronunciation?.trim().slice(0, 180);
      if (format === "respelling") return guide && /^[A-Za-z]+(?:[- ][A-Za-z]+)*$/.test(guide) ? guide : null;
      return guide?.replace(/^\/|\/$/g, "") || null;
    });
  },
});

function validAudio(pcm: ArrayBuffer, rate: number) {
  return pcm.byteLength > 0 && pcm.byteLength % 2 === 0 && pcm.byteLength <= rate * MAX_PRONUNCIATION_SECONDS * 2;
}

/** Other native readings of the text, generated once per text, voice and language and kept in storage. */
async function otherReferences(ctx: ActionCtx, text: string, voiceId: string, language: string): Promise<PronunciationAudio[]> {
  const heard = TTS_VOICES[voiceId] ?? TTS_VOICES["female-1"];
  const voices = REFERENCE_VOICES.filter((voice) => voice !== heard).slice(0, OTHER_REFERENCES);
  return await Promise.all(voices.map(async (voice) => {
    const key = `v1|${language}|${voice}|${text}`;
    const stored = await ctx.runQuery(internal.domains.vocabulary.pronunciation_references.get, { key });
    const blob = stored && await ctx.storage.get(stored);
    let pcm = blob ? await blob.arrayBuffer() : null;
    if (!pcm) {
      const generated = await generateReferencePcm(text, voice, language);
      pcm = generated.buffer.slice(generated.byteOffset, generated.byteOffset + generated.byteLength) as ArrayBuffer;
      const storageId = await ctx.storage.store(new Blob([pcm], { type: "application/octet-stream" }));
      await ctx.runMutation(internal.domains.vocabulary.pronunciation_references.save, { key, storageId });
    }
    return { samples: decodePcm(pcm), sampleRate: OPENAI_AUDIO_SAMPLE_RATE };
  }));
}

/**
 * Scores one take of a word or short phrase against the example the learner just heard (`reference`, raw
 * 24 kHz PCM in the voice `voiceId`). Takes are never stored.
 */
export const assess = action({
  args: {
    learningProfileId: v.id("learningProfiles"),
    text: v.string(),
    voiceId: v.string(),
    reference: v.bytes(),
    attempt: v.bytes(),
  },
  handler: async (ctx, { learningProfileId, text, voiceId, reference, attempt }) => {
    if (!pronunciationPracticeEnabled()) throw new ConvexError("Pronunciation practice is off.");
    const target = text.trim();
    if (!isShortPronunciationTarget(target)) throw new ConvexError("Use one sound, word, or short phrase.");
    if (!validAudio(reference, OPENAI_AUDIO_SAMPLE_RATE) || !validAudio(attempt, PRONUNCIATION_SAMPLE_RATE)) {
      throw new ConvexError("Use a recording up to eight seconds long.");
    }
    const profile = await requireAiAccess(ctx, "pronunciation_assessment", 400, learningProfileId);
    const language = LANGUAGES[profile.learningLanguage].label;
    const event = createConvexWideEvent("pronunciation_assessment").setUser(String(profile._id))
      .set("language.target", profile.learningLanguage).set("pronunciation.engine", assessor.engine)
      .startTiming("assessment");
    try {
      const result = await assessor.assess({
        text: target,
        language: profile.learningLanguage,
        reference: { samples: decodePcm(reference), sampleRate: OPENAI_AUDIO_SAMPLE_RATE },
        attempt: { samples: decodePcm(attempt), sampleRate: PRONUNCIATION_SAMPLE_RATE },
        otherReferences: () => otherReferences(ctx, target, voiceId, language),
      });
      if (result.status === "assessed") {
        event.set("pronunciation.result", "assessed").set("pronunciation.score", result.score)
          .set("pronunciation.parts", result.parts.length).set("pronunciation.tip", result.tip?.kind ?? "none");
      } else {
        event.set("pronunciation.result", "retry").set("pronunciation.issue", result.issue);
      }
      await scheduleWideEvent(ctx, event.endTiming("assessment").success());
      return result;
    } catch (error) {
      await scheduleWideEvent(ctx, event.endTiming("assessment").failure("Pronunciation assessment failed"));
      throw error;
    }
  },
});
