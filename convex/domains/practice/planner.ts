import type { Doc } from "../../_generated/dataModel";
import { termId, type Term } from "../../../shared/vocabulary/model";
import type { PracticeTask } from "../../../shared/practice/logic";
import { findExactTermRange } from "../../../shared/practice/recall";
import { createSentenceScramblePrompt } from "../../../shared/practice/sentence_scramble";
import { shuffleDeterministically } from "../../../shared/practice/deterministic_shuffle";
import { RECOGNITION_CEILING } from "../vocabulary/policy";

type PracticeSettings = Pick<Doc<"practiceSessions">, "difficulty" | "familiarWords">;

const MAX_CONTEXT_WORDS = 8;

export function termFromDoc(doc: Doc<"terms">): Term {
  return {
    id: termId(String(doc._id)),
    term: doc.term,
    termLower: doc.termLower,
    meanings: doc.meanings,
    notes: doc.notes,
    favorite: doc.favorite,
    status: doc.status,
    reviewCount: doc.reviewCount,
    lastReviewedAt: doc.lastReviewedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function contextWords(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function contextWithTargetHidden(text: string, term: string) {
  if (text.split(/\s+/).length > MAX_CONTEXT_WORDS) return [];
  const range = findExactTermRange(text, term);
  if (!range) return [];
  const context = text.slice(0, range.start) + " " + text.slice(range.end);
  return findExactTermRange(context, term) ? [] : contextWords(context);
}

export function wordsForPracticeContexts(terms: Doc<"terms">[]) {
  return new Set(terms.flatMap(term => term.meanings.flatMap(meaning =>
    meaning.examples.flatMap(example => contextWithTargetHidden(example.text.trim(), term.term)))));
}

function rankedContexts(term: Term, familiar: Set<string>, seed: string) {
  const examples = term.meanings.flatMap((meaning, meaningIndex) =>
    meaning.examples.flatMap((example, exampleIndex) => {
      const text = example.text.trim();
      const words = contextWithTargetHidden(text, term.term);
      if (!words.length) return [];
      const unknown = words.filter(word => !familiar.has(word)).length;
      const reconstruct = /\s/.test(text) && unknown * 2 < words.length;
      if (!reconstruct && (words.length > 4 || !example.translation?.trim())) return [];
      return [{ text, meaningIndex, exampleIndex, unknown, reconstruct }];
    }));
  return shuffleDeterministically(examples, seed).sort((a, b) => a.unknown - b.unknown);
}

export function generateTasks(
  terms: Term[],
  sessionSeed: string,
  { difficulty = "balanced", familiarWords = [] }: PracticeSettings = {},
): PracticeTask[] {
  const familiar = new Set(familiarWords);
  const first: PracticeTask[] = [];
  const second: PracticeTask[] = [];
  const variations = shuffleDeterministically<"guided" | "free" | "listen" | "transcribe">(
    ["guided", "free", "listen", "transcribe"], sessionSeed,
  );
  for (const [index, term] of terms.entries()) {
    const contexts = rankedContexts(term, familiar, `${sessionSeed}:${term.id}`);
    const main = contexts[0];
    const typed = term.status >= RECOGNITION_CEILING || (difficulty === "stretch" && term.status > 0);
    first.push({
      id: `${term.id}-1`,
      term,
      meaningIndex: main?.meaningIndex ?? 0,
      exampleIndex: main?.exampleIndex ?? 0,
      type: main ? "context-inference" : "meaning-recall",
      ...(typed ? { response: "typing" as const } : {}),
    });
    const canReconstruct = term.status > 0 && difficulty !== "gentle";
    const context = canReconstruct
      ? contexts.slice(1).find(item => item.reconstruct) ?? contexts.find(item => item.reconstruct)
      : undefined;
    const prompt = context && createSentenceScramblePrompt(context.text, term.term);
    const alternative = context ?? contexts[1];
    const base = {
      id: `${term.id}-2`,
      term,
      meaningIndex: alternative?.meaningIndex ?? main?.meaningIndex ?? 0,
      exampleIndex: alternative?.exampleIndex ?? main?.exampleIndex ?? 0,
    };
    if (context && prompt) {
      const variation = typed ? variations[index % variations.length] : "guided";
      if (variation === "listen") {
        second.push({ ...base, type: "audio-recall", audioText: context.text, response: "scramble", prompt });
      } else if (variation === "transcribe") {
        second.push({ ...base, type: "audio-recall", audioText: term.term, response: "typing" });
      } else {
        second.push({ ...base, type: "sentence-scramble", variation, prompt });
      }
    } else if (typed && difficulty !== "gentle" && !alternative) {
      second.push({ ...base, type: "audio-recall", audioText: term.term, response: "typing" });
    } else {
      second.push({
        ...base,
        type: alternative ? "context-inference" : "meaning-recall",
        ...(difficulty === "stretch" ? { response: "typing" as const } : {}),
      });
    }
  }
  return [...shuffleDeterministically(first, sessionSeed), ...shuffleDeterministically(second, sessionSeed)];
}

export function withRecallOptions(task: PracticeTask, distractors: string[]): PracticeTask {
  if (task.type !== "context-inference" && task.type !== "meaning-recall") return task;
  const correct = task.term.term.trim();
  const unique = new Map([[correct.toLocaleLowerCase(), correct]]);
  for (const candidate of distractors) {
    const text = candidate.trim();
    if (text && !/^[-–—]+$/.test(text) && !unique.has(text.toLocaleLowerCase())) {
      unique.set(text.toLocaleLowerCase(), text);
    }
  }
  if (unique.size > 1) {
    return { ...task, options: shuffleDeterministically([...unique.values()].slice(0, 4), `${task.id}:options`) };
  }
  return { ...task, response: "typing" };
}
