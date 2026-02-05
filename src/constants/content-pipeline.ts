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
        label: "Short Essay / Blog Post",
        maxWords: 320,
        format: "article",
        description: "Narrative or reflective writing with a clear arc",
    },
} as const;

export type MediumKey = keyof typeof MEDIUMS;

// =============================================================================
// NARRATOR MODES - Who is speaking and how the voice is framed
// =============================================================================

export interface NarratorModeConfig {
    id: string;
    label: string;
    instruction: string;
    minLevel: number;
    maxLevel?: number;
    preferredFormats: MediumFormat[];
}

export const NARRATOR_MODES: NarratorModeConfig[] = [
    {
        id: "monologue",
        label: "Single Speaker",
        instruction: "Single speaker voice. Feels like one person talking to you or thinking out loud.",
        minLevel: 1,
        preferredFormats: ["spoken", "post", "article", "email"],
    },
    {
        id: "dialogue_duo",
        label: "Two-Speaker Dialogue",
        instruction: "Two speakers in a quick exchange. Use clear speaker labels (e.g., A:/B: or names).",
        minLevel: 1,
        preferredFormats: ["chat", "spoken"],
    },
    {
        id: "overheard",
        label: "Overheard Snippet",
        instruction: "Feels like a snippet of conversation overheard in public. Short, vivid, incomplete context.",
        minLevel: 2,
        preferredFormats: ["chat", "spoken", "post"],
    },
    {
        id: "third_person",
        label: "Third-Person Scene",
        instruction: "Short third-person scene with a simple action and reaction.",
        minLevel: 3,
        preferredFormats: ["article", "post"],
    },
    {
        id: "multi_voice",
        label: "Multi-Voice Thread",
        instruction: "Three speakers, rapid back-and-forth. Keep voices distinct and short.",
        minLevel: 5,
        preferredFormats: ["chat", "post"],
    },
];

// =============================================================================
// CONTENT FORMS - Structural patterns independent of channel/medium
// =============================================================================

export interface ContentFormConfig {
    id: string;
    label: string;
    instruction: string;
    structureHint: string;
    minLevel: number;
    maxLevel?: number;
    preferredFormats: MediumFormat[];
    lengthTiers: string[];
}

export const CONTENT_FORMS: ContentFormConfig[] = [
    {
        id: "micro_rant",
        label: "Micro Rant",
        instruction: "A short, punchy complaint with a clear trigger.",
        structureHint: "Trigger -> frustration -> quick punchline.",
        minLevel: 1,
        preferredFormats: ["chat", "post", "spoken"],
        lengthTiers: ["very_short", "short"],
    },
    {
        id: "practical_tip",
        label: "Practical Tip",
        instruction: "A useful tip or workaround from daily life.",
        structureHint: "Problem -> tip -> why it helps.",
        minLevel: 1,
        preferredFormats: ["chat", "post", "spoken", "email"],
        lengthTiers: ["short", "medium"],
    },
    {
        id: "dialogue_snip",
        label: "Dialogue Snip",
        instruction: "A tiny exchange that reveals mood or conflict.",
        structureHint: "2-4 turns, each short and natural.",
        minLevel: 1,
        preferredFormats: ["chat", "spoken"],
        lengthTiers: ["very_short", "short", "medium"],
    },
    {
        id: "anecdote",
        label: "Personal Anecdote",
        instruction: "A short personal moment with a small twist.",
        structureHint: "Setup -> small surprise -> reaction.",
        minLevel: 2,
        preferredFormats: ["spoken", "post", "article"],
        lengthTiers: ["short", "medium", "long"],
    },
    {
        id: "mini_story",
        label: "Mini Story",
        instruction: "A compact story with a clear beat change.",
        structureHint: "Hook -> event -> turn -> closing beat.",
        minLevel: 2,
        preferredFormats: ["article", "post"],
        lengthTiers: ["medium", "long", "story"],
    },
    {
        id: "listicle",
        label: "Quick List",
        instruction: "A short list of 2-4 items with a light intro.",
        structureHint: "Intro line -> list items -> closing line.",
        minLevel: 2,
        preferredFormats: ["post", "article", "email"],
        lengthTiers: ["short", "medium"],
    },
    {
        id: "confessional",
        label: "Confessional",
        instruction: "Admit a small mistake or insecurity.",
        structureHint: "Confess -> explain -> self-aware note.",
        minLevel: 3,
        preferredFormats: ["post", "article", "spoken"],
        lengthTiers: ["medium", "long"],
    },
    {
        id: "mini_debate",
        label: "Mini Debate",
        instruction: "Present two sides briefly, then pick a side.",
        structureHint: "Side A -> Side B -> verdict.",
        minLevel: 4,
        preferredFormats: ["post", "article"],
        lengthTiers: ["medium", "long", "story"],
    },
];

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
// ENTROPY CONFIGURATION - Controlled randomness for content variety
// =============================================================================

