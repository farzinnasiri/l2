import { BookOpen, Headphones, Languages, Mic, PenLine } from "lucide-react-native";
import { ConvexError } from "convex/values";
import { EXAM_SECTIONS, type ExamResponse, type PublicExamTask } from "@backend/domains/assessment/model";

export type ExaminationPosition = { taskIndex: number; questionIndex: number };

export function examinationError(error: unknown, fallback: string) {
  return error instanceof ConvexError && typeof error.data === "string" ? error.data : fallback;
}

export function questionCount(task: PublicExamTask) {
  return task.kind === "comprehension" ? task.questions.length : 1;
}

export function adjacentQuestion(tasks: PublicExamTask[], position: ExaminationPosition, direction: -1 | 1) {
  const { taskIndex, questionIndex } = position;
  const nextQuestion = questionIndex + direction;
  if (nextQuestion >= 0 && nextQuestion < questionCount(tasks[taskIndex])) {
    return { taskIndex, questionIndex: nextQuestion };
  }
  const nextTask = taskIndex + direction;
  if (!tasks[nextTask]) return null;
  return { taskIndex: nextTask, questionIndex: direction === 1 ? 0 : questionCount(tasks[nextTask]) - 1 };
}

export function isTaskAnswered(task: PublicExamTask, response?: ExamResponse) {
  if (!response) return false;
  if (task.section === "speaking") return !!response.audioStorageId || !!response.audioBase64;
  if (task.kind === "gap" || task.kind === "production") return !!response.text.trim();
  return Array.from({ length: questionCount(task) }, (_, index) => response.choices[index] ?? -1)
    .every((choice) => choice >= 0);
}

export const sectionIcons = { language: Languages, reading: BookOpen, listening: Headphones, writing: PenLine, speaking: Mic };

export function sectionLabel(section: PublicExamTask["section"]) {
  if (section === "language") return "Language";
  return EXAM_SECTIONS.find(({ id }) => id === section)?.label ?? section;
}

export function displayTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function displayDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
