import type { FunctionArgs } from "convex/server";
import type { api } from "@backend/_generated/api";

type TurnArgs = FunctionArgs<typeof api.domains.coaching.actions_interface.sendTurn>;
export type CoachSurfaceRef = NonNullable<TurnArgs["surface"]>;
export type CoachQuickAction = NonNullable<TurnArgs["quickAction"]>;

export type OmnipresentCoachPrompt = {
  label: string;
  message: string;
  quickAction?: CoachQuickAction;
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
