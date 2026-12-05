import type { NaturalSpeechPack } from "./types";

/** One L2 reply, as the bubbles it sent. */
export type ReplyBubbles = string[];

/** Words too grammatical to say anything about style. */
const GRAMMATICAL_GLUE = new Set(["che"]);

const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️\s]+$/u;

function words(text: string) {
  return text.split(/\s+/).filter((token) => /\p{L}/u.test(token));
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A glue entry like "vabbè / dai / niente" is several markers; keep the shortest form of each. */
function glueVariants(pack: NaturalSpeechPack) {
  return pack.glue.flatMap((entry) => {
    const variants = entry.word
      .split("/")
      .map((variant) => variant.replace(/\(.*?\)/g, "").trim().toLowerCase())
      .filter((variant) => variant && !GRAMMATICAL_GLUE.has(variant));
    return variants.filter((variant) => !variants.some((other) => other !== variant && variant.includes(other)));
  });
}

function countMatches(text: string, phrase: string) {
  const pattern = new RegExp(`(?<!\\p{L})${escape(phrase)}(?!\\p{L})`, "giu");
  return text.match(pattern)?.length ?? 0;
}

function percent(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

function quantile(values: number[], q: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
}

/**
 * Surface signs of natural texting across a set of replies. These are smoke detectors, not a grade:
 * a high glue rate can still read as caricature, so the transcripts are always read too.
 */
export function naturalnessReport(replies: ReplyBubbles[], pack: NaturalSpeechPack) {
  const bubbles = replies.flat();
  const allText = bubbles.join("\n");
  const replyWords = replies.map((reply) => words(reply.join(" ")).length);
  const totalWords = replyWords.reduce((sum, count) => sum + count, 0);

  const glue = new Map<string, number>();
  for (const variant of glueVariants(pack)) {
    const count = countMatches(allText, variant);
    if (count) glue.set(variant, count);
  }
  const glueTotal = [...glue.values()].reduce((sum, count) => sum + count, 0);

  const assistantisms = pack.assistantisms
    .map((phrase) => ({ phrase, count: countMatches(allText, phrase.toLowerCase()) }))
    .filter((hit) => hit.count);

  const firstWords = replies.map((reply) => words(reply[0] ?? "")[0]?.toLowerCase().replace(/[^\p{L}']/gu, "") ?? "");
  const repeatedOpeners = firstWords.filter((word, index) => index > 0 && word && word === firstWords[index - 1]).length;

  return {
    replies: replies.length,
    bubbles: bubbles.length,
    bubblesPerReply: replies.length ? +(bubbles.length / replies.length).toFixed(2) : 0,
    wordsPerReply: { median: quantile(replyWords, 0.5), p90: quantile(replyWords, 0.9), max: Math.max(0, ...replyWords) },
    /** Replies a friend could send in a breath: four words or fewer in total. */
    shortRepliesPct: percent(replyWords.filter((count) => count <= 4).length, replies.length),
    /** Bubbles of one or two words, or only emoji: "cosa?", "chi??", "😂". */
    minimalBubblesPct: percent(bubbles.filter((bubble) => EMOJI_ONLY.test(bubble) || words(bubble).length <= 2).length, bubbles.length),
    emojiOnlyBubbles: bubbles.filter((bubble) => EMOJI_ONLY.test(bubble)).length,
    longBubblesPct: percent(bubbles.filter((bubble) => words(bubble).length > 25).length, bubbles.length),
    gluePer100Words: totalWords ? +((glueTotal / totalWords) * 100).toFixed(1) : 0,
    glueDistinct: glue.size,
    glueTop: [...glue].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([word, count]) => `${word}×${count}`),
    questionEndingPct: percent(replies.filter((reply) => /[?？]\s*\S{0,3}\s*$/u.test(reply.at(-1) ?? "")).length, replies.length),
    capitalStartPct: percent(bubbles.filter((bubble) => /^\p{Lu}/u.test(bubble.trim())).length, bubbles.length),
    finalPeriodPct: percent(bubbles.filter((bubble) => /[^.]\.\s*$/u.test(bubble)).length, bubbles.length),
    repeatedOpeners,
    assistantisms: assistantisms.map((hit) => `${hit.phrase}×${hit.count}`),
  };
}

export type NaturalnessReport = ReturnType<typeof naturalnessReport>;
