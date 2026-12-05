export type ExamSection =
  "language" | "reading" | "listening" | "writing" | "speaking";
export type ExamLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;
type TaskBase = {
  id: string;
  level: ExamLevel;
  section: ExamSection;
  title: string;
  instruction: string;
  capability: string;
  estimatedSeconds: number;
};
export type ExamQuestion = {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};
export type ItalianExamTask = TaskBase &
  (
    | {
        kind: "choice" | "gap";
        prompt: string;
        options: string[];
        answerIndex: number;
        explanation: string;
      }
    | { kind: "comprehension"; passage: string; questions: ExamQuestion[] }
    | {
        kind: "production";
        prompt: string;
        minWords: number;
        maxWords: number;
        criteria: string[];
        sampleResponse: string;
      }
  );
export type PublicExamTask = TaskBase &
  (
    | { kind: "choice" | "gap"; prompt: string; options: string[] }
    | {
        kind: "comprehension";
        passage?: string;
        questions: Array<Pick<ExamQuestion, "id" | "prompt" | "options">>;
      }
    | { kind: "production"; prompt: string; minWords: number; maxWords: number }
  );
export type ExamResponse = {
  taskId: string;
  choices: number[];
  text: string;
  audioBase64?: string;
  mimeType?: string;
  audioSeconds?: number;
  playbackCount?: number;
  audioStorageId?: string;
  audioUrl?: string;
  listeningAudioUrl?: string;
};
export type ExaminationApplication = {
  applied: boolean;
  level: number;
  progress: number;
  reason: "completed" | "incomplete" | "profile_changed";
  lowerChoice: "pending" | "kept" | "lowered" | null;
};
export type ExamTaskResult = {
  taskId: string;
  section: ExamSection;
  level: number;
  score: number | null;
  feedback: string;
  evidence: string;
  pronunciationAssessed: false;
};
export type ExamReport = {
  id: string;
  completedAt: number;
  startingLevel: number;
  assessedLevel: number;
  score: number | null;
  sections: Array<{
    section: ExamSection;
    score: number | null;
    assessedTasks: number;
    totalTasks: number;
  }>;
  tasks: ExamTaskResult[];
  strengths: string[];
  priorities: string[];
  feedback: string;
  complete: boolean;
  progression: {
    decision: "advance" | "stay" | "offer_lower" | "incomplete";
    previousProgress: number;
    proposedProgress: number;
    progressDelta: number;
    proposedLevel: number;
    decreaseCap: number;
    nextAvailableAt: number;
  };
};
export const EXAM_SECTIONS: Array<{
  id: ExamSection;
  label: string;
  minutes: number;
  description: string;
}> = [
  {
    id: "language",
    label: "Language in context",
    minutes: 3,
    description: "Choose and complete meaningful phrases.",
  },
  {
    id: "reading",
    label: "Reading",
    minutes: 4,
    description: "Understand messages, details, and intent.",
  },
  {
    id: "listening",
    label: "Listening",
    minutes: 4,
    description: "Follow short recordings without a transcript.",
  },
  {
    id: "writing",
    label: "Writing",
    minutes: 6,
    description: "Write two brief, purposeful responses.",
  },
  {
    id: "speaking",
    label: "Speaking",
    minutes: 5,
    description: "Record two responses to a situation.",
  },
];
