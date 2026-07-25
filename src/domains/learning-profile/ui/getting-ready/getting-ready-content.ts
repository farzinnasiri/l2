import {
    COACH_STYLES,
    INTEREST_AREA_LABELS,
    LEARNING_GOALS,
    PROFICIENCY_LEVELS,
} from "@/domains/learning-profile/profile-options";
import {
    interestById,
    interestCategoryByInterestId,
} from "@/domains/learning-profile/interests";
import { isLanguageCode, LANGUAGES, type LanguageCode } from "@/domains/learning-profile/languages";
import type { ExposureChannel, TrainingRhythm } from "@/domains/learning-profile/model";
import { learningProfilePreparationVolume } from "@/domains/learning-profile/preparation";
import type { PreparedTerm } from "@/domains/vocabulary/preparation";
import type { L2FaceColors } from "@/platform/sensory/l2-face/l2-face";

/**
 * Content model for the "getting ready" experience: the staged, honest
 * process screen that runs while the backend seeds a learner's first terms,
 * first readings, first Learning Plan, and coach context.
 *
 * Every beat mirrors a real pipeline stage. Nothing shown here is decorative:
 * when the backend orchestration lands, each beat maps to one real operation.
 */

export type GettingReadyInput = {
    displayName: string;
    birthYear: number;
    learningLanguage: string;
    proficiencyLevel: number;
    interestAreas: string[];
    interests: string[];
    coachStyle: number;
    learningGoals: number[];
    trainingRhythm: TrainingRhythm;
    exposureChannels: ExposureChannel[];
    coachDaysPerWeek: number | null;
    preparedTerms?: PreparedTerm[];
    preparedReadingTitles?: string[];
};

export type StarterTerm = Pick<PreparedTerm, "term" | "meaning">
    & Partial<Omit<PreparedTerm, "term" | "meaning">>;

export type EchoChip = { emoji: string; label: string };

export type GettingReadyBeatId = "listen" | "terms" | "reading" | "plan" | "coach";

export type GettingReadyBeat = {
    id: GettingReadyBeatId;
    label: string;
    shortLabel: string;
    narrative: string;
    durationMs: number;
    statusLines: string[];
};

export type PlanActivity = { icon: "terms" | "reading" | "coach"; title: string; detail: string };

export type LanguageDressing = {
    /** Flag colors, strongest first. Drives the ambient background and progress. */
    flag: [string, string, string];
    /** Face ring/surface colors for the reveal moment. */
    face: L2FaceColors;
    /** Mirrors the landing-page accessory for this language. */
    accessory: "scarf" | "glasses" | "carnation" | "mustache";
    /** A short first greeting in the target language, with its gloss. */
    greeting: { text: string; gloss: string };
};

export type GettingReadyPlan = {
    learnerName: string;
    age: number | null;
    languageCode: LanguageCode;
    languageLabel: string;
    languageFlag: string;
    levelLabel: string;
    levelIcon: string;
    levelTitle: string;
    echoChips: EchoChip[];
    interestSentence: string;
    goalAction: string;
    goalIcon: string;
    goalTitle: string;
    coachStyleTitle: string;
    coachEmoji: string;
    coachTone: string;
    coachDaysLabel: string;
    rhythmLabel: string;
    identity: string;
    termCount: number;
    starterTerms: StarterTerm[];
    reading: {
        title: string;
        titles: string[];
        minutes: number;
        count: number;
        topicLabel: string;
        theme: ReadingTheme;
    };
    activities: PlanActivity[];
    beats: GettingReadyBeat[];
    dressing: LanguageDressing;
};

const READING_MINUTES_BY_LEVEL: Record<number, number> = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 4 };

