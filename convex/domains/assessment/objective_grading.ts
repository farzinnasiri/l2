import type {
  ExamResponse,
  ExamTaskResult,
  ItalianExamTask,
} from "../../../src/domains/assessment/model";

export function gradeObjectiveTask(
  task: Exclude<ItalianExamTask, { kind: "production" }>,
  response: ExamResponse,
): ExamTaskResult {
  const keys =
    task.kind === "comprehension"
      ? task.questions.map((question) => question.answerIndex)
      : [task.answerIndex];
  const normalize = (text: string) =>
    text.trim().normalize("NFC").toLocaleLowerCase("it");
  const selected =
    task.kind === "gap"
      ? [
          task.options.findIndex(
            (option) => normalize(option) === normalize(response.text),
          ),
        ]
      : response.choices;
  const unanswered =
    task.kind === "gap"
      ? !response.text.trim()
      : keys.some(
          (_, index) => selected[index] === undefined || selected[index] < 0,
        );
  const unplayed =
    task.section === "listening" &&
    !(response.playbackCount && response.playbackCount > 0);
  const score =
    unanswered || unplayed
      ? null
      : Math.round(
          (100 * keys.filter((key, index) => selected[index] === key).length) /
            keys.length,
        );
  const explanation =
    task.kind === "comprehension"
      ? task.questions.map((question) => question.explanation).join(" ")
      : task.explanation;
  return {
    taskId: task.id,
    section: task.section,
    level: task.level,
    score,
    feedback: unplayed
      ? "The recording was not played. Listening was not assessed."
      : unanswered
        ? "This task has unanswered responses. More evidence is needed."
        : explanation,
    evidence:
      task.kind === "gap"
        ? response.text
        : selected.map((choice) => String(choice + 1)).join(", "),
    pronunciationAssessed: false,
  };
}