export const ENTROPY_CONFIG = {
    /** Probability of picking an adjacent topic instead of user's domains */
    explorationRate: 0.2,

    /** Word count variance (+/- this percentage) */
    lengthVariance: 0.2,

    /** Probability of picking a tone outside persona preference */
    wildcardToneRate: 0.3,

    /** Probability of picking a take outside persona preference */
    wildcardTakeRate: 0.25,

    /** Probability of injecting a number context when topic supports it */
    numberInjectionRate: 0.4,
};

// =============================================================================
// ANGLE DIRECTIVES - How to approach any topic (meta-level creative constraints)
// =============================================================================

export interface AngleDirective {
    id: string;
    label: string;
    instruction: string;
}

export const ANGLE_DIRECTIVES: AngleDirective[] = [
    { id: "zoom_micro", label: "Micro Focus", instruction: "Focus on one tiny, overlooked detail within the topic" },
    { id: "zoom_macro", label: "Big Picture", instruction: "Pull back to show the systemic or societal view" },
    { id: "compare", label: "Comparison", instruction: "Juxtapose two related things, highlighting differences" },
    { id: "origin_story", label: "Origin Story", instruction: "Trace the origin or history of something in the topic" },
    { id: "misconception", label: "Myth Buster", instruction: "Address and correct a common misconception" },
    { id: "personal_anecdote", label: "Personal Story", instruction: "Write as if sharing a personal experience" },
    { id: "listicle", label: "Quick List", instruction: "Structure as a short list of 2-4 items" },
    { id: "hypothetical", label: "What If", instruction: "Pose a 'what if' scenario and explore it briefly" },
    {
        id: "linguistic_trap",
        label: "The Misunderstanding",
        instruction: "Center the plot around a common linguistic mistake (false friend, wrong preposition, cultural gaffe) typical for this proficiency level.",
    },
];

// =============================================================================
// TONES - Emotional coloring of the content
// =============================================================================

export interface ToneConfig {
    id: string;
    label: string;
    description: string;
}

export const TONES: ToneConfig[] = [
    { id: "sarcastic", label: "Sarcastic", description: "Eye-rolling, dry wit, 'obviously'" },
    { id: "enthusiastic", label: "Enthusiastic", description: "High energy, exclamation marks, excitement" },
    { id: "dry", label: "Dry", description: "Deadpan, understated, matter-of-fact" },
    { id: "melancholic", label: "Melancholic", description: "Wistful, reflective, bittersweet" },
    { id: "urgent", label: "Urgent", description: "Time-pressure, FOMO, 'you need to know this'" },
    { id: "whimsical", label: "Whimsical", description: "Playful, quirky, slightly absurd" },
    { id: "stoic", label: "Stoic", description: "Calm, accepting, philosophical detachment" },
    { id: "profane", label: "Raw", description: "Casual swearing (non-aggressive), unfiltered authenticity" },
];

export const PERSONA_TONE_BIAS: Record<number, string[]> = {
    1: ["sarcastic", "profane", "dry"],        // The Insider
    2: ["dry", "stoic", "urgent"],             // The Journalist
    3: ["melancholic", "stoic", "whimsical"],  // The Thinker
    4: ["enthusiastic", "urgent", "profane"],  // The Catalyst
    5: ["enthusiastic", "whimsical", "dry"],   // The Tourguide
};

// =============================================================================
// TAKES - Stance or perspective on the idea
// =============================================================================

export interface TakeConfig {
    id: string;
    label: string;
    description: string;
    hookTemplate: string;
}

export const TAKES: TakeConfig[] = [
    { id: "contrarian", label: "Contrarian", description: "Argues against the mainstream view", hookTemplate: "Why everybody is wrong about {topic}" },
    { id: "nostalgic", label: "Nostalgic", description: "Pines for the old way", hookTemplate: "Remember when {topic} was different?" },
    { id: "futurist", label: "Futurist", description: "Projects forward", hookTemplate: "In 10 years, {topic} will..." },
    { id: "cautionary", label: "Cautionary", description: "Warns of risks", hookTemplate: "The hidden cost of {topic}" },
    { id: "celebratory", label: "Celebratory", description: "Praises something overlooked", hookTemplate: "The unsung hero of {topic}" },
    { id: "confessional", label: "Confessional", description: "Admits a personal struggle", hookTemplate: "I used to hate {topic}, but..." },
    { id: "explainer", label: "Explainer", description: "Breaks down complexity simply", hookTemplate: "The 5-minute guide to {topic}" },
    { id: "provocateur", label: "Provocateur", description: "Stirs controversy deliberately", hookTemplate: "Unpopular opinion: {topic}..." },
];