const STARTER_TERMS: Record<LanguageCode, StarterTerm[]> = {
    it: [
        { term: "il conto, per favore", meaning: "the bill, please" },
        { term: "che cosa consiglia?", meaning: "what do you recommend?" },
        { term: "dov'è la stazione?", meaning: "where is the station?" },
        { term: "non ho capito", meaning: "I didn't understand" },
        { term: "piano, per favore", meaning: "slower, please" },
        { term: "ci vediamo domani", meaning: "see you tomorrow" },
        { term: "vale la pena", meaning: "it's worth it" },
        { term: "un caffè macchiato", meaning: "a macchiato" },
    ],
    de: [
        { term: "die Rechnung, bitte", meaning: "the bill, please" },
        { term: "was empfehlen Sie?", meaning: "what do you recommend?" },
        { term: "wo ist der Bahnhof?", meaning: "where is the station?" },
        { term: "das habe ich nicht verstanden", meaning: "I didn't get that" },
        { term: "langsamer, bitte", meaning: "slower, please" },
        { term: "bis morgen", meaning: "see you tomorrow" },
        { term: "es lohnt sich", meaning: "it's worth it" },
        { term: "einen Kaffee zum Mitnehmen", meaning: "a coffee to go" },
    ],
    es: [
        { term: "la cuenta, por favor", meaning: "the bill, please" },
        { term: "¿qué me recomienda?", meaning: "what do you recommend?" },
        { term: "¿dónde está la estación?", meaning: "where is the station?" },
        { term: "no entendí", meaning: "I didn't understand" },
        { term: "más despacio, por favor", meaning: "slower, please" },
        { term: "nos vemos mañana", meaning: "see you tomorrow" },
        { term: "vale la pena", meaning: "it's worth it" },
        { term: "un cortado", meaning: "a small coffee with milk" },
    ],
    fr: [
        { term: "l'addition, s'il vous plaît", meaning: "the bill, please" },
        { term: "vous recommandez quoi ?", meaning: "what do you recommend?" },
        { term: "où est la gare ?", meaning: "where is the station?" },
        { term: "je n'ai pas compris", meaning: "I didn't understand" },
        { term: "plus lentement, s'il vous plaît", meaning: "slower, please" },
        { term: "à demain", meaning: "see you tomorrow" },
        { term: "ça vaut le coup", meaning: "it's worth it" },
        { term: "un café noisette", meaning: "a coffee with a dash of milk" },
    ],
};

export type ReadingTheme = "food" | "travel" | "tech" | "news" | "social" | "culture";

const READING_TITLES: Record<ReadingTheme, Record<LanguageCode, string>> = {
    food: {
        it: "Il mercato del sabato",
        de: "Der Markt am Samstag",
        es: "El mercado de los sábados",
        fr: "Le marché du samedi",
    },
    travel: {
        it: "Il treno delle otto",
        de: "Der Zug um acht",
        es: "El tren de las ocho",
        fr: "Le train de huit heures",
    },
    tech: {
        it: "La nonna e lo smartphone",
        de: "Die Oma und das Smartphone",
        es: "La abuela y el móvil",
        fr: "La grand-mère et le smartphone",
    },
    news: {
        it: "La città che cambia",
        de: "Die Stadt im Wandel",
        es: "La ciudad que cambia",
        fr: "La ville qui change",
    },
    social: {
        it: "Un aperitivo tra amici",
        de: "Ein Feierabend mit Freunden",
        es: "Unas tapas con amigos",
        fr: "Un apéro entre amis",
    },
    culture: {
        it: "Il barista che legge poesie",
        de: "Der Bäcker, der Gedichte liest",
        es: "El camarero que lee poemas",
        fr: "Le boulanger qui lit des poèmes",
    },
};

const READING_THEME_LABELS: Record<ReadingTheme, string> = {
    food: "food",
    travel: "travel",
    tech: "technology",
    news: "current events",
    social: "people and friendships",
    culture: "culture",
};

const READING_THEME_BY_INTEREST_CATEGORY: Partial<Record<string, ReadingTheme>> = {
    world_politics: "news",
    science_space: "culture",
    technology_future: "tech",
    sports_motorsport: "social",
    business_economy: "news",
    history_ideas: "culture",
    culture_arts: "culture",
    screen_entertainment: "culture",
    people_society: "social",
    food_travel: "food",
    nature_planet: "news",
    life_hobbies: "culture",
};

