export type CanonicalImportedReading = {
  title: string;
  topic: string;
  paragraphs: Array<{
    text: string;
    translation: string;
    index: number;
    sentences: Array<{ text: string; translation: string; index: number }>;
  }>;
};

function wordCount(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export function preservedWordRatio(
  sourceText: string,
  reading: CanonicalImportedReading,
): number {
  const sourceWords = wordCount(sourceText);
  if (sourceWords === 0) return 1;
  const readingWords = reading.paragraphs.reduce(
    (total, paragraph) => total + wordCount(paragraph.text),
    0,
  );
  return readingWords / sourceWords;
}

/** Rejects structurally valid AI output when it silently loses source text. */
export function assertImportPreserved(
  sourceText: string,
  reading: CanonicalImportedReading,
): void {
  const ratio = preservedWordRatio(sourceText, reading);
  if (ratio < 0.75) {
    throw new Error(
      `Reading preparation discarded too much source text (${Math.round(ratio * 100)}% preserved).`,
    );
  }
}
