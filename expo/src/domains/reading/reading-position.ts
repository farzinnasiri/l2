import type { ReadingParagraph, ReadingSentence } from "@backend/domains/reading/model";

export function paragraphSentences(paragraph: ReadingParagraph): ReadingSentence[] {
  return paragraph.sentences.length
    ? paragraph.sentences
    : [{ index: 0, text: paragraph.text, translation: paragraph.translation }];
}

/** Persisted indexes address the flattened source sentences, excluding translations. */
export function readingPassages(paragraphs: ReadingParagraph[]) {
  const sentences: ReadingSentence[] = [];
  const paragraphStarts: number[] = [];
  const paragraphForSentence: number[] = [];
  paragraphs.forEach((paragraph, paragraphIndex) => {
    paragraphStarts.push(sentences.length);
    for (const sentence of paragraphSentences(paragraph)) {
      sentences.push(sentence);
      paragraphForSentence.push(paragraphIndex);
    }
  });
  return { sentences, paragraphStarts, paragraphForSentence };
}

export function resumeSentenceIndex(index: number, progress: number, count: number, paragraphStarts: number[]) {
  const global = Number.isFinite(index) ? Math.max(0, Math.min(Math.trunc(index), count - 1)) : 0;
  const legacy = paragraphStarts[index];
  // Earlier paragraph mode stored an ordinal. Convert it only when the saved
  // percentage identifies that encoding without contradicting a global index.
  if (legacy !== undefined && progress !== sentenceProgress(global, count)) {
    const percentage = 100 * index / paragraphStarts.length;
    if (progress === Math.floor(percentage) || progress === Math.round(percentage)) return legacy;
  }
  return global;
}

export function sentenceProgress(index: number, count: number) {
  return Math.min(99, Math.round(100 * index / Math.max(1, count)));
}
