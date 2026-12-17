export type SceneDescriptionDifficulty = "simple" | "adaptive" | "challenge";
export type SceneDescriptionComplexity = "focused" | "layered" | "bustling";
export type SceneDescriptionStyle = "documentary" | "cinematic" | "gouache" | "cut_paper" | "clay";

export type SceneExample = { text: string; translation: string };

/** A pattern the learner can reuse. `frame.text` stops right before the one detail they add. */
export type SceneStructure = {
  name: string;
  pattern: string;
  explanation: string;
  forms: string[];
  examples: SceneExample[];
  frame: { text: string; prompt: string; instruction: string; hints: string[] };
};

export type SceneWordKind = "thing" | "action" | "detail" | "connector";
export type SceneWord = { text: string; meaning: string; kind: SceneWordKind };
export type ScenePhotoDetail = { x: number; y: number; text: string; meaning: string; phrase: string; translation: string };

/** Prepared once with the scene, so Words and Structure open instantly. */
export type SceneLesson = { structures: SceneStructure[]; words: SceneWord[] };

/** "Why?" on one of L2's corrections. */
export type SceneExplanation = {
  title: string;
  explanation: string;
  examples: SceneExample[];
  contrast?: { instead: string; use: string };
  frame?: SceneStructure["frame"];
};

/** Help with one thought, from the smallest clue to the whole sentence. */
export type SceneSayHelp = {
  idea: string;
  word: SceneExample;
  chunk: SceneExample;
  frame: SceneStructure["frame"];
  sentence: SceneExample;
};

export const MAX_SCENE_WORDS = 24;
export const MAX_SCENE_STRUCTURE_EXAMPLES = 6;
export const MAX_SCENE_EXPLANATIONS = 8;
export const MAX_SCENE_FOCUS_CHARACTERS = 160;

export type ScenePractisedPoint = {
  label: string;
  status: "open" | "helped" | "independent";
  example?: string;
};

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
  practised?: ScenePractisedPoint[];
  /** L2's first line if the learner tries this scene again. */
  retryPrompt?: string;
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
