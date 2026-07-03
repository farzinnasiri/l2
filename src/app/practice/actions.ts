"use server";

import { Term } from "@/types";
import { PRACTICE_CONFIG } from "@/constants/practice-config";
import { generateTasks, PracticeTask } from "@/lib/practice-logic";
import { createWideEvent } from "@/lib/wide-events";
import { generateDistractors } from "@/lib/ai-service";

function termDate(value: number | null) {
    return value ? new Date(value) : null;
}

function isFreshlyAdded(term: Term): boolean {
    const created = termDate(term.createdAt);
    if (!created) return false;
    const hoursSince = (Date.now() - created.getTime()) / (1000 * 3600);
    return hoursSince <= PRACTICE_CONFIG.FRESH_WINDOW_HOURS;
}

export async function generatePracticeTasksAction(
    terms: Term[],
    language = "Italian",
): Promise<PracticeTask[]> {
    const wideEvent = createWideEvent("practice_session_start")
        .set("practice.terms_count", terms.length)
        .set("practice.language", language)
        .startTiming("task_generation");

    const freshAddsCount = terms.filter(t => t.status === 0 && isFreshlyAdded(t)).length;
    const staleNewCount = terms.filter(t => t.status === 0 && !isFreshlyAdded(t)).length;
    const level0Count = freshAddsCount + staleNewCount;
    const levelMidCount = terms.filter(t => t.status > 0 && t.status < 4).length;
    const masteredCount = terms.filter(t => t.status >= 4).length;

    wideEvent
        .set("practice.selection.fresh_adds", freshAddsCount)
        .set("practice.selection.stale_new", staleNewCount)
        .set("practice.selection.level_0_total", level0Count)
        .set("practice.selection.mid_level", levelMidCount)
        .set("practice.selection.mastered", masteredCount)
        .set("practice.config.cooldown_hours", PRACTICE_CONFIG.COOLDOWN_HOURS)
        .set("practice.config.fresh_window_hours", PRACTICE_CONFIG.FRESH_WINDOW_HOURS);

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
            const options = await generateDistractors(task.term.term, contextPhrase, language);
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
