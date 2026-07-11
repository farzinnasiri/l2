const CONTEXT_WORD_COUNT = 5;
const SENTENCE_ENDER = /[.!?;]/;

/**
 * Returns a compact context window around a selection without crossing a
 * sentence boundary. This is the context stored with explained terms.
 */
export function extractSentenceSelectionContext(
  fullText: string,
  selectionStart: number,
  selectionLength: number,
): string {
  let sentenceStart = 0;
  for (let index = selectionStart - 1; index >= 0; index -= 1) {
    if (SENTENCE_ENDER.test(fullText[index])) {
      sentenceStart = index + 1;
      while (sentenceStart < selectionStart && /\s/.test(fullText[sentenceStart])) {
        sentenceStart += 1;
      }
      break;
    }
  }

  let sentenceEnd = fullText.length;
  for (let index = selectionStart; index < fullText.length; index += 1) {
    if (SENTENCE_ENDER.test(fullText[index])) {
      sentenceEnd = index + 1;
      break;
    }
  }

  const sentence = fullText.slice(sentenceStart, sentenceEnd);
  const relativeStart = Math.max(0, selectionStart - sentenceStart);
  const relativeEnd = Math.min(sentence.length, relativeStart + selectionLength);
  const words = [...sentence.matchAll(/\S+/g)];
  const selectedWordIndexes = words
    .map((word, index) => {
      const wordStart = word.index ?? 0;
      const wordEnd = wordStart + word[0].length;
      return wordEnd > relativeStart && wordStart < relativeEnd ? index : -1;
    })
    .filter((index) => index >= 0);

  if (selectedWordIndexes.length === 0) return sentence.trim();

  const firstWord = selectedWordIndexes[0];
  const lastWord = selectedWordIndexes[selectedWordIndexes.length - 1];
  const windowStartWord = Math.max(0, firstWord - CONTEXT_WORD_COUNT);
  const windowEndWord = Math.min(words.length - 1, lastWord + CONTEXT_WORD_COUNT);
  const contextStart = words[windowStartWord].index ?? 0;
  const contextEnd = (words[windowEndWord].index ?? 0) + words[windowEndWord][0].length;

  return `${windowStartWord > 0 ? "... " : ""}${sentence.slice(contextStart, contextEnd).trim()}${windowEndWord < words.length - 1 ? " ..." : ""}`;
}

export function extractSelectionContext(fullText: string, selectedText: string): string {
  const normalizedText = fullText.replace(/\s+/g, " ").trim();
  const normalizedSelection = selectedText.replace(/\s+/g, " ").trim();
  const selectionStart = normalizedText.indexOf(normalizedSelection);

  if (selectionStart === -1) return normalizedSelection;

  return extractSentenceSelectionContext(normalizedText, selectionStart, normalizedSelection.length);
}
