import { Timestamp } from "firebase/firestore";

export interface Term {
    id: string;
    uid: string;
    term: string;
    termTranslation: string;
    contextPhrase?: string;
    contextTranslation?: string;
    notes?: string;
    status: number; // 0..4
    reviewCount: number;
    lastReviewedAt: Timestamp | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export type TermInput = Omit<Term, "id" | "uid" | "createdAt" | "updatedAt" | "lastReviewedAt" | "reviewCount" | "termTranslation" | "contextTranslation"> & {
    contextPhrase?: string;
    notes?: string;
};
