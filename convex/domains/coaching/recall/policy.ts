import { CONVERSATION_RECALL_LIMITS } from "../../../../src/domains/coaching/policy";

const SEARCH_STOP_WORDS = new Set([
  "about", "after", "again", "also", "and", "are", "but", "can", "did", "does", "for", "from", "have", "hello", "hey", "hi", "how", "into", "just", "like", "now", "said", "say", "tell", "that", "the", "then", "there", "they", "this", "was", "what", "when", "where", "which", "who", "why", "with", "would", "you", "your",
  "anche", "che", "chi", "ciao", "come", "con", "cosa", "dove", "per", "quando", "quello", "sono", "una",
  "aber", "auch", "das", "der", "die", "eine", "gesagt", "habe", "hallo", "ich", "mein", "meine", "meinen", "mit", "oder", "über", "und", "wann", "warum", "was", "wer", "wie", "wo",
  "como", "con", "cuando", "donde", "hola", "para", "pero", "por", "que", "quien", "una",
  "avec", "bonjour", "comme", "dans", "est", "mais", "pour", "quand", "que", "qui", "salut", "une", "où",
]);

function words(text: string) {
  return text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function conversationRecallSearchText(query: string) {
  return [...new Set(words(query)
    .filter((word) => (word.length >= 3 || /^\d+$/.test(word)) && !SEARCH_STOP_WORDS.has(word)))]
    .slice(0, 16)
    .join(" ");
}

export function shouldRetrieveConversationRecall(query: string) {
  const trimmed = query.trim();
  if (trimmed.length < 6) return false;
  return conversationRecallSearchText(trimmed).length > 0;
}

export function conversationRecallLearnerText(text: string) {
  const limit = CONVERSATION_RECALL_LIMITS.indexedCharactersPerSpeaker;
  const bounded = text.slice(0, limit);
  return bounded.length === text.length ? bounded : `${bounded}\n[source continues in the original conversation]`;
}

const SOURCE_TRUNCATION_MARKER = /\n\[source continues in the original conversation\]\s*$/u;
const QUESTION_OPENERS = new Set([
  "what", "where", "when", "why", "who", "how", "which",
  "chi", "cosa", "come", "dove", "quando", "perché", "perche", "quale", "quali", "quanto", "quanta", "quanti", "quante",
  "wer", "was", "wann", "wo", "warum", "wie", "welche", "welcher", "welches",
  "quién", "quien", "qué", "que", "cuándo", "cuando", "dónde", "donde", "porqué", "porque", "cómo", "como", "cuál", "cual", "cuáles", "cuales",
  "qui", "quoi", "quand", "où", "ou", "pourquoi", "comment", "quel", "quelle", "quels", "quelles",
]);
const QUESTION_LEADING_FILLERS = new Set([
  "and", "but", "wait",
  "allora", "aspetta", "e", "ma",
  "aber", "also", "und",
  "entonces", "espera", "pero", "y",
  "alors", "attends", "et", "mais",
]);

export function isConversationRecallQuestionOnlyText(text: string) {
  const sourceWasTruncated = SOURCE_TRUNCATION_MARKER.test(text);
  const normalized = text
    .replace(SOURCE_TRUNCATION_MARKER, "")
    .replace(/[^\p{L}\p{N}.!?]+$/gu, "")
    .trim();
  const sentences = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/gu)
    ?.map((sentence) => sentence.trim())
    .filter(Boolean) ?? [];
  if (sourceWasTruncated && sentences.length > 1 && !/[.!?]$/u.test(sentences.at(-1)!)) {
    sentences.pop();
  }
  const openingWords = words(normalized);
  let openingWord = openingWords[0];
  while (openingWord && QUESTION_LEADING_FILLERS.has(openingWord)) {
    openingWords.shift();
    openingWord = openingWords[0];
  }
  return openingWord !== undefined && QUESTION_OPENERS.has(openingWord) && sentences.length > 0 && sentences.every((sentence) => {
    const ending = sentence.match(/[.!?]+$/u)?.[0];
    return ending?.includes("?") ?? false;
  });
}

export function conversationRecallVectorPartition(
  learningProfileId: string,
  embeddingVersion: number,
) {
  return `${learningProfileId}:v${embeddingVersion}`;
}

export type ConversationRecallCandidate = {
  id: string;
  sourceConversationId: string;
  sourceCreatedAt: number;
  text: string;
  lexicalRank?: number;
  vectorRank?: number;
  vectorScore?: number;
};

function candidateScore(candidate: ConversationRecallCandidate) {
  const vectorScore = candidate.vectorScore !== undefined
    && candidate.vectorScore >= CONVERSATION_RECALL_LIMITS.vectorScoreThreshold
    ? candidate.vectorScore
    : 0;
  const lexicalScore = candidate.lexicalRank === undefined
    ? 0
    : 0.15 / (candidate.lexicalRank + 1);
  return vectorScore + lexicalScore;
}

function isQuestionOnlySource(candidate: ConversationRecallCandidate) {
  const source = candidate.text.replace(/^Learner said:\s*/u, "").trim();
  return isConversationRecallQuestionOnlyText(source);
}

function isRelevant(candidate: ConversationRecallCandidate) {
  return !isQuestionOnlySource(candidate) && (candidate.lexicalRank !== undefined
    || (candidate.vectorScore ?? 0) >= CONVERSATION_RECALL_LIMITS.vectorScoreThreshold);
}

export function selectConversationRecallCandidates(candidates: ConversationRecallCandidate[]) {
  const sorted = candidates.filter(isRelevant).sort((left, right) => {
    const scoreDifference = candidateScore(right) - candidateScore(left);
    if (Math.abs(scoreDifference) > CONVERSATION_RECALL_LIMITS.nearbyScoreDifference) {
      return scoreDifference;
    }
    return right.sourceCreatedAt - left.sourceCreatedAt;
  });
  const excerptLimit = Math.floor(
    CONVERSATION_RECALL_LIMITS.promptCharacters / CONVERSATION_RECALL_LIMITS.promptExcerpts,
  );
  const selected = sorted.slice(0, CONVERSATION_RECALL_LIMITS.promptExcerpts);
  return selected.map((candidate) => ({
    ...candidate,
    text: candidate.text.length <= excerptLimit
      ? candidate.text
      : `${candidate.text.slice(0, excerptLimit)}\n[source excerpt ends here]`,
  }));
}
