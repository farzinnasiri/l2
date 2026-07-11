export const AI_MODELS = {
    chat: process.env.CHAT_MODEL || "gpt-5.4",
    content: process.env.CONTENT_MODEL || "gpt-5.4",
    fast: process.env.FAST_MODEL || "gpt-5.4-mini",
    roleplayScenario: process.env.ROLEPLAY_SCENARIO_MODEL || process.env.CHAT_MODEL || "gpt-5.4",
    roleplayPromptCompiler: process.env.ROLEPLAY_PROMPT_COMPILER_MODEL || "gpt-5.4",
    roleplayReviewer: process.env.ROLEPLAY_REVIEWER_MODEL || "gpt-5",
    readingPlanner: process.env.READING_PLANNER_MODEL || "gpt-5.4-mini",
    readingWriter: process.env.READING_WRITER_MODEL || "gpt-5.4",
    readingReviewer: process.env.READING_REVIEWER_MODEL || "gpt-5.5",
    readingStructurer: process.env.READING_STRUCTURER_MODEL || "gpt-5.4-mini",
    transcription: process.env.TRANSCRIPTION_MODEL || "gpt-4o-transcribe",
    tts: process.env.TTS_MODEL || "gpt-4o-mini-tts",
} as const;

export const OPENAI_TTS_VOICE_MAP: Record<string, string> = {
    "female-1": process.env.TTS_FEMALE_VOICE || "marin",
    "male-1": process.env.TTS_MALE_VOICE || "cedar",
};
