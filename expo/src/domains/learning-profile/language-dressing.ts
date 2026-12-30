import type { LanguageCode } from "@shared/learning-profile/languages";
import type { L2FaceColors } from "@/platform/sensory/l2-face/face-motion";

export type LanguageDressing = {
    face: L2FaceColors;
    accessory: "scarf" | "glasses" | "carnation" | "mustache";
    greeting: { text: string; gloss: string };
    nudge: { text: string; gloss: string };
};

export const LANGUAGE_DRESSING: Record<LanguageCode, LanguageDressing> = {
    it: {
        face: { outer: "#2e9e63", inner: "#f0ebdc", surface: "#f2d4cd" },
        accessory: "scarf",
        greeting: { text: "Ciao! Sono qui per te.", gloss: "Hi! I’m here for you." },
        nudge: { text: "Com’è andata oggi?", gloss: "How was your day?" },
    },
    de: {
        face: { outer: "#4a4038", inner: "#d4554d", surface: "#f3ddb0" },
        accessory: "glasses",
        greeting: { text: "Hallo! Ich bin für dich da.", gloss: "Hi! I’m here for you." },
        nudge: { text: "Wie war dein Tag?", gloss: "How was your day?" },
    },
    es: {
        face: { outer: "#c23b31", inner: "#e8b23e", surface: "#f6e4b8" },
        accessory: "carnation",
        greeting: { text: "¡Hola! Estoy aquí para ti.", gloss: "Hi! I’m here for you." },
        nudge: { text: "¿Qué tal tu día?", gloss: "How was your day?" },
    },
    fr: {
        face: { outer: "#3f6fb5", inner: "#f0ebdc", surface: "#f2d4d6" },
        accessory: "mustache",
        greeting: { text: "Salut ! Je suis là pour toi.", gloss: "Hi! I’m here for you." },
        nudge: { text: "C’était comment, ta journée ?", gloss: "How was your day?" },
    },
};
