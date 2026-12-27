export { PROFICIENCY_LEVELS } from "./proficiency";

export type LearningProfileSetupStatus = "completed" | "pending_setup";

export const COACH_STYLES = [
    {
        id: 1,
        title: "The Insider",
        desc: "Street-smart and effortlessly cool. Uses real slang, contractions, and raw language from local bars or group chats.",
        icon: "🤜🤛",
        color: "bg-orange-500",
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
