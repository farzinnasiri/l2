import type { Doc } from "../../../convex/_generated/dataModel";

export type ReadingMode = "sentence" | "paragraph" | "article";

export type ReadingStatus = "unread" | "in_progress" | "complete";

export type ReadingOrigin = "daily" | "imported";

export type ReadingImportKind = "text" | "images" | "pdf";

export type ReadingSentence = {
  text: string;
  translation: string;
  index: number;
};

export type ReadingParagraph = {
  text: string;
  translation: string;
  sentences: ReadingSentence[];
  index: number;
};

export type ReadingSource = {
  title: string;
  url: string;
  publisher?: string;
};

export type ContextAwareMeaning = {
  term: string;
  translation: string;
  grammaticalContext: string;
  contextTranslation: string;
};

/**
 * A persisted readable artifact. Its origin describes how it entered the
 * library; daily delivery and Reading Lab remain workflows, not aliases for
 * this entity.
 */
export type Reading = {
  id: string;
  title: string;
  topic: string;
  paragraphs: ReadingParagraph[];
  origin: ReadingOrigin;
  importKind?: ReadingImportKind;
  importModel?: string;
  hook?: string;
  medium?: string;
  sources?: ReadingSource[];
  meta?: {
    pipelineVersion: "story_v1" | "daily_digest_v2";
    writerAgent: "storyteller" | "source_editor";
    storyLength: "short" | "medium" | "long";
    ideaDomainId: string;
    contentFocusId?: string;
    contentFocusSource?: "interest" | "legacy_domain" | "fallback";
    isExploration: boolean;
    vocabularySeeds: string[];
    entropyNonce: string;
  };
  wordCount: number;
  estimatedReadTime: number;
  status: ReadingStatus;
  readProgress: number;
  currentSentenceIndex: number;
  isBookmarked: boolean;
  isDeleted: boolean;
  generatedForDate: string;
  lastReadAt: number | null;
  completedAt: number | null;
  createdAt: number;
};

export type ReadingInput = Omit<
  Reading,
  | "id"
  | "createdAt"
  | "wordCount"
  | "estimatedReadTime"
  | "status"
  | "readProgress"
  | "currentSentenceIndex"
  | "isBookmarked"
  | "isDeleted"
  | "lastReadAt"
  | "completedAt"
>;

export type GeneratedReading = Pick<
  Reading,
  "title" | "topic" | "hook" | "medium" | "sources"
> & {
  paragraphs: Array<{
    text: string;
    translation: string;
    sentences: Array<{ text: string; translation: string }>;
  }>;
};

export type DailyDeliveryDecision = {
  requestedCount: number;
  reason: "ready" | "onboarding_incomplete" | "profile_incomplete" | "backlog_full";
};

/** A coached workflow that owns both generation state and its resulting text. */
export type ReadingLabSession = Doc<"readingLabPieces">;

export type ReadingSelection = {
  text: string;
  context: string;
  position: { x: number; y: number };
};

export type SelectedReadingPassage = Pick<ReadingSelection, "text" | "context">;

export type ReadingPlaybackSegment = {
  id: string;
  text: string;
  language?: string;
};

export type ReadingPosition = {
  paragraphIndex: number;
  sentenceIndex: number;
};