function readingThemeFor(interests: string[], interestAreas: string[]): ReadingTheme {
    const specificCategory = interests
        .map(interestCategoryByInterestId)
        .find(Boolean);
    const specificTheme = specificCategory
        ? READING_THEME_BY_INTEREST_CATEGORY[specificCategory.id]
        : undefined;
    if (specificTheme) return specificTheme;
    if (interestAreas.includes("food_dining")) return "food";
    if (interestAreas.includes("travel_nav")) return "travel";
    if (interestAreas.includes("tech_software")) return "tech";
    if (interestAreas.includes("news_events")) return "news";
    if (interestAreas.includes("social_life")) return "social";
    if (interestAreas.some((area) => ["psychology", "history", "philosophy", "science"].includes(area))) return "culture";
    return "food";
}

const GOAL_ACTIONS: Record<number, string> = {
    1: "understand memes and group chats",
    2: "handle meetings and real articles",
    3: "talk with locals",
    4: "read philosophy and the news",
    5: "settle in and thrive",
};

const GOAL_IDENTITIES: Record<number, string> = {
    1: "The Social Insider",
    2: "The Sharp Professional",
    3: "The Curious Explorer",
    4: "The Quiet Intellectual",
    5: "The Future Local",
};

const COACH_TONES: Record<number, string> = {
    1: "street-smart and relaxed",
    2: "precise and measured",
    3: "deep and patient",
    4: "energetic and exacting",
    5: "warm and idiomatic",
};

const COACH_PROMISES: Record<number, string> = {
    1: "Expect real talk.",
    2: "Expect precision, gently.",
    3: "Expect depth.",
    4: "Expect energy.",
    5: "Expect the culture, not just the words.",
};

const RHYTHM_LABELS: Record<TrainingRhythm, string> = {
    pulse: "deep training days with lighter consolidation between",
    flow: "a balanced mix on most active days",
    immersion: "broad input and output whenever you train",
};

const RHYTHM_CHIPS: Record<TrainingRhythm, EchoChip> = {
    pulse: { emoji: "🌊", label: "Pulse" },
    flow: { emoji: "📻", label: "Flow" },
    immersion: { emoji: "◉", label: "Immersion" },
};

const EXPOSURE_LABELS: Record<ExposureChannel, string> = {
    l2_only: "Mostly inside L2",
    media: "Media",
    people: "People",
    work_study: "Work or study",
    local_environment: "Daily life",
};

/**
 * Language dressing: flag colors, reveal face palette, landing-page accessory,
 * and a first greeting. The face palettes keep the surface light enough that
 * the eyes stay legible; rings carry the flag.
 */
const LANGUAGE_DRESSING: Record<LanguageCode, LanguageDressing> = {
    it: {
        flag: ["#2e9e63", "#e8e2d2", "#d4554d"],
        face: { outer: "#2e9e63", inner: "#f0ebdc", surface: "#f2d4cd" },
        accessory: "scarf",
        greeting: { text: "Ciao! Sono qui per te.", gloss: "Hi! I'm here for you." },
    },
    de: {
        flag: ["#4a4038", "#d4554d", "#e0a83c"],
        face: { outer: "#4a4038", inner: "#d4554d", surface: "#f3ddb0" },
        accessory: "glasses",
        greeting: { text: "Hallo! Ich bin für dich da.", gloss: "Hi! I'm here for you." },
    },
    es: {
        flag: ["#c23b31", "#e8b23e", "#c23b31"],
        face: { outer: "#c23b31", inner: "#e8b23e", surface: "#f6e4b8" },
        accessory: "carnation",
        greeting: { text: "¡Hola! Estoy aquí para ti.", gloss: "Hi! I'm here for you." },
    },
    fr: {
        flag: ["#3f6fb5", "#e8e2d2", "#d4554d"],
        face: { outer: "#3f6fb5", inner: "#f0ebdc", surface: "#f2d4d6" },
        accessory: "mustache",
        greeting: { text: "Salut ! Je suis là pour toi.", gloss: "Hi! I'm here for you." },
    },
};