export const PERSONA_TAKE_BIAS: Record<number, string[]> = {
    1: ["contrarian", "provocateur", "confessional"], // The Insider
    2: ["explainer", "cautionary", "futurist"],        // The Journalist
    3: ["nostalgic", "futurist", "explainer"],         // The Thinker
    4: ["provocateur", "celebratory", "contrarian"],   // The Catalyst
    5: ["nostalgic", "celebratory", "explainer"],      // The Tourguide
};

// =============================================================================
// VOCABULARY SEEDS - How many terms to inject per medium
// =============================================================================

export const VOCAB_SEEDS_PER_MEDIUM: Record<MediumKey, number> = {
    whatsapp: 1,
    work_chat: 2,
    tweet: 1,
    email_snippet: 2,
    voice_note_transcript: 2,
    fridge_note: 1,
    blog_post: 4,
};

// =============================================================================
// NUMBER CONTEXTS - Realistic scenarios for number injection
// =============================================================================

export interface NumberContextConfig {
    id: string;
    label: string;
    examples: string[];
    formatHint: string;
}

export const NUMBER_CONTEXTS: NumberContextConfig[] = [
    {
        id: "weight",
        label: "Weight/Mass",
        examples: ["80 (ottanta) kg", "250 (duecentocinquanta) grammi", "2 (due) chili"],
        formatHint: "Body weight, food portions, luggage",
    },
    {
        id: "price",
        label: "Price/Cost",
        examples: ["15 (quindici) euro", "3,50 (tre e cinquanta) euro", "200 (duecento) euro"],
        formatHint: "Shopping, dining, tickets, rent",
    },
    {
        id: "distance",
        label: "Distance",
        examples: ["3 (tre) km", "500 (cinquecento) metri", "10 (dieci) minuti a piedi"],
        formatHint: "Travel, running, directions",
    },
    {
        id: "time_duration",
        label: "Time Duration",
        examples: ["45 (quarantacinque) minuti", "2 (due) ore", "30 (trenta) secondi"],
        formatHint: "Workout time, commute, cooking",
    },
    {
        id: "quantity",
        label: "Quantity/Count",
        examples: ["10 (dieci) ripetizioni", "3 (tre) volte", "5 (cinque) persone"],
        formatHint: "Reps, servings, items, people",
    },
    {
        id: "temperature",
        label: "Temperature",
        examples: ["180 (centottanta) gradi", "25 (venticinque) gradi", "-5 (meno cinque) gradi"],
        formatHint: "Weather, cooking, fever",
    },
    {
        id: "age",
        label: "Age",
        examples: ["25 (venticinque) anni", "6 (sei) mesi", "100 (cento) anni"],
        formatHint: "People's ages, how old something is",
    },
    {
        id: "percentage",
        label: "Percentage/Discount",
        examples: ["50 (cinquanta) percento", "20% (venti percento) di sconto", "80 (ottanta) percento"],
        formatHint: "Sales, statistics, battery level",
    },
];

// Map domains to compatible number contexts
export const TOPIC_NUMBER_AFFINITY: Record<string, string[]> = {
    food_dining: ["price", "quantity", "weight", "temperature", "time_duration"],
    work_office: ["time_duration", "percentage", "quantity", "price"],
    tech_software: ["percentage", "quantity", "price", "time_duration"],
    social_life: ["age", "quantity", "time_duration", "price"],
    travel_nav: ["distance", "time_duration", "price", "temperature"],
    news_events: ["percentage", "quantity", "age", "price"],
    psychology: ["percentage", "age", "quantity"],
    history: ["age", "quantity", "percentage"],
    philosophy: ["age", "percentage"],
    science: ["temperature", "percentage", "quantity", "distance", "weight"],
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
5. Respect the Content Form structure and Narrator Mode directions.
6. The HOOK must be in English and explain the "Social Move" the learner will observe.
7. STEALABLES are 2-3 phrases that make this sound native (fillers, connectors, idioms).

You write content that is "Authentically Messy" but "Strategically Comprehensible."`;
