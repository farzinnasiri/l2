export { PROFICIENCY_LEVELS } from "./proficiency";

export type LearningProfileSetupStatus = "completed" | "pending_setup";

export type TrainingRhythm = "pulse" | "flow" | "immersion";

export type ExposureChannel =
  | "l2_only"
  | "media"
  | "people"
  | "work_study"
  | "local_environment";


export const COACH_STYLES = [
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

export const INTEREST_AREAS = [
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

export const INTEREST_AREA_LABELS = INTEREST_AREAS.reduce((acc, domain) => {
    acc[domain.id] = { label: domain.label, icon: domain.icon };
    return acc;
}, {} as Record<string, { label: string; icon: string }>);
