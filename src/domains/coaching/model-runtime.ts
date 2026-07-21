import type { Doc } from "../../../convex/_generated/dataModel";
import type { CoachMessage } from "@/domains/coaching/model";
import type { ConversationFocusSource } from "@/domains/coaching/model-focus";
import type { LanguageCode } from "@/domains/learning-profile/languages";
import type { ReadingLabSession } from "@/domains/reading/model";

export type CoachProfile = Doc<"users"> & {
    learningProfileId: Doc<"learningProfiles">["_id"];
    learningLanguage: Doc<"learningProfiles">["language"];
    proficiencyLevel: NonNullable<Doc<"learningProfiles">["proficiency"]>;
    interestAreas: NonNullable<Doc<"learningProfiles">["domains"]>;
    interests: NonNullable<Doc<"learningProfiles">["interests"]>;
    coachStyle: NonNullable<Doc<"learningProfiles">["persona"]>;
    learningGoals: NonNullable<Doc<"learningProfiles">["learningGoals"]>;
    trainingRhythm: NonNullable<Doc<"learningProfiles">["trainingRhythm"]>;
    exposureChannels: NonNullable<Doc<"learningProfiles">["exposureChannels"]>;
    accessPlanKey: string;
  };
export type ResolvedConversationFocus =
  | {
      kind: "terms";
      source: ConversationFocusSource;
      language: LanguageCode;
      attachedAt: number;
      missingCount: number;
      available: boolean;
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
      focusedTurnCount?: number;
      reading: Doc<"digestItems">;
    };

export type CoachFlowContext =
  | { kind: "general" }
  | {
      kind: "reading_lab";
      session: ReadingLabSession;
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
  learningLanguage: string;
  userMessage: string;
  history: CoachMessage[];
  flow: CoachFlowContext;
  quickAction?: CoachQuickAction;
  conversationFocus?: ResolvedConversationFocus;
  openingInstruction?: string;
  coachBrief?: string;
};
