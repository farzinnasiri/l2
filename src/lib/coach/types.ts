import type { Doc } from "../../../convex/_generated/dataModel";
import type { ChatMessage } from "@/types/chat";

export type CoachProfile = Doc<"users">;
export type ReadingLabPiece = Doc<"readingLabPieces">;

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
  | "help_reply";

export type CoachTurnContext = {
  profile: CoachProfile;
  targetLanguage: string;
  userMessage: string;
  history: ChatMessage[];
  flow: CoachFlowContext;
  quickAction?: CoachQuickAction;
};
