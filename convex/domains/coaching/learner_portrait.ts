export const LEARNER_PORTRAIT_SECTIONS = [
  { key: "now", title: "What's going on in their life now" },
  { key: "comingUp", title: "Coming up (with dates)" },
  { key: "people", title: "People in their life" },
  { key: "loves", title: "What they love and are into" },
  { key: "weighsOn", title: "What weighs on them" },
  { key: "talkStyle", title: "How they talk and like to be talked to" },
  { key: "threads", title: "Open threads and shared jokes" },
  { key: "curiousAbout", title: "What L2 wants to find out next" },
  { key: "language", title: "Their language: recurring slips and recent wins" },
] as const;

export type LearnerPortraitSectionKey = (typeof LEARNER_PORTRAIT_SECTIONS)[number]["key"];

export type LearnerPortraitNotes = Record<LearnerPortraitSectionKey, string[]>;

export type LearnerPortraitConversation = {
  date: string;
  gist: string;
};

export type LearnerPortrait = {
  notes: LearnerPortraitNotes;
  recentConversations: LearnerPortraitConversation[];
};

export const LEARNER_PORTRAIT_LIMITS = {
  itemsPerSection: 8,
  itemCharacters: 220,
  recentConversations: 6,
  gistCharacters: 260,
  refreshAfterLearnerMessages: 4,
  messagesPerRefresh: 80,
  refreshLeaseMs: 3 * 60_000,
} as const;

export function emptyLearnerPortraitNotes(): LearnerPortraitNotes {
  return Object.fromEntries(LEARNER_PORTRAIT_SECTIONS.map(({ key }) => [key, []])) as unknown as LearnerPortraitNotes;
}

function boundedItems(items: readonly string[] | undefined, limit: number, characters: number) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items ?? []) {
    const item = raw.replace(/\s+/g, " ").trim().slice(0, characters);
    const key = item.toLocaleLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

export function normalizeLearnerPortrait(portrait: {
  notes: Partial<Record<LearnerPortraitSectionKey, readonly string[]>>;
  recentConversations: readonly LearnerPortraitConversation[];
}): LearnerPortrait {
  const notes = emptyLearnerPortraitNotes();
  for (const { key } of LEARNER_PORTRAIT_SECTIONS) {
    notes[key] = boundedItems(portrait.notes[key], LEARNER_PORTRAIT_LIMITS.itemsPerSection, LEARNER_PORTRAIT_LIMITS.itemCharacters);
  }
  const recentConversations = portrait.recentConversations
    .filter((conversation) => /^\d{4}-\d{2}-\d{2}$/.test(conversation.date) && conversation.gist.trim())
    .map((conversation) => ({ date: conversation.date, gist: conversation.gist.replace(/\s+/g, " ").trim().slice(0, LEARNER_PORTRAIT_LIMITS.gistCharacters) }))
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, LEARNER_PORTRAIT_LIMITS.recentConversations);
  return { notes, recentConversations };
}

export function isLearnerPortraitEmpty(portrait: LearnerPortrait) {
  return portrait.recentConversations.length === 0
    && LEARNER_PORTRAIT_SECTIONS.every(({ key }) => portrait.notes[key].length === 0);
}

export function shouldRefreshLearnerPortrait(input: {
  unprocessedLearnerMessages: number;
  currentConversationHasUnprocessedOnly: boolean;
}) {
  if (input.unprocessedLearnerMessages <= 0) return false;
  if (input.unprocessedLearnerMessages >= LEARNER_PORTRAIT_LIMITS.refreshAfterLearnerMessages) return true;
  return !input.currentConversationHasUnprocessedOnly;
}

export const LEARNER_PORTRAIT_TITLES_FOR_LEARNER: Record<LearnerPortraitSectionKey, string> = {
  now: "Your life right now",
  comingUp: "Coming up",
  people: "People in your life",
  loves: "What you love",
  weighsOn: "What weighs on you",
  talkStyle: "How you like to talk",
  threads: "Open threads",
  curiousAbout: "What L2 wants to ask you",
  language: "Your language",
};

export type LearnerPortraitKept = { section: LearnerPortraitSectionKey; text: string; source: "corrected" | "written" | "imported"; at: number };
export type LearnerPortraitForgotten = { section: LearnerPortraitSectionKey; text: string; at: number };

export const LEARNER_AUTHORITY_LIMITS = { forgotten: 300, keptPerSection: LEARNER_PORTRAIT_LIMITS.itemsPerSection } as const;

export function sameNote(left: string, right: string) {
  const key = (text: string) => text.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").replace(/[.!?…\s]+$/u, "").trim();
  return key(left) === key(right);
}

export function cleanNote(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, LEARNER_PORTRAIT_LIMITS.itemCharacters);
}

export function withLearnerAuthority(
  portrait: LearnerPortrait,
  kept: readonly LearnerPortraitKept[],
  forgotten: readonly LearnerPortraitForgotten[],
): LearnerPortrait {
  const notes = emptyLearnerPortraitNotes();
  for (const { key } of LEARNER_PORTRAIT_SECTIONS) {
    const pinned = kept.filter((item) => item.section === key).map((item) => item.text);
    const written = portrait.notes[key].filter((item) =>
      !pinned.some((text) => sameNote(text, item))
      && !forgotten.some((gone) => gone.section === key && sameNote(gone.text, item)));
    notes[key] = [...pinned, ...written].slice(0, LEARNER_PORTRAIT_LIMITS.itemsPerSection);
  }
  return { notes, recentConversations: portrait.recentConversations };
}

export const WHAT_L2_KNOWS_FORMAT = "l2.what-l2-knows";
export const WHAT_L2_KNOWS_VERSION = 1;

export function whatL2KnowsMarkdown(portrait: LearnerPortrait, exportedOn: string) {
  const sections = LEARNER_PORTRAIT_SECTIONS
    .filter(({ key }) => portrait.notes[key].length)
    .map(({ key }) => `## ${LEARNER_PORTRAIT_TITLES_FOR_LEARNER[key]}\n\n${portrait.notes[key].map((item) => `- ${item}`).join("\n")}`);
  const conversations = portrait.recentConversations.length
    ? [`## Recent conversations\n\n${portrait.recentConversations.map(({ date, gist }) => `- ${date}: ${gist}`).join("\n")}`]
    : [];
  return [`# What L2 knows\n\nExported ${exportedOn}.`, ...sections, ...conversations].join("\n\n") + "\n";
}

export function parseWhatL2Knows(json: string): LearnerPortrait | null {
  let value: unknown;
  try { value = JSON.parse(json); } catch { return null; }
  if (!value || typeof value !== "object") return null;
  const data = value as { format?: unknown; version?: unknown; notes?: unknown; recentConversations?: unknown };
  if (data.format !== WHAT_L2_KNOWS_FORMAT || data.version !== WHAT_L2_KNOWS_VERSION || !data.notes || typeof data.notes !== "object") return null;
  const notes: Partial<Record<LearnerPortraitSectionKey, string[]>> = {};
  for (const { key } of LEARNER_PORTRAIT_SECTIONS) {
    const items = (data.notes as Record<string, unknown>)[key];
    notes[key] = Array.isArray(items) ? items.filter((item): item is string => typeof item === "string") : [];
  }
  const recentConversations = Array.isArray(data.recentConversations)
    ? data.recentConversations.filter((item): item is LearnerPortraitConversation =>
      !!item && typeof item === "object" && typeof item.date === "string" && typeof item.gist === "string")
    : [];
  return normalizeLearnerPortrait({ notes, recentConversations });
}
