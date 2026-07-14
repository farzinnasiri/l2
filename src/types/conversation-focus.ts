import type { Id } from "../../convex/_generated/dataModel";

export type ConversationFocusSource =
  | "composer"
  | "term_card"
  | "term_detail"
  | "reading_header"
  | "reading_complete"
  | "reading_selection";

export type ConversationFocusOpeningStatus =
  | "not_requested"
  | "pending"
  | "complete"
  | "failed";

export type ConversationFocusStatus = "active" | "removed";

export type ConversationFocusRequest =
  | {
      kind: "terms";
      source: ConversationFocusSource;
      language: "it" | "de" | "es";
      termIds: Id<"terms">[];
    }
  | {
      kind: "reading";
      source: ConversationFocusSource;
      language: "it" | "de" | "es";
      readingId: Id<"digestItems">;
      selectedText?: string;
      contextSentence?: string;
    };

export type ConversationFocusPreview =
  | {
      kind: "terms";
      status: ConversationFocusStatus;
      source: ConversationFocusSource;
      language: "it" | "de" | "es";
      attachedAt: number;
      openingStatus: ConversationFocusOpeningStatus;
      terms: Array<{ id: Id<"terms">; term: string; translations: string[] }>;
      labels: string[];
      missingCount: number;
      available: boolean;
    }
  | {
      kind: "reading";
      status: ConversationFocusStatus;
      source: ConversationFocusSource;
      language: "it" | "de" | "es";
      attachedAt: number;
      openingStatus: ConversationFocusOpeningStatus;
      readingId: Id<"digestItems">;
      title: string;
      origin: "daily" | "imported";
      selectedText?: string;
      hasPassage: boolean;
      available: boolean;
      readProgress?: number;
    };