function joinNaturally(labels: string[]): string {
    if (labels.length === 0) return "";
    if (labels.length === 1) return labels[0];
    if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
    return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

function coachDaysLabel(daysPerWeek: number | null) {
    if (!daysPerWeek) return "on your schedule";
    if (daysPerWeek === 1) return "once a week";
    if (daysPerWeek === 2) return "twice a week";
    return `${daysPerWeek} days a week`;
}

function exposureChip(channels: ExposureChannel[]): EchoChip {
    const selected: ExposureChannel[] = channels.length ? channels : ["l2_only"];
    const labels = selected.map((channel, index) => {
        const label = EXPOSURE_LABELS[channel];
        return index === 0 ? label : `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
    });
    return {
        emoji: selected.includes("media") ? "🌐"
            : selected.includes("people") ? "🫂"
                : selected.includes("work_study") ? "💼"
                    : selected.includes("local_environment") ? "🏘️"
                        : "🧭",
        label: labels.join(" + "),
    };
}

export function buildGettingReadyPlan(input: GettingReadyInput): GettingReadyPlan {
    const languageCode: LanguageCode = isLanguageCode(input.learningLanguage) ? input.learningLanguage : "it";
    const language = LANGUAGES[languageCode];
    const level = PROFICIENCY_LEVELS.find((item) => item.id === input.proficiencyLevel) ?? PROFICIENCY_LEVELS[2];
    const levelLabel = level.level.split(" - ")[0];
    const coachStyle = COACH_STYLES.find((item) => item.id === input.coachStyle) ?? COACH_STYLES[0];
    const selectedGoals = input.learningGoals
        .map((goalId) => LEARNING_GOALS.find((item) => item.id === goalId))
        .filter((goal): goal is (typeof LEARNING_GOALS)[number] => Boolean(goal));
    const goal = selectedGoals[0] ?? LEARNING_GOALS[2];
    const displayGoals = selectedGoals.length ? selectedGoals : [goal];
    const goalId = goal.id;
    const goalAction = GOAL_ACTIONS[goalId] ?? "use it in real life";
    const identity = GOAL_IDENTITIES[goalId] ?? "The Curious Explorer";
    const theme = readingThemeFor(input.interests, input.interestAreas);
    const firstSpecificInterest = input.interests.map(interestById).find(Boolean);
    const topicLabel = firstSpecificInterest?.label ?? READING_THEME_LABELS[theme];
    const rhythm = input.trainingRhythm;
    const preparationVolume = learningProfilePreparationVolume(rhythm);
    const termCount = preparationVolume.termCount;
    const readingCount = preparationVolume.readingCount;
    const minutes = READING_MINUTES_BY_LEVEL[level.id] ?? 2;
    const fallbackReadingTitle = READING_TITLES[theme][languageCode];
    const readingTitles = input.preparedReadingTitles?.length
        ? input.preparedReadingTitles
        : [fallbackReadingTitle];
    const readingTitle = readingTitles[0] ?? fallbackReadingTitle;
    const scheduleLabel = coachDaysLabel(input.coachDaysPerWeek);
    const age = input.birthYear && input.birthYear > 1920
        ? Math.max(0, new Date().getFullYear() - input.birthYear)
        : null;

    const interestChips: EchoChip[] = [];
    for (const id of input.interests) {
        if (interestChips.length >= 3) break;
        const item = interestById(id);
        if (item) interestChips.push({ label: item.label, emoji: item.emoji });
    }
    for (const areaId of input.interestAreas) {
        if (interestChips.length >= 3) break;
        const area = INTEREST_AREA_LABELS[areaId];
        if (area && !interestChips.some((chip) => chip.label === area.label)) {
            interestChips.push({ label: area.label, emoji: area.icon });
        }
    }

    // The "brief": everything the learner told us, echoed back as visual chips.
    const echoChips: EchoChip[] = [
        { emoji: level.icon, label: `${level.title} · ${levelLabel}` },
        ...interestChips,
        ...displayGoals.map((selectedGoal) => ({ emoji: selectedGoal.icon, label: selectedGoal.title })),
        RHYTHM_CHIPS[rhythm],
        exposureChip(input.exposureChannels),
        { emoji: coachStyle.icon, label: coachStyle.title },
    ];
    if (age && age >= 10 && age <= 100) {
        echoChips.push({ emoji: "🎂", label: `${age} years old` });
    }

    const interestSentence = interestChips.length
        ? `you care about ${joinNaturally(interestChips.map((chip) => chip.label.toLowerCase()))}`
        : `you want the everyday stuff`;

    const activities: PlanActivity[] = [
        {
            icon: "terms",
            title: `Meet your ${termCount} words`,
            detail: "five-minute reviews when you want them",
        },
        {
            icon: "reading",
            title: readingCount === 1 ? `Read “${readingTitle}”` : `${readingCount} personalized readings`,
            detail: `${minutes} min each at your level`,
        },
        {
            icon: "coach",
            title: "A first conversation with me",
            detail: `about ${topicLabel}, if you like`,
        },
    ];

    const beats: GettingReadyBeat[] = [
        {
            id: "listen",
            label: "Reading your answers",
            shortLabel: "Your answers",
            narrative: `That's plenty to work with.`,
            durationMs: 6400,
            statusLines: [
                `keeping every answer you gave me`,
                `${levelLabel} ${language.label} — noted`,
                `you want to ${goalAction} — noted`,
            ],
        },
        {
            id: "terms",
            label: "Choosing your first words",
            shortLabel: "First words",
            narrative: `I'm picking ${termCount} chunks you'll actually reach for, ranked by the things you care about.`,
            durationMs: 7200,
            statusLines: [
                `weighing thousands of candidates`,
                `matching them to ${interestSentence.replace(/^you care about /, "")}`,
                `keeping what fits ${levelLabel}, dropping the rest`,
            ],
        },
        {
            id: "reading",
            label: readingCount === 1 ? "Writing your first reading" : "Writing your first readings",
            shortLabel: readingCount === 1 ? "First reading" : "First readings",
            narrative: readingCount === 1
                ? `Now I'm writing you a short story about ${topicLabel}. Your level, naturally.`
                : `Now I'm writing ${readingCount} readings around ${topicLabel}. Your level, naturally.`,
            durationMs: 7400,
            statusLines: [
                `setting the scene: ${topicLabel}`,
                `drafting at ${levelLabel}, line by line`,
                `reading it back, trimming the hard parts`,
            ],
        },
        {
            id: "plan",
            label: "Planning today's Activities",
            shortLabel: "Today",
            narrative: "Here's today. Nothing heroic. Just a few useful things to begin with.",
            durationMs: 5200,
            statusLines: [
                `spacing it out: ${RHYTHM_LABELS[rhythm]}`,
                `small enough to keep, big enough to matter`,
            ],
        },
        {
            id: "coach",
            label: "Getting myself ready",
            shortLabel: "Your coach",
            narrative: `And me. I'll be your coach: ${coachStyle.title}, ${scheduleLabel}. ${COACH_PROMISES[coachStyle.id] ?? "Expect honesty."}`,
            durationMs: 5000,
            statusLines: [
                `tuning my ear to your ${language.label}`,
                `remembering: ${COACH_TONES[coachStyle.id] ?? "honest and direct"}`,
            ],
        },
    ];

    return {
        learnerName: input.displayName,
        age,
        languageCode,
        languageLabel: language.label,
        languageFlag: language.flag,
        levelLabel,
        levelIcon: level.icon,
        levelTitle: level.title,
        echoChips,
        interestSentence,
        goalAction,
        goalIcon: goal.icon,
        goalTitle: goal.title,
        coachStyleTitle: coachStyle.title,
        coachEmoji: coachStyle.icon,
        coachTone: COACH_TONES[coachStyle.id] ?? "honest and direct",
        coachDaysLabel: scheduleLabel,
        rhythmLabel: RHYTHM_LABELS[rhythm],
        identity,
        termCount,
        starterTerms: input.preparedTerms ?? STARTER_TERMS[languageCode],
        reading: {
            title: readingTitle,
            titles: readingTitles,
            minutes,
            count: readingCount,
            topicLabel,
            theme,
        },
        activities,
        beats,
        dressing: LANGUAGE_DRESSING[languageCode],
    };
}
