import type { Doc } from "../../../convex/_generated/dataModel";
import type { ChatMessage } from "@/types/chat";
import type { ConversationFocusSource } from "@/types/conversation-focus";
import type { LanguageCode } from "@/constants/languages";

export type CoachProfile = Doc<"users">;
export type ReadingLabPiece = Doc<"readingLabPieces">;

export type ResolvedConversationFocus =
  | {
      kind: "terms";
      source: ConversationFocusSource;
      language: LanguageCode;
      attachedAt: number;
      missingCount: number;
      available: boolean;
      hasMessages?: boolean;
      focusedTurnCount?: number;
      terms: Array<Pick<Doc<"terms">, "_id" | "term" | "meanings" | "notes">>;
    }
  | {
      kind: "reading";
      source: ConversationFocusSource;
      language: LanguageCode;
      attachedAt: number;
      selectedText?: string;
      contextSentence?: string;
      available: boolean;
      hasMessages?: boolean;
      focusedTurnCount?: number;
      reading: Doc<"digestItems">;
    };

export type CoachFlowContext =
  | { kind: "general" }
  | {
      kind: "reading_lab";
      piece: ReadingLabPiece;
    };

export type CoachQuickAction =
  | "main_idea"
  | "vocabulary"
  | "grammar"
  | "discuss"
  | "simplify"
  | "explain_more"
  | "help_reply"
  | "term_nuance"
  | "term_memory"
  | "term_use"
  | "terms_connect"
  | "terms_compare"
  | "terms_use";

export type CoachTurnContext = {
  profile: CoachProfile;
  targetLanguage: string;
  userMessage: string;
  history: ChatMessage[];
  flow: CoachFlowContext;
  quickAction?: CoachQuickAction;
  conversationFocus?: ResolvedConversationFocus;
  openingInstruction?: string;
};
