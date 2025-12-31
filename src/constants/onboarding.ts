export const PROFICIENCY_LEVELS = [
    { id: 1, title: "Total Stranger", desc: "I don't recognize a single word.", icon: "😶" },
    { id: 2, title: "The Tourist", desc: "I know 'Hello' and maybe 'Coffee'.", icon: "☕" },
    { id: 3, title: "The Eavesdropper", desc: "I understand the gist but can't speak.", icon: "👂" },
    { id: 4, title: "The Basic Speaker", desc: "I can survive daily life with simple sentences.", icon: "🗣️" },
    { id: 5, title: "The Intermediate", desc: "I can discuss my opinions, but I struggle with nuance.", icon: "💡" },
    { id: 6, title: "The Almost-Native", desc: "I'm refining my flow and professional vocabulary.", icon: "💎" },
];

export const PERSONAS = [
    {
        id: 1,
        title: "The Insider",
        desc: "Street-smart and effortlessly cool. Uses real slang, contractions, and raw language from local bars or group chats.",
        icon: "🤜🤛",
        color: "bg-orange-500",
    },
    {
        id: 2,
        title: "The Journalist",
        desc: "Sharp, objective, and sophisticated. Reports on the world with precision, using structured sentences and rich vocabulary.",
        icon: "📰",
        color: "bg-blue-500",
    },
    {
        id: 3,
        title: "The Thinker",
        desc: "Deep and contemplative. Reflects on life's big questions using complex, evocative language that challenges logic.",
        icon: "🧘",
        color: "bg-purple-500",
    },
    {
        id: 4,
        title: "The Catalyst",
        desc: "High-octane and relentless. Uses short, punchy, motivational bursts of text to keep adrenaline high and focus sharp.",
        icon: "⚡",
        color: "bg-yellow-500",
    },
    {
        id: 5,
        title: "The Tourguide",
        desc: "Rooted and idiomatic. Knows every hidden corner of the culture and teaches regional nuances and etiquette.",
        icon: "📍",
        color: "bg-emerald-500",
    },
];

export const MISSIONS = [
    { id: 1, title: "Social Ninja", desc: "I want to understand memes, tweets, and comments.", icon: "📱" },
    { id: 2, title: "The Professional", desc: "I need to handle meetings and technical articles.", icon: "💼" },
    { id: 3, title: "The Explorer", desc: "I want to navigate a city and talk to locals.", icon: "🗺️" },
    { id: 4, title: "The Intellectual", desc: "I want to read philosophy and complex news.", icon: "📚" },
    { id: 5, title: "The Resident", desc: "I’m moving there soon; I need to survive and thrive.", icon: "🏠" },
];

export const INTEREST_GROUPS = [
    {
        name: "Technology & Future",
        items: [
            { id: "ai_coding", label: "AI & Coding", icon: "🤖" },
            { id: "motorsports", label: "Motorsports & Racing", icon: "🏎️" },
            { id: "cyberpunk", label: "Cyberpunk", icon: "🌆" },
            { id: "space", label: "Space Exploration", icon: "🚀" },
            { id: "gadgets", label: "Future Tech", icon: "📱" },
        ],
    },
    {
        name: "Lifestyle & Food",
        items: [
            { id: "street_food", label: "Street Food", icon: "🍜" },
            { id: "coffee", label: "Coffee Culture", icon: "☕" },
            { id: "minimalism", label: "Minimalism", icon: "🌿" },
            { id: "digital_nomad", label: "Digital Nomad", icon: "💻" },
            { id: "fitness", label: "Active Life", icon: "🏃" },
            { id: "travel", label: "World Travel", icon: "✈️" },
        ],
    },
    {
        name: "Arts & Media",
        items: [
            { id: "anime", label: "Anime", icon: "⛩️" },
            { id: "indie_music", label: "Indie Music", icon: "🎸" },
            { id: "modern_art", label: "Modern Art", icon: "🎨" },
            { id: "true_crime", label: "True Crime", icon: "🔍" },
            { id: "cinema", label: "Film & Cinema", icon: "🎬" },
            { id: "photography", label: "Photography", icon: "📸" },
        ],
    },
    {
        name: "Philosophy & Growth",
        items: [
            { id: "stoicism", label: "Stoicism", icon: "🏛️" },
            { id: "psychology", label: "Psychology", icon: "🧠" },
            { id: "biohacking", label: "Biohacking", icon: "🧪" },
            { id: "entrepreneurship", label: "Entrepreneurship", icon: "📈" },
            { id: "history", label: "Ancient History", icon: "🏺" },
        ],
    },
];

export const INTEREST_LABELS = INTEREST_GROUPS.reduce((acc, group) => {
    group.items.forEach(item => {
        acc[item.id] = { label: item.label, icon: item.icon };
    });
    return acc;
}, {} as Record<string, { label: string; icon: string }>);
