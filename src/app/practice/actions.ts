"use server";

import { Term } from "@/types";
import { generateTasks, PracticeTask } from "@/lib/practice-logic";
import { createWideEvent } from "@/lib/wide-events";
import { generateDistractors } from "@/lib/ai-service";

const DISTRACTOR_TIMEOUT_MS = 5000;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
        }),
    ]);
}

export async function generatePracticeTasksAction(
    terms: Term[],
    language = "Italian",
): Promise<PracticeTask[]> {
    const wideEvent = createWideEvent("practice_session_start")
        .set("practice.terms_count", terms.length)
        .set("practice.language", language)
        .startTiming("task_generation");

    const level0Count = terms.filter(t => t.status === 0).length;
    const levelMidCount = terms.filter(t => t.status > 0 && t.status < 4).length;
    const masteredCount = terms.filter(t => t.status >= 4).length;

    wideEvent
        .set("practice.selection.level_0_total", level0Count)
        .set("practice.selection.mid_level", levelMidCount)
        .set("practice.selection.mastered", masteredCount);

    const tasks = generateTasks(terms);
    wideEvent.endTiming("task_generation");
    wideEvent.set("practice.tasks.total", tasks.length);
    wideEvent.set(
        "practice.tasks.context_inference",
        tasks.filter(t => t.type === "context-inference").length,
    );

    wideEvent.startTiming("distractor_generation");

    const result = await Promise.all(tasks.map(async (task) => {
        if (task.type !== "context-inference") return task;

        const meaning = task.term.meanings[task.meaningIndex];
        const contextPhrase = meaning.contextPhrase || "";
        if (!contextPhrase) return task;

        try {
            const options = await withTimeout(
                generateDistractors(task.term.term, contextPhrase, language),
                DISTRACTOR_TIMEOUT_MS,
            );
            return { ...task, options };
        } catch (error) {
            wideEvent.set("practice.distractor_generation_error", error instanceof Error ? error.message : String(error));
            return task;
        }
    }));

    wideEvent
        .endTiming("distractor_generation")
        .success()
        .emit();

    return result;
}
