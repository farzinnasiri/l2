import { A0_A1_BANK } from "../../../src/domains/assessment/italian/a0-a1";
import { A1_A2_BANK } from "../../../src/domains/assessment/italian/a1-a2";
import { B1_B2_BANK } from "../../../src/domains/assessment/italian/b1-b2";
import { C1_C2_BANK } from "../../../src/domains/assessment/italian/c1-c2";
import {
  EXAM_SECTIONS,
  type ItalianExamTask,
  type PublicExamTask,
} from "../../../src/domains/assessment/model";

export const ITALIAN_BANK = [
  ...A0_A1_BANK,
  ...A1_A2_BANK,
  ...B1_B2_BANK,
  ...C1_C2_BANK,
];

export function selectExamTasks(
  startingLevel: number,
  excludedIds: string[],
  random = Math.random,
): ItalianExamTask[] {
  const base = startingLevel;
  const next = Math.min(6, startingLevel + 1);
  const selected: ItalianExamTask[] = [];
  for (const { id: section } of EXAM_SECTIONS) {
    const levels =
      section === "language"
        ? [base, base, base, next, next, next]
        : [base, next];
    for (const level of levels) {
      const candidates = ITALIAN_BANK.filter(
        (task) =>
          task.level === level &&
          task.section === section &&
          !selected.some((picked) => picked.id === task.id),
      );
      const fresh = candidates.filter((task) => !excludedIds.includes(task.id));
      const pool = fresh.length ? fresh : candidates;
      if (!pool.length)
        throw new Error(`No Italian ${section} tasks at level ${level}.`);
      selected.push(pool[Math.floor(random() * pool.length)]);
    }
  }
  return selected;
}

export function publicTask(task: ItalianExamTask): PublicExamTask {
  const common = {
    id: task.id,
    level: task.level,
    section: task.section,
    title: task.title,
    instruction: task.instruction,
    capability: task.capability,
    estimatedSeconds: task.estimatedSeconds,
  };
  if (task.kind === "production")
    return {
      ...common,
      kind: task.kind,
      prompt: task.prompt,
      minWords: task.minWords,
      maxWords: task.maxWords,
    };
  if (task.kind === "comprehension")
    return {
      ...common,
      kind: task.kind,
      ...(task.section === "reading" ? { passage: task.passage } : {}),
      questions: task.questions.map(({ id, prompt, options }) => ({
        id,
        prompt,
        options,
      })),
    };
  return {
    ...common,
    kind: task.kind,
    prompt: task.prompt,
    options: task.options,
  };
}
