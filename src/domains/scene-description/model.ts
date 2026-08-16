import type { Doc, Id } from "../../../convex/_generated/dataModel";

export type SceneDescriptionDifficulty = "simple" | "adaptive" | "challenge";
export type SceneDescriptionComplexity = "focused" | "layered" | "bustling";
export type SceneDescriptionStyle = "documentary" | "cinematic" | "gouache" | "cut_paper" | "clay";

export type SceneDescriptionSession = Doc<"sceneDescriptionSessions"> & {
  imageUrl: string | null;
};

export type SceneDescriptionSessionId = Id<"sceneDescriptionSessions">;

export type SceneDescriptionReviewCriterion = {
  id: "observation" | "connection" | "expression";
  label: string;
  score: number;
  rationale: string;
  rationaleTranslation: string;
  evidence: string;
};

export type SceneDescriptionReviewTermCandidate = {
  term: string;
  meaning: string;
  contextPhrase?: string;
};

export type SceneDescriptionReview = {
  summary: string;
  summaryTranslation: string;
  score: number;
  criteria: SceneDescriptionReviewCriterion[];
  nextStep: string;
  nextStepTranslation: string;
  termCandidates: SceneDescriptionReviewTermCandidate[];
};

export const SCENE_DESCRIPTION_STYLES: ReadonlyArray<{
  id: SceneDescriptionStyle;
  label: string;
  direction: string;
}> = [
  {
    id: "documentary",
    label: "Documentary photo",
    direction: "Natural documentary photography, candid human scale, soft available light, believable materials, restrained color.",
  },
  {
    id: "cinematic",
    label: "Cinematic still",
    direction: "A grounded cinematic still, composed depth, subtle atmosphere, realistic people and objects, restrained color grading.",
  },
  {
    id: "gouache",
    label: "Editorial gouache",
    direction: "Sophisticated editorial gouache illustration, tactile brush texture, simplified but anatomically credible forms, quiet paper-toned palette.",
  },
  {
    id: "cut_paper",
    label: "Cut-paper collage",
    direction: "Refined cut-paper editorial collage, layered paper depth, crisp silhouettes, tactile fibers, restrained accent colors.",
  },
  {
    id: "clay",
    label: "Clay diorama",
    direction: "Handmade clay diorama photographed at human eye level, tactile matte surfaces, believable proportions, soft studio daylight.",
  },
] as const;

export function sceneDescriptionStyle(style: SceneDescriptionStyle) {
  const match = SCENE_DESCRIPTION_STYLES.find((candidate) => candidate.id === style);
  if (!match) throw new Error(`Unknown scene description style: ${style}`);
  return match;
}
