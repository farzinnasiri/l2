import type { Id } from "../../../_generated/dataModel";
export { L2_SURFACE_LIMITS } from "../../../../shared/coaching/surface_limits";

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
      localDate?: string;
      timeZone?: string;
      now?: number;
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
