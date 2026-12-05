export type ReadingQuickAction = "main_idea" | "vocabulary" | "grammar" | "discuss";
export type GeneralConversationQuickAction = "simplify" | "explain_more" | "help_reply";
export type SceneDescriptionQuickAction = "scene_observe" | "scene_spatial" | "scene_infer" | "scene_vocabulary";
export type FocusQuickAction =
  | "term_nuance"
  | "term_memory"
  | "term_use"
  | "terms_connect"
  | "terms_compare"
  | "terms_use"
  | ReadingQuickAction;

export const READING_QUICK_ACTION_MESSAGES: Record<ReadingQuickAction, string> = {
  main_idea: "Help me find the main idea of this reading.",
  vocabulary: "Show me useful vocabulary from this reading.",
  grammar: "Teach me one useful grammar point from this reading.",
  discuss: "Ask me a question about the ideas in this reading.",
};

export const READING_QUICK_ACTIONS: Array<{ id: ReadingQuickAction; label: string }> = [
  { id: "main_idea", label: "Main idea" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "grammar", label: "Grammar" },
  { id: "discuss", label: "Discuss" },
];

export const GENERAL_CONVERSATION_QUICK_ACTION_MESSAGES: Record<GeneralConversationQuickAction, string> = {
  simplify: "Say that again in simpler language.",
  explain_more: "Explain that a little more.",
  help_reply: "Help me think of a response.",
};

export const GENERAL_CONVERSATION_QUICK_ACTIONS: Array<{ id: GeneralConversationQuickAction; label: string }> = [
  { id: "simplify", label: "Simplify" },
  { id: "explain_more", label: "Explain more" },
  { id: "help_reply", label: "Help me reply" },
];

export const SCENE_DESCRIPTION_QUICK_ACTION_MESSAGES: Record<SceneDescriptionQuickAction, string> = {
  scene_observe: "Help me begin with one thing I can see.",
  scene_spatial: "Help me add the next useful detail to my scene description.",
  scene_infer: "Ask me what might be happening in the scene.",
  scene_vocabulary: "Give me a few useful words for this scene.",
};

export function sceneDescriptionQuickActionState(learnerTurnCount: number) {
  const hasStarted = learnerTurnCount > 0;
  return {
    development: hasStarted
      ? { id: "scene_spatial" as const, label: "Help me say more", compactLabel: "Say more" }
      : { id: "scene_observe" as const, label: "Help me begin", compactLabel: "Begin" },
    vocabulary: {
      id: "scene_vocabulary" as const,
      label: hasStarted ? "More useful words" : "Useful words",
      compactLabel: hasStarted ? "More words" : "Words",
    },
  };
}

export const FOCUS_QUICK_ACTION_MESSAGES: Record<FocusQuickAction, string> = {
  term_nuance: "Help me understand the nuance of this term.",
  term_memory: "Help me make this term memorable.",
  term_use: "Help me use this term naturally.",
  terms_connect: "Show me a useful connection between these terms.",
  terms_compare: "Help me compare these terms.",
  terms_use: "Start a conversation where I can use these terms.",
  ...READING_QUICK_ACTION_MESSAGES,
};
