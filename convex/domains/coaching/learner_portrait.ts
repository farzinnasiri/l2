/**
 * L2's running picture of the learner as a person, kept between conversations.
 *
 * Conversation recall searches past chats with the words of the current
 * message, so it can only answer when the learner names a topic. The portrait
 * is what lets L2 bring a topic up itself: what is happening in the learner's
 * life, what is coming up, open threads, shared jokes, and what L2 wants to
 * find out next. A background writer folds new General Conversation messages
 * into it; every ordinary chat turn reads it.
 */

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
  /** Local date of the conversation, YYYY-MM-DD. */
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
  /** New learner messages that trigger a refresh while a conversation is going. */
  refreshAfterLearnerMessages: 4,
  /** Messages read in one refresh. Older unprocessed messages wait for the next run. */
  messagesPerRefresh: 80,
  /** A refresh claim older than this is treated as abandoned. */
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

/**
 * Refresh during a conversation every few learner messages, and catch the tail
 * of an earlier conversation when a new one begins.
 */
export function shouldRefreshLearnerPortrait(input: {
  unprocessedLearnerMessages: number;
  currentConversationHasUnprocessedOnly: boolean;
}) {
  if (input.unprocessedLearnerMessages <= 0) return false;
  if (input.unprocessedLearnerMessages >= LEARNER_PORTRAIT_LIMITS.refreshAfterLearnerMessages) return true;
  return !input.currentConversationHasUnprocessedOnly;
}
