// =============================================================================
// CONTENT PIPELINE CONFIGURATION - Single Source of Truth
// =============================================================================
// All configurable behavior for "Graded Realism" content generation.
// This controls HOW content is generated, not WHAT is generated (that's feed.ts).

// =============================================================================
// MEDIUMS - The "artifact" formats content can take
// =============================================================================

export type MediumFormat = "chat" | "post" | "email" | "spoken" | "handwritten" | "article";

export interface MediumConfig {
    label: string;
    maxWords: number;
    format: MediumFormat;
    description: string;
}

export const MEDIUMS: Record<string, MediumConfig> = {
    whatsapp: {
        label: "WhatsApp Message",
        maxWords: 40,
        format: "chat",
        description: "Casual chat between friends or colleagues",
    },
    work_chat: {
        label: "Work Chat",
        maxWords: 60,
        format: "chat",
        description: "Work-related direct message, slightly more formal",
    },
    tweet: {
        label: "Tweet",
        maxWords: 35,
        format: "post",
        description: "Public social media post, punchy and opinionated",
    },
    email_snippet: {
        label: "Email Snippet",
        maxWords: 80,
        format: "email",
        description: "Professional or semi-formal email excerpt",
    },
    voice_note_transcript: {
        label: "Voice Note",
        maxWords: 50,
        format: "spoken",
        description: "Transcribed voice message with natural speech patterns",
    },
    fridge_note: {
        label: "Note on Fridge",
        maxWords: 25,
        format: "handwritten",
        description: "Quick handwritten note for household members",
    },
    blog_post: {
        label: "Short Blog Post",
        maxWords: 200,
        format: "article",
        description: "Deep dives, contrarian takes, interesting lesser-known facts",
    },
} as const;

export type MediumKey = keyof typeof MEDIUMS;

// =============================================================================
// SPEECH ACTS - The "conflict" or social move in the content
// =============================================================================

export interface SpeechActConfig {
    id: string;
    label: string;
    description: string;
    exampleHook: string; // Example English "hook" for this act
}

export const SPEECH_ACTS: SpeechActConfig[] = [
    { id: "apology", label: "Apology", description: "Saying sorry, making excuses", exampleHook: "How to apologize without losing face" },
    { id: "request", label: "Request", description: "Asking for a favor or help", exampleHook: "The art of asking without begging" },
    { id: "complaint", label: "Complaint", description: "Expressing dissatisfaction subtly", exampleHook: "Complaining like a local (not a tourist)" },
    { id: "excuse", label: "Excuse", description: "Explaining tardiness or absence", exampleHook: "Blame the traffic, not yourself" },
    { id: "invitation", label: "Invitation", description: "Inviting someone casually", exampleHook: "The 'non-invitation' invitation" },
    { id: "refusal", label: "Refusal", description: "Politely declining something", exampleHook: "Saying no without saying no" },
    { id: "compliment", label: "Compliment", description: "Praising someone authentically", exampleHook: "Compliments that don't sound fake" },
    { id: "gossip", label: "Gossip", description: "Sharing news about others", exampleHook: "The fine line between gossip and news" },
    { id: "small_talk", label: "Small Talk", description: "Weather, weekend plans, etc.", exampleHook: "Filling silence like a native" },
    { id: "urgent_update", label: "Urgent Update", description: "Quick status or emergency", exampleHook: "When 'running late' isn't enough" },
    { id: "opinion_take", label: "Opinion/Take", description: "Sharing a viewpoint or hot take", exampleHook: "How to sound thoughtful, not preachy" },
    { id: "explanation", label: "Explanation", description: "Breaking down a concept", exampleHook: "Making the complex sound simple" },
];

// =============================================================================
// GRIME MATRIX - Linguistic constraints by proficiency level
// =============================================================================

export interface GrimeConstraints {
    level: number;
    fillersAllowed: string[];
    maxFillers: number;
    grammarNotes: string;
    typosAllowed: boolean;
    sentenceStructure: string;
    exampleBad: string; // "Textbook" example to avoid
    exampleGood: string; // Natural example to emulate
}

