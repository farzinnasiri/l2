import type { Id } from "../../../convex/_generated/dataModel";
import type { CoachQuickAction } from "@/domains/coaching/model-runtime";
import type { L2Expression } from "@/platform/sensory/model";

export const L2_SURFACE_LIMITS = {
  maxReadingListItems: 5,
  maxTermListItems: 10,
  maxMaterialChars: 12_000,
  maxAttemptChars: 600,
  maxContextChars: 16_000,
  maxFacts: 32,
  maxTransientStateItems: 12,
  maxMaterialItems: 8,
  maxFactChars: 1_000,
  maxTransientStateChars: 600,
} as const;

export type ReadingListFilter = "all" | "unread" | "imports" | "bookmarked" | "archived";
export type PracticeSurfacePhase = "setup" | "intro" | "active" | "summary";
export type PracticeSurfaceTaskType = "context-inference" | "meaning-recall" | "sentence-scramble" | "audio-recall";

export type CoachSurfaceRef =
  | {
      kind: "life";
      packId: string;
      placeId?: string;
      characterId?: string;
      missionId?: string;
      timeSlot?: string;
      clockLabel?: string;
      recentLine?: string;
    }
  | {
      kind: "home";
      localDate: string;
      timeZone: string;
      now: number;
    }
  | {
      kind: "reading_list";
      filter: ReadingListFilter;
      readingIds: Id<"digestItems">[];
    }
  | {
      kind: "reading";
      readingId: Id<"digestItems">;
      selectedText?: string;
      contextSentence?: string;
    }
  | {
      kind: "reading_lab_list";
      readingLabSessionIds: Id<"readingLabPieces">[];
    }
  | {
      kind: "reading_lab";
      readingLabSessionId: Id<"readingLabPieces">;
      selectedText?: string;
      contextSentence?: string;
    }
  | {
      kind: "practice";
      phase: PracticeSurfacePhase;
      practiceSessionId?: Id<"practiceSessions">;
      taskId?: string;
      termId?: Id<"terms">;
      taskType?: PracticeSurfaceTaskType;
      attempt?: string;
      revealed?: boolean;
      outcome?: "correct" | "incorrect";
    }
  | {
      kind: "term_library";
      filter: "all" | "favorites";
      termIds: Id<"terms">[];
    }
  | {
      kind: "term";
      termId: Id<"terms">;
    };

export type CoachSurfaceMaterial = {
  label: string;
  text: string;
  kind: "product_content" | "learner_input";
};

export type CoachSurfaceOmission = {
  code: "collection_truncated" | "content_truncated" | "input_truncated" | "reference_unavailable";
  message: string;
};

export type CoachSurfaceContext = {
  version: 2;
  kind: CoachSurfaceRef["kind"];
  label: string;
  facts: string[];
  transientState: string[];
  material: CoachSurfaceMaterial[];
  omissions: CoachSurfaceOmission[];
  diagnostics: {
    characters: number;
    truncated: boolean;
    omissionCodes: string[];
  };
  resolvedAt: number;
};

export type CoachSurfaceContextDraft = Omit<CoachSurfaceContext, "version" | "diagnostics" | "resolvedAt">;

export type OmnipresentCoachPrompt = {
  label: string;
  message: string;
  quickAction?: CoachQuickAction;
};

export type OmnipresentCoachExperience = {
  scopeKey: string;
  contextLabel: string;
  placeholder: string;
  prompts: readonly OmnipresentCoachPrompt[];
  expression: L2Expression;
  surface: CoachSurfaceRef;
  proactiveInvitation?: ProactiveInvitation;
};

export type ProactiveInvitation = {
  templateId: string;
  text: string;
};

export type OpenL2CoachRequest = {
  message?: string;
  quickAction?: CoachQuickAction;
  surface?: CoachSurfaceRef;
  contextLabel?: string;
  placeholder?: string;
  prompts?: readonly OmnipresentCoachPrompt[];
};

export function coachSurfaceScopeKey(surface: CoachSurfaceRef) {
  switch (surface.kind) {
    case "home": return "home";
    case "life": return `life:${JSON.stringify([
      surface.packId, surface.placeId, surface.characterId, surface.missionId,
    ])}`;
    case "reading_list": return `reading-list:${surface.filter}`;
    case "reading": return `reading:${surface.readingId}`;
    case "reading_lab_list": return "reading-lab-list";
    case "reading_lab": return `reading-lab:${surface.readingLabSessionId}`;
    case "practice": return surface.taskId
      ? `practice:${surface.practiceSessionId ?? "setup"}:task:${surface.taskId}`
      : `practice:${surface.practiceSessionId ?? "setup"}:${surface.phase}`;
    case "term_library": return `term-library:${surface.filter}`;
    case "term": return `term:${surface.termId}`;
  }
}
