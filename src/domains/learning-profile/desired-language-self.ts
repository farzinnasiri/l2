export const DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT = 4;
export const DESIRED_LANGUAGE_SELF_QUALITY_LIMIT = 3;

export const DESIRED_LANGUAGE_SELF_CONTEXTS = [
  {
    id: "friendships",
    label: "New friendships",
    note: "Meet people, banter, belong",
    statement: "in new friendships",
    emoji: "🫂",
    guidance: "meeting people, banter, informal reactions, joining in, and building friendships",
  },
  {
    id: "closeness",
    label: "Love & closeness",
    note: "Say what matters, not just what works",
    statement: "in close relationships",
    emoji: "♡",
    guidance: "affection, emotional honesty, personal nuance, and conversations with people close to them",
  },
  {
    id: "work",
    label: "Work & authority",
    note: "Lead, disagree, earn trust",
    statement: "at work",
    emoji: "💼",
    guidance: "meetings, decisions, leadership, disagreement, credibility, and professional relationships",
  },
  {
    id: "independence",
    label: "Life on my own terms",
    note: "Services, appointments, bureaucracy",
    statement: "in daily life",
    emoji: "🔑",
    guidance: "appointments, services, logistics, bureaucracy, housing, and handling daily life independently",
  },
  {
    id: "heritage",
    label: "Family & heritage",
    note: "Speak across generations",
    statement: "with my family",
    emoji: "⌂",
    guidance: "family stories, intergenerational conversation, heritage, and belonging across generations",
  },
  {
    id: "culture",
    label: "Culture & ideas",
    note: "Books, film, music, debate",
    statement: "in culture and ideas",
    emoji: "📚",
    guidance: "books, film, music, current affairs, arguments, interpretation, and nuanced opinions",
  },
] as const;

export const DESIRED_LANGUAGE_SELF_QUALITIES = [
  { id: "quick_witted", label: "Quick-witted", statement: "quick-witted", emoji: "☺", guidance: "respond with timely humor and playful social awareness" },
  { id: "direct", label: "Direct", statement: "direct", emoji: "◎", guidance: "state needs, opinions, and disagreement clearly" },
  { id: "warm", label: "Warm", statement: "warm", emoji: "♡", guidance: "sound caring, open, and personally engaged" },
  { id: "reserved", label: "Reserved", statement: "reserved", emoji: "◔", guidance: "communicate with restraint without becoming distant or vague" },
  { id: "precise", label: "Precise", statement: "precise", emoji: "✧", guidance: "choose exact language and make useful distinctions" },
  { id: "diplomatic", label: "Diplomatic", statement: "diplomatic", emoji: "◯", guidance: "handle disagreement and sensitive meaning tactfully" },
  { id: "expressive", label: "Expressive", statement: "expressive", emoji: "〽", guidance: "show emotion, emphasis, and personality instead of flattening the message" },
  { id: "composed", label: "Composed", statement: "composed", emoji: "◇", guidance: "stay measured and clear under pressure" },
  { id: "authoritative", label: "Authoritative", statement: "authoritative", emoji: "♛", guidance: "sound credible, decisive, and able to lead" },
  { id: "curious", label: "Curious", statement: "curious", emoji: "⌕", guidance: "ask better questions and explore unfamiliar ideas" },
] as const;

export type DesiredLanguageSelfContext = (typeof DESIRED_LANGUAGE_SELF_CONTEXTS)[number]["id"];
export type DesiredLanguageSelfQuality = (typeof DESIRED_LANGUAGE_SELF_QUALITIES)[number]["id"];

export type DesiredLanguageSelf = {
  contexts: DesiredLanguageSelfContext[];
  qualities: DesiredLanguageSelfQuality[];
};

export const DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID = Object.fromEntries(
  DESIRED_LANGUAGE_SELF_CONTEXTS.map((option) => [option.id, option]),
) as Record<DesiredLanguageSelfContext, (typeof DESIRED_LANGUAGE_SELF_CONTEXTS)[number]>;

export const DESIRED_LANGUAGE_SELF_QUALITY_BY_ID = Object.fromEntries(
  DESIRED_LANGUAGE_SELF_QUALITIES.map((option) => [option.id, option]),
) as Record<DesiredLanguageSelfQuality, (typeof DESIRED_LANGUAGE_SELF_QUALITIES)[number]>;

function joinNaturally(parts: string[]) {
  if (parts.length < 2) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`;
}

export function desiredLanguageSelfStatement(
  languageLabel: string,
  value: DesiredLanguageSelf,
) {
  const contexts = value.contexts.map((id) => DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id].statement);
  const qualities = value.qualities.map((id) => DESIRED_LANGUAGE_SELF_QUALITY_BY_ID[id].statement);
  if (contexts.length === 0 && qualities.length === 0) return `In ${languageLabel}, I…`;
  if (qualities.length === 0) return `In ${languageLabel}, I want to show up ${joinNaturally(contexts)}.`;
  if (contexts.length === 0) return `In ${languageLabel}, I want to be ${joinNaturally(qualities)}.`;
  return `In ${languageLabel}, I want to be ${joinNaturally(qualities)} ${joinNaturally(contexts)}.`;
}

export function isCompleteDesiredLanguageSelf(value: DesiredLanguageSelf) {
  return value.contexts.length >= 1
    && value.contexts.length <= DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT
    && new Set(value.contexts).size === value.contexts.length
    && value.qualities.length >= 1
    && value.qualities.length <= DESIRED_LANGUAGE_SELF_QUALITY_LIMIT
    && new Set(value.qualities).size === value.qualities.length;
}
