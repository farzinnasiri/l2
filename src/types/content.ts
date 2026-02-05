import { Timestamp } from "firebase/firestore";

// Reading modes for content viewer
export type ReadingMode = 'sentence' | 'paragraph' | 'article';

// Content status lifecycle
export type ContentStatus = 'unread' | 'in_progress' | 'complete';

// A single sentence with translation
export interface ContentSentence {
    text: string;
    translation: string;
    index: number;
}

// A paragraph containing multiple sentences
export interface ContentParagraph {
    text: string;
    translation: string;
    sentences: ContentSentence[];
    index: number;
}

// A "stealable" phrase the user should learn (native-sounding expressions)
export interface StealablePhrase {
    phrase: string;
    explanation: string; // Why it sounds native
}

// Main content item stored in Firestore
export interface ContentItem {
    id: string;
    uid: string;

    // Content
    title: string;
    topic: string;
    paragraphs: ContentParagraph[];

    // Graded Realism fields (optional for backwards compatibility)
    hook?: string; // English primer explaining the "social move"
    medium?: string; // e.g., "whatsapp", "work_chat", "blog_post"
    stealables?: StealablePhrase[]; // Native phrases to learn

    // Entropy System metadata (for analytics/debugging)
    meta?: {
        isExploration: boolean;     // Was this an adjacent topic?
        angleDirective: string;     // e.g., "zoom_micro", "compare"
        take: string;               // e.g., "contrarian", "nostalgic"
        tone: string;               // e.g., "sarcastic", "enthusiastic"
        targetWordCount: number;    // Jittered word count target
        lengthTier?: string;        // e.g., "short", "story"
        contentForm?: string;       // e.g., "mini_story", "dialogue_snip"
        narratorMode?: string;      // e.g., "dialogue_duo", "third_person"
        paragraphTarget?: number;   // Target paragraph count
        vocabularySeeds?: string[]; // Terms we tried to inject
    };

    // Computed from paragraphs
    wordCount: number;
    estimatedReadTime: number; // seconds

    // User state
    status: ContentStatus;
    readProgress: number; // 0-100
    currentSentenceIndex: number; // for resume
    isBookmarked: boolean;
    isDeleted: boolean; // soft delete

    // Timestamps
    generatedForDate: string; // "2025-12-31"
    lastReadAt: Timestamp | null;
    completedAt: Timestamp | null;
    createdAt: Timestamp;
}

// For creating new content (without computed fields)
export type ContentItemInput = Omit<
    ContentItem,
    'id' | 'uid' | 'createdAt' | 'wordCount' | 'estimatedReadTime' |
    'status' | 'readProgress' | 'currentSentenceIndex' | 'isBookmarked' |
    'isDeleted' | 'lastReadAt' | 'completedAt'
>;

// Generation log to track daily generation
export interface ContentGenerationLog {
    uid: string;
    date: string; // "2025-12-31"
    generatedCount: number;
    triggeredAt: Timestamp;
}

// Response from Gemini (raw, before processing)
export interface GeneratedContentResponse {
    title: string;
    topic: string;
    hook: string; // English primer sentence
    medium: string; // The artifact type used
    stealables: { phrase: string; explanation: string }[]; // Native phrases
    paragraphs: {
        text: string;
        translation: string;
        sentences: { text: string; translation: string }[];
    }[];
}
