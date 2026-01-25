import { Timestamp } from "firebase/firestore";

// A single meaning/translation of a term
export interface TermMeaning {
    translation: string;           // e.g., "abandoned places/things"
    grammaticalContext?: string;   // e.g., "Adjective (Plural Feminine)"
    contextPhrase?: string;        // e.g., "Le case abbandonate sono silenziose."
    contextTranslation?: string;   // e.g., "The abandoned houses are quiet."
}

export interface Term {
    id: string;
    uid: string;
    term: string;
    termLower?: string; // Lowercase version for case-insensitive duplicate detection

    // Array of meanings (replaces old termTranslation/contextPhrase/contextTranslation)
    meanings: TermMeaning[];

    notes?: string;
    favorite?: boolean;
    status: number; // 0..4
    reviewCount: number;
    lastReviewedAt: Timestamp | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

// For adding new terms
export type TermInput = Omit<Term, "id" | "uid" | "createdAt" | "updatedAt" | "lastReviewedAt" | "reviewCount"> & {
    notes?: string;
};

export enum Speed {
    Slow = "slow",
    Normal = "normal"
}
