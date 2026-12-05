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
  examples: Array<{ text: string; translation: string }>;
};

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
