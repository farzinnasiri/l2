"use node";

import { Speed } from "../audio/model";
import { SPECIALIZED_AI_MODELS, TTS_VOICES } from "./models";

const OPENROUTER_SPEECH_URL = "https://openrouter.ai/api/v1/audio/speech";

const PACE: Record<Speed, string> = {
  [Speed.Slow]: "Speak slowly and clearly, with a short pause between phrases, as for a learner.",
  [Speed.Normal]: "Speak at a calm, natural pace.",
  [Speed.Fast]: "Speak at a brisk, natural native pace.",
};

type SpeechOptions = {
  voiceId: string;
  speed?: Speed;
  instructions?: string;
};

export async function generateSpeechAudio(text: string, speed: Speed, voiceId: string, language: string) {
  const pcm = await speak(text, "pcm", {
    voiceId,
    speed,
    instructions: `Use natural, native ${language} pronunciation. Do not name punctuation marks aloud.`,
  });
  return Buffer.from(pcm).toString("base64");
}

export async function generateSpeechWav(text: string, options: SpeechOptions) {
  return await speak(text, "wav", options);
}

async function speak(text: string, format: "pcm" | "wav", options: SpeechOptions) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is missing from the Convex environment.");
  const response = await fetch(OPENROUTER_SPEECH_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: SPECIALIZED_AI_MODELS.speech,
      input: text,
      voice: TTS_VOICES[options.voiceId] || TTS_VOICES["female-1"],
      response_format: format,
      instructions: [
        "Read the text aloud exactly as written, word for word.",
        PACE[options.speed ?? Speed.Normal],
        options.instructions,
      ]
        .filter(Boolean)
        .join(" "),
    }),
  });
  if (!response.ok) {
    throw new Error(`Speech generation failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
  }
  const audio = new Uint8Array(await response.arrayBuffer());
  if (!audio.byteLength) throw new Error("Speech audio was empty");
  return audio;
}
