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
