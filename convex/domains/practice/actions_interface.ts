"use node";

import { v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { generateTasks, type PracticeTask } from "../../../src/domains/practice/logic";
import { generateDistractors } from "../../platform/ai/service";
import { termId, type Term } from "../../../src/domains/vocabulary/model";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import type { Doc, Id } from "../../_generated/dataModel";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { shuffleRandomly } from "../../platform/random/shuffle";

const DISTRACTOR_TIMEOUT_MS = 5000;

function buildRecallOptions(correctTerm: string, generated: string[], sessionTerms: Term[]): string[] {
  const candidates = [
    correctTerm,
    ...generated,
    ...sessionTerms.map((term) => term.term),
  ];
  const unique = new Map<string, string>();
  for (const candidate of candidates) {
    const value = candidate.trim();
    if (!value || /^[-–—]+$/.test(value)) continue;
    const key = value.toLocaleLowerCase();
    if (!unique.has(key)) unique.set(key, value);
  }
  return shuffleRandomly([...unique.values()].slice(0, 4));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
    }),
  ]);
}

function termFromDoc(doc: Doc<"terms">): Term {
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

const generatePracticeTasks = action({
  args: {
    sessionId: v.id("practiceSessions"),
  },
  handler: async (ctx, args): Promise<PracticeTask[]> => {
    const preparation = await ctx.runQuery(internal.domains.practice.interface.getTermsForTaskGeneration, {
      sessionId: args.sessionId,
    }) as { userId: Id<"users">; terms: Doc<"terms">[]; language: Doc<"practiceSessions">["language"] };
    const accessPlanKey: string = await ctx.runQuery(internal.domains.access.access_plans_interface.getAccessPlanForUser, {
      userId: preparation.userId,
    });
    const termDocs = preparation.terms as Doc<"terms">[];
    const language = preparation.language;
    const terms = termDocs.map(termFromDoc);
    const wideEvent = createConvexWideEvent("practice_preparation")
      .set("practice.terms_count", terms.length)
      .set("practice.language", language)
      .startTiming("task_generation");
    wideEvent.setUser(preparation.userId);

    const level0Count = terms.filter(t => t.status === 0).length;
    const levelMidCount = terms.filter(t => t.status > 0 && t.status < 4).length;
    const masteredCount = terms.filter(t => t.status >= 4).length;

    wideEvent
      .set("practice.selection.level_0_total", level0Count)
      .set("practice.selection.mid_level", levelMidCount)
      .set("practice.selection.mastered", masteredCount);

    const tasks = generateTasks(terms, String(args.sessionId));
    wideEvent.endTiming("task_generation");
    wideEvent.set("practice.tasks.total", tasks.length);
    wideEvent.set(
      "practice.tasks.context_inference",
      tasks.filter(t => t.type === "context-inference").length,
    );
    wideEvent.set(
      "practice.tasks.meaning_recall",
      tasks.filter(t => t.type === "meaning-recall").length,
    );
    wideEvent.set(
      "practice.tasks.sentence_scramble",
      tasks.filter(t => t.type === "sentence-scramble").length,
    );
    wideEvent.set(
      "practice.tasks.audio_recall",
      tasks.filter(t => t.type === "audio-recall").length,
    );
    wideEvent.set(
      "practice.tasks.free_reconstruction",
      tasks.filter(t => t.type === "sentence-scramble" && t.variation === "free").length,
    );
    wideEvent.set(
      "practice.tasks.guided_reconstruction",
      tasks.filter(t => t.type === "sentence-scramble" && t.variation === "guided").length,
    );

    wideEvent.startTiming("distractor_generation");

    const generateTaskOptions = async () => await Promise.all(tasks.map(async (task) => {
      if (task.type !== "context-inference" && task.type !== "meaning-recall") return task;

      const meaning = task.term.meanings[task.meaningIndex];
      const recallPrompt = meaning.examples[task.exampleIndex]?.text || meaning.translation;

      try {
        const generatedOptions = await withTimeout(
          generateDistractors(task.term.term, recallPrompt, language, accessPlanKey),
          DISTRACTOR_TIMEOUT_MS,
        );
        return { ...task, options: buildRecallOptions(task.term.term, generatedOptions, terms) };
      } catch (error) {
        wideEvent.set("practice.distractor_generation_error", error instanceof Error ? error.message : String(error));
        return { ...task, options: buildRecallOptions(task.term.term, [], terms) };
      }
    }));

    const result = termDocs[0]
      ? await withL2AiTrace({
          actorId: preparation.userId,
          feature: "practice_preparation",
          properties: {
            "practice.language": language,
            "practice.terms_count": terms.length,
          },
        }, async (trace) => {
          wideEvent.set("ai.trace_id", trace.traceId);
          return await generateTaskOptions();
        })
      : await generateTaskOptions();

    wideEvent.endTiming("distractor_generation").success();
    await scheduleWideEvent(ctx, wideEvent);

    return result;
  },
});

export {
  generatePracticeTasks,
};
