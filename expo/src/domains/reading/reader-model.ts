import { extractSentenceSelectionContext } from "@l2/domains/reading/selection";

export const feedTabs = [
  { filter: "unread", label: "For You", empty: "New Readings will appear here." },
  { filter: "imports", label: "My Imports", empty: "Readings you import will appear here." },
  { filter: "lab", label: "Reading Lab", empty: "Readings from your Reading Lab sessions will appear here." },
  { filter: "archived", label: "Archive", empty: "Completed Readings will appear here." },
  { filter: "bookmarked", label: "Bookmarks", empty: "Readings you bookmark will appear here." },
] as const;

export function readingMinutes(seconds: number) {
  return Math.max(1, Math.ceil(seconds / 60));
}

export function readingWords(text: string) {
  return [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'-][\p{L}\p{M}\p{N}]+)*/gu)].map(
    (word) => ({ start: word.index, end: word.index + word[0].length }),
  );
}

export function readingSelection(sentence: string, wordIndex: number, length: number) {
  const words = readingWords(sentence);
  const start = words[wordIndex].start;
  const end = words[Math.min(words.length - 1, wordIndex + length - 1)].end;
  const text = sentence.slice(start, end).replace(/\s+/g, " ");
  const context = extractSentenceSelectionContext(sentence, start, end - start).replace(/\s+/g, " ");
  return {
    text,
    // A period in an abbreviation can make the context window end mid-selection.
    context: context.includes(text) ? context : text,
    maxLength: Math.min(5, words.length - wordIndex),
  };
}
