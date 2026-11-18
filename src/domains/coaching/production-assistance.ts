export type ProductionAssistanceSurface = "general_chat" | "guided_learning" | "reading_lab" | "roleplay" | "scene_description" | "partner" | "life_episode";

export type ProductionAssistanceIntent =
  | "next_step"
  | "check"
  | "express_meaning";

export type ProductionAssistanceDepth = "chunk" | "frame" | "rescue";

export type ProductionAssistanceUsage = {
  kind: "hint" | "template" | "generated_answer" | "correction";
  depth: "partial" | "full";
};

export type ProductionSuggestionSlot = {
  prompt: string;
  instruction: string;
  hints: string[];
};

type ProductionSuggestionBase = {
  label: string;
  text: string;
  translation: string;
  assistanceDepth: ProductionAssistanceDepth;
  insertion: "append" | "replace";
};

export type ProductionSuggestion =
  | (ProductionSuggestionBase & {
      completion: "ready";
      slot: null;
    })
  | (ProductionSuggestionBase & {
      completion: "requires_input";
      slot: ProductionSuggestionSlot;
    });

export type ProductionDraftTemplate = {
  intent: "next_step" | "express_meaning";
  fixedDraft: string;
  prompt: string;
  instruction: string;
  hints: string[];
  assistanceDepth: ProductionAssistanceDepth;
};

export type NextStepAssistance = {
  kind: "next_step";
  options: ProductionSuggestion[];
};

export type DraftCheckAssistance = {
  kind: "check";
  verdict: "clear" | "suggestion" | "fix";
  label: string;
  title: string;
  explanation: string;
  replacement: string | null;
};

export type ExpressMeaningAssistance = {
  kind: "express_meaning";
  options: ProductionSuggestion[];
};

export type ProductionAssistanceResult =
  | NextStepAssistance
  | DraftCheckAssistance
  | ExpressMeaningAssistance;

export type ProductionAssistanceRequest = {
  intent: ProductionAssistanceIntent;
  surface: ProductionAssistanceSurface;
  draft: string;
  meaning?: string;
  conversationContext?: string;
  learningTarget?: string;
  requestId: string;
};

export function productionAssistanceTextKey(value: string) {
  return value
    .normalize("NFKC")
    .replace(/\s+/gu, " ")
    .trim();
}

export function productionAssistanceCheckKey(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function productionAssistanceAutoCheckCandidate(draft: string, minimumWordCount = 3) {
  const key = productionAssistanceCheckKey(draft);
  if (!key) return "";
  const wordCount = key.split(" ").length;
  return wordCount >= minimumWordCount ? key : "";
}

export function productionTemplateSlotValue(
  template: ProductionDraftTemplate,
  draft: string,
) {
  if (!draft.startsWith(template.fixedDraft)) return "";
  return draft.slice(template.fixedDraft.length).trimStart();
}

export function productionTemplateIsResolved(
  template: ProductionDraftTemplate,
  draft: string,
) {
  return /[\p{L}\p{N}]/u.test(productionTemplateSlotValue(template, draft));
}

function escapeRegularExpression(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Treats model output as an append-only suffix. Models occasionally reconstruct
 * the draft despite the prompt contract; remove that repeated prefix at the
 * boundary so callers never duplicate learner-authored text.
 */
export function extractProductionContinuation(draft: string, returnedText: string) {
  const base = draft.trim();
  const candidate = returnedText.trim();
  if (!base || !candidate) return candidate;

  const flexiblePrefix = base
    .split(/\s+/u)
    .map(escapeRegularExpression)
    .join("\\s+");
  const repeatedDraft = new RegExp(`^${flexiblePrefix}(?=$|\\s|[,.;:!?…)}\\]])`, "iu");
  const match = repeatedDraft.exec(candidate);
  return match ? candidate.slice(match[0].length).trimStart() : candidate;
}

/**
 * Slot hints are typed after a fixed frame. Remove any trailing words from the
 * frame that the model repeated at the start of a hint, so the visible example
 * is always a valid continuation rather than duplicated language.
 */
export function extractProductionSlotHint(frame: string, returnedHint: string) {
  const candidate = returnedHint.trim();
  const frameWords = frame.trim().split(/\s+/u).filter(Boolean);
  if (!candidate || frameWords.length === 0) return candidate;

  for (let size = Math.min(4, frameWords.length); size >= 1; size -= 1) {
    const flexibleSuffix = frameWords
      .slice(-size)
      .map(escapeRegularExpression)
      .join("\\s+");
    const repeatedSuffix = new RegExp(`^${flexibleSuffix}(?=$|\\s|[,.;:!?…)}\\]])`, "iu");
    const match = repeatedSuffix.exec(candidate);
    if (!match) continue;
    const remainder = candidate.slice(match[0].length).trimStart();
    if (remainder) return remainder;
  }

  return candidate;
}

export function appendProductionContinuation(draft: string, continuation: string) {
  const base = draft.trimEnd();
  const next = extractProductionContinuation(base, continuation);
  if (!base) return next;
  if (!next) return base;
  const joinsWithoutSpace = /^[,.;:!?…)}\]]/.test(next);
  return `${base}${joinsWithoutSpace ? "" : " "}${next}`;
}

/**
 * Joins learner-authored slot text without normalizing the text being edited.
 * Unlike model continuations, a live controlled input must preserve trailing
 * whitespace so pressing Space is not undone by the next React render.
 */
export function composeProductionTemplateDraft(fixedDraft: string, slotValue: string) {
  const base = fixedDraft.trimEnd();
  if (!base) return slotValue;
  if (!slotValue) return base;
  const joinsWithoutSpace = /^\s|^[,.;:!?…)}\]]/.test(slotValue);
  return `${base}${joinsWithoutSpace ? "" : " "}${slotValue}`;
}
