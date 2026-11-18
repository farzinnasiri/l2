import type { LearnerPortrait } from "./learner-portrait";
import type { Doc } from "../../../convex/_generated/dataModel";
import type { CoachMessage, CoachMessageImage } from "@/domains/coaching/model";
import type { ConversationFocusSource } from "@/domains/coaching/model-focus";
import type { LanguageCode } from "@/domains/learning-profile/languages";
import type { ReadingLabSession } from "@/domains/reading/model";
import type { CoachSurfaceContext } from "@/domains/l2-presence/model";
import type { DailyMood } from "@/domains/learner-state/mood";
import type { PlanAwareness } from "@/domains/learning-plan/plan-awareness";
import type { DesiredLanguageSelf } from "@/domains/learning-profile/desired-language-self";

export type CoachProfile = Doc<"users"> & {
    learningProfileId: Doc<"learningProfiles">["_id"];
    learningLanguage: Doc<"learningProfiles">["language"];
    proficiencyLevel: NonNullable<Doc<"learningProfiles">["proficiency"]>;
    interestAreas: NonNullable<Doc<"learningProfiles">["domains"]>;
    interests: NonNullable<Doc<"learningProfiles">["interests"]>;
    coachStyle: NonNullable<Doc<"learningProfiles">["persona"]>;
    desiredLanguageSelf: DesiredLanguageSelf;
    languageArchetype?: string | null;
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

export type ConversationRecallContext = {
  excerpts: Array<{
    id: string;
    sourceConversationId: string;
    sourceCreatedAt: number;
    text: string;
  }>;
};

export type CoachFlowContext =
  | { kind: "general" }
  | { kind: "scene_description"; session: Doc<"sceneDescriptionSessions"> }
  | {
      kind: "reading_lab";
      session: ReadingLabSession;
      selection?: { text: string; context: string };
    };

export type CoachQuickAction =
  | "main_idea"
  | "reading_reflect"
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
  | "terms_use"
  | "practice_hint"
  | "practice_explain"
  | "practice_miss"
  | "home_next"
  | "home_minimum"
  | "reading_recommend"
  | "reading_shortest"
  | "terms_prioritize"
  | "practice_mode"
  | "reading_selection_explain"
  | "scene_observe"
  | "scene_spatial"
  | "scene_infer"
  | "scene_vocabulary"
  | "scene_check";

export type CoachTurnContext = {
  profile: CoachProfile;
  learningLanguage: string;
  userMessage: string;
  userImages?: CoachMessageImage[];
  history: CoachMessage[];
  flow: CoachFlowContext;
  quickAction?: CoachQuickAction;
  conversationFocus?: ResolvedConversationFocus;
  // A goal can finish while the general conversation remains open.
  conversationGoal?: {
    kind: "catch_up";
    context: import("../learning-plan/catch-up").CatchUpPromptContext;
  };
  openingInstruction?: string;
  coachBrief?: string;
  surfaceContext?: CoachSurfaceContext;
  conversationRecall?: ConversationRecallContext;
  dailyMood?: DailyMood;
  planAwareness?: PlanAwareness | null;
  learnerPortrait?: LearnerPortrait & { updatedAt: number };
  timeZone?: string;
  phrasePackNote?: string;
};