// Italian-specific grime constraints (expand for other languages later)
export const GRIME_MATRIX: Record<number, GrimeConstraints> = {
    1: {
        level: 1,
        fillersAllowed: ["Beh", "Allora"],
        maxFillers: 1,
        grammarNotes: "Present tense only. No subjunctive. No passato prossimo.",
        typosAllowed: false,
        sentenceStructure: "SVO (Subject-Verb-Object). Simple declaratives. 'Io vado a casa.'",
        exampleBad: "I am leaving the office now. Goodbye.",
        exampleGood: "Ciao! Vado eh? A domani!",
    },
    2: {
        level: 2,
        fillersAllowed: ["Beh", "Allora", "Senti"],
        maxFillers: 1,
        grammarNotes: "Present tense. Simple questions. Basic greetings.",
        typosAllowed: false,
        sentenceStructure: "SVO with simple coordination (e, ma, o). 'Vado ma torno presto.'",
        exampleBad: "Hello, how are you doing today? I am fine, thank you.",
        exampleGood: "Ehi, tutto bene? Senti, dopo ci vediamo?",
    },
    3: {
        level: 3,
        fillersAllowed: ["Beh", "Allora", "Senti", "Cioè", "Insomma"],
        maxFillers: 2,
        grammarNotes: "Past tenses allowed (passato prossimo). Basic conditionals (vorrei).",
        typosAllowed: false,
        sentenceStructure: "Coordinated clauses. 'Sono andato ma non c'era nessuno.'",
        exampleBad: "Yesterday I went to the store because I needed milk.",
        exampleGood: "Ieri sono passato al super ma... niente latte, vabbè.",
    },
    4: {
        level: 4,
        fillersAllowed: ["Cioè", "Insomma", "Vabbè", "Dai", "Sai"],
        maxFillers: 2,
        grammarNotes: "Imperfetto allowed. Future tense. More conditionals.",
        typosAllowed: false,
        sentenceStructure: "Subordinate clauses allowed. 'Quando arrivo, ti chiamo.'",
        exampleBad: "If you have time tomorrow, we could perhaps meet for coffee.",
        exampleGood: "Dai, domani un caffè? Fammi sapere quando sei libero.",
    },
    5: {
        level: 5,
        fillersAllowed: ["Mica", "Anzi", "Boh", "Mah", "Figurati", "Macché"],
        maxFillers: 3,
        grammarNotes: "Full complexity. Subjunctive allowed. Colloquial contractions.",
        typosAllowed: true,
        sentenceStructure: "Fragments, run-ons, interruptions allowed. Natural speech.",
        exampleBad: "I do not think that this is a good idea, perhaps we should reconsider.",
        exampleGood: "Mah, non so mica se... cioè, boh, vediamo.",
    },
    6: {
        level: 6,
        fillersAllowed: ["Mica", "Anzi", "Boh", "Mah", "Figurati", "Macché", "Tipo", "Roba"],
        maxFillers: 4,
        grammarNotes: "Native-level. Slang, idioms, cultural shorthand. Intentional grammar 'errors' (spoken style).",
        typosAllowed: true,
        sentenceStructure: "Anything goes. Mimic native texting/speaking patterns.",
        exampleBad: "I would like to express my gratitude for your assistance.",
        exampleGood: "Grazie mille, sei un mito! Ti devo un caffè 🙏",
    },
};

// =============================================================================
// DOMAIN-TO-MEDIUM MAPPING - Which artifacts suit which domains
// =============================================================================

export const DOMAIN_TO_MEDIUM_MAP: Record<string, MediumKey[]> = {
    // Core domains
    food_dining: ["whatsapp", "voice_note_transcript", "fridge_note"],
    work_office: ["work_chat", "email_snippet"],
    tech_software: ["work_chat", "tweet"],
    social_life: ["whatsapp", "voice_note_transcript", "tweet"],
    travel_nav: ["whatsapp", "voice_note_transcript"],
    news_events: ["tweet", "blog_post"],
    // Advanced domains
    psychology: ["blog_post", "tweet"],
    history: ["blog_post"],
    philosophy: ["blog_post", "tweet"],
    science: ["blog_post", "email_snippet"],
};

// =============================================================================
// PERSONA-TO-SPEECH-ACT BIAS - Which speech acts suit which persona
// =============================================================================

export const PERSONA_SPEECH_ACT_BIAS: Record<number, string[]> = {
    1: ["gossip", "small_talk", "complaint", "refusal"], // The Insider
    2: ["explanation", "opinion_take", "urgent_update"], // The Journalist
    3: ["opinion_take", "explanation", "compliment"], // The Thinker
    4: ["urgent_update", "request", "invitation"], // The Catalyst
    5: ["small_talk", "invitation", "gossip", "compliment"], // The Tourguide
};

// =============================================================================
// SYSTEM PROMPT - The "Scriptwriter" persona for LLM
// =============================================================================

export const CONTENT_SYSTEM_PROMPT = `You are an expert Scriptwriter and Sociolinguist specializing in "Realism" for language learners.
Your goal is to generate text that feels like a raw digital artifact (tweet, chat, email, blog post), NOT a textbook story.

RULES FOR REALISM:
1. NO textbook introductions ("Hello, how are you?"). Start in the middle of the action.
2. NO perfect grammar (unless Persona is "The Journalist"). Use fragments when natural.
3. INJECT "Linguistic Grime" based on the provided Grime Level constraints.
4. Match the MEDIUM format exactly (chat = short bursts, blog = paragraphs with flow).
5. The HOOK must be in English and explain the "Social Move" the learner will observe.
6. STEALABLES are 2-3 phrases that make this sound native (fillers, connectors, idioms).

You write content that is "Authentically Messy" but "Strategically Comprehensible."`;
