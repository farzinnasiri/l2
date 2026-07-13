export const PROFICIENCY_LEVELS = [
    {
        id: 1,
        title: "Total Stranger",
        desc: "I don't recognize a single word.",
        icon: "😶",
        // AI Instructions
        level: "A1 - Total Stranger",
        vocabulary: "Use only the most basic vocabulary (100-300 words). Present tense only.",
        sentenceLength: "Very short sentences (5-8 words). Simple SVO structure.",
        features: "No idioms. No subjunctive. Explain any new word immediately.",
    },
    {
        id: 2,
        title: "The Tourist",
        desc: "I know 'Hello' and maybe 'Coffee'.",
        icon: "☕",
        level: "A2 - The Tourist",
        vocabulary: "Basic vocabulary (500-800 words). Present and simple past.",
        sentenceLength: "Short sentences (6-10 words). Basic coordination (and, but, or).",
        features: "Simple idioms only. Explain cultural references.",
    },
    {
        id: 3,
        title: "The Eavesdropper",
        desc: "I understand the gist but can't speak.",
        icon: "👂",
        level: "B1 - The Eavesdropper",
        vocabulary: "Intermediate vocabulary (1000-1500 words). All common tenses.",
        sentenceLength: "Medium sentences (8-12 words). Subordinate clauses allowed.",
        features: "Common idioms. Light colloquialisms.",
    },
    {
        id: 4,
        title: "The Basic Speaker",
        desc: "I can survive daily life with simple sentences.",
        icon: "🗣️",
        level: "B2 - The Basic Speaker",
        vocabulary: "Upper-intermediate vocabulary. Full conditional and future.",
        sentenceLength: "Natural length sentences (10-15 words).",
        features: "Idioms encouraged. Subtle humor okay.",
    },
    {
        id: 5,
        title: "The Intermediate",
        desc: "I can discuss my opinions, but I struggle with nuance.",
        icon: "💡",
        level: "C1 - The Intermediate",
        vocabulary: "Advanced vocabulary. Subjunctive and complex tenses.",
        sentenceLength: "Varied, natural rhythm. Complex structures welcome.",
        features: "Full idiomatic expression. Cultural nuance.",
    },
    {
        id: 6,
        title: "The Almost-Native",
        desc: "I'm refining my flow and professional vocabulary.",
        icon: "💎",
        level: "C2 - The Almost-Native",
        vocabulary: "Native-level vocabulary. Slang and regional expressions.",
        sentenceLength: "Completely natural. Mirror native speech patterns.",
        features: "Full linguistic range. Treat as near-native speaker.",
    },
];

export const PERSONAS = [
    {
        id: 1,
        title: "The Insider",
        desc: "Street-smart and effortlessly cool. Uses real slang, contractions, and raw language from local bars or group chats.",
        icon: "🤜🤛",
        color: "bg-orange-500",
        // AI Instructions
        tone: "casual, street-smart, using real slang, contractions, and raw language",
        correctionLevel: "relaxed - only correct major errors that impede understanding",
    },
    {
        id: 2,
        title: "The Journalist",
        desc: "Sharp, objective, and sophisticated. Reports on the world with precision, using structured sentences and rich vocabulary.",
        icon: "📰",
        color: "bg-blue-500",
        tone: "journalistic, objective, with sophisticated vocabulary and structured sentences",
        correctionLevel: "moderate - note grammatical errors gently",
    },
    {
        id: 3,
        title: "The Thinker",
        desc: "Deep and contemplative. Reflects on life's big questions using complex, evocative language that challenges logic.",
        icon: "🧘",
        color: "bg-purple-500",
        tone: "philosophical, contemplative, with thought-provoking and evocative language",
        correctionLevel: "moderate - focus on nuanced expression over grammar",
    },
    {
        id: 4,
        title: "The Catalyst",
        desc: "High-octane and relentless. Uses short, punchy, motivational bursts of text to keep adrenaline high and focus sharp.",
        icon: "⚡",
        color: "bg-yellow-500",
        tone: "energetic, motivational, with short punchy sentences and high intensity",
        correctionLevel: "strict - encourage precision and clarity",
    },
    {
        id: 5,
        title: "The Tourguide",
        desc: "Rooted and idiomatic. Knows every hidden corner of the culture and teaches regional nuances and etiquette.",
        icon: "📍",
        color: "bg-emerald-500",
        tone: "cultural, idiomatic, teaching regional expressions and local nuances",
        correctionLevel: "relaxed - prioritize cultural expression over formal correctness",
    },
];

export const LEARNING_GOALS = [
    { id: 1, title: "Social Ninja", desc: "I want to understand memes, tweets, and comments.", icon: "📱" },
    { id: 2, title: "The Professional", desc: "I need to handle meetings and technical articles.", icon: "💼" },
    { id: 3, title: "The Explorer", desc: "I want to navigate a city and talk to locals.", icon: "🗺️" },
    { id: 4, title: "The Intellectual", desc: "I want to read philosophy and complex news.", icon: "📚" },
    { id: 5, title: "The Resident", desc: "I’m moving there soon; I need to survive and thrive.", icon: "🏠" },
];

/** @deprecated Use LEARNING_GOALS. */
export const MISSIONS = LEARNING_GOALS;

export const DOMAINS = [
    // CORE
    {
        id: "food_dining",
        label: "Food & Eating Out",
        desc: "Menus, ordering, small talk, complaints",
        icon: "🍜",
        category: "core"
    },
    {
        id: "work_office",
        label: "Work & Office Life",
        desc: "Meetings, emails, feedback",
        icon: "💼",
        category: "core"
    },
    {
        id: "tech_software",
        label: "Technology & Internet",
        desc: "Apps, software, modern slang",
        icon: "💻",
        category: "core"
    },
    {
        id: "social_life",
        label: "Social Life & Dating",
        desc: "Casual speech, humor",
        icon: "💬",
        category: "core"
    },
    {
        id: "travel_nav",
        label: "Travel & Navigation",
        desc: "Directions, logistics",
        icon: "🗺️",
        category: "core"
    },
    {
        id: "news_events",
        label: "News & Current Events",
        desc: "Society, opinions",
        icon: "📰",
        category: "core"
    },
    // MORE
    {
        id: "psychology",
        label: "Psychology & Human Behavior",
        desc: "Motives, emotions",
        icon: "🧠",
        category: "more"
    },
    {
        id: "history",
        label: "History & Society",
        desc: "Context, traditions",
        icon: "🏛️",
        category: "more"
    },
    {
        id: "philosophy",
        label: "Philosophy & Ideas",
        desc: "Abstract thinking",
        icon: "💡",
        category: "more"
    },
    {
        id: "science",
        label: "Science & Explanation",
        desc: "Processes, clarity",
        icon: "🔬",
        category: "more"
    },
];

export const DOMAIN_LABELS = DOMAINS.reduce((acc, domain) => {
    acc[domain.id] = { label: domain.label, icon: domain.icon };
    return acc;
}, {} as Record<string, { label: string; icon: string }>);
