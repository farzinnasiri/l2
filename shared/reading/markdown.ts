const BLOCK_MARKER = /^\s{0,3}(?:#{1,6}\s+|>\s?|[-+*]\s+|\d+[.)]\s+)/gm;

/**
 * Produces the source-language text used by TTS, sentence alignment, and word
 * counts without asking callers to understand the Markdown representation.
 */
export function readingMarkdownToPlainText(markdown: string) {
  return markdown
    .replace(/```[^\n]*\n([\s\S]*?)```/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(BLOCK_MARKER, "")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
    .replace(/(?<!_)_([^_\n]+)_(?!_)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\\([\\`*{}\[\]()#+\-.!_>])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizedReadingText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Markdown is an optional presentation layer. Sentence text remains canonical
 * because playback and translation are aligned to it.
 * A malformed decoration must never make an otherwise usable reading fail.
 */
export function reconcileReadingMarkdown(markdown: string, sentenceTexts: string[]) {
  const canonicalText = normalizedReadingText(sentenceTexts.map((sentence) => sentence.trim()).join(" "));
  const visibleMarkdownText = normalizedReadingText(readingMarkdownToPlainText(markdown));

  return visibleMarkdownText === canonicalText ? markdown : canonicalText;
}
