export const AI_MODELS = {
    chat: process.env.CHAT_MODEL || "gpt-5.4-mini",
    content: process.env.CONTENT_MODEL || "gpt-5.4",
    fast: process.env.FAST_MODEL || "gpt-5.4-mini",
    transcription: process.env.TRANSCRIPTION_MODEL || "gpt-4o-transcribe",
    tts: process.env.TTS_MODEL || "gpt-4o-mini-tts",
} as const;

export const OPENAI_TTS_VOICE_MAP: Record<string, string> = {
    "female-1": process.env.TTS_FEMALE_VOICE || "marin",
    "male-1": process.env.TTS_MALE_VOICE || "cedar",
};
