import type { Id } from "../../../convex/_generated/dataModel";
import type { LanguageCode } from "@/domains/learning-profile/languages";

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
      termIds: Id<"terms">[];
    }
  | {
      kind: "reading";
      source: ConversationFocusSource;
      readingId: Id<"digestItems">;
      selectedText?: string;
      contextSentence?: string;
    };

export type ConversationFocusPreview =
  | {
      kind: "terms";
      status: ConversationFocusStatus;
      source: ConversationFocusSource;
      language: LanguageCode;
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
      language: LanguageCode;
      attachedAt: number;
      openingStatus: ConversationFocusOpeningStatus;
      readingId: Id<"digestItems">;
      title: string;
      origin: "daily" | "imported";
      hasPassage: boolean;
      available: boolean;
      readProgress?: number;
    };
