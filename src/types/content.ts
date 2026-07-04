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

export interface ContentSource {
    title: string;
    url: string;
    publisher?: string;
}

// Main content item stored in Convex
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
    sources?: ContentSource[]; // Original web sources for web-grounded digest items

    // Story pipeline metadata (for analytics/debugging)
    meta?: {
        pipelineVersion: "story_v1";
        writerAgent: "storyteller";
        storyLength: "short" | "medium" | "long";
        ideaDomainId: string;
        isExploration: boolean;
        vocabularySeeds: string[];
        entropyNonce: string;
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
    lastReadAt: number | null;
    completedAt: number | null;
    createdAt: number;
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
    triggeredAt: number;
}

// Response from OpenAI (raw, before processing)
export interface GeneratedContentResponse {
    title: string;
    topic: string;
    hook: string; // English primer sentence
    medium: string; // The artifact type used
    stealables: { phrase: string; explanation: string }[]; // Native phrases
    sources?: ContentSource[];
    paragraphs: {
        text: string;
        translation: string;
        sentences: { text: string; translation: string }[];
    }[];
}
