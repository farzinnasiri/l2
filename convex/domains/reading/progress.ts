export type ReadingProgressSnapshot = {
  readProgress: number;
  currentSentenceIndex: number;
  status: "unread" | "in_progress" | "complete";
  completedAt: number | null;
};

export type ReadingProgressCommand = {
  progress: number;
  currentSentenceIndex: number;
};

export type ReadingProgressChange =
  | { kind: "unchanged" }
  | {
      kind: "update";
      completedNow: boolean;
      patch: {
        readProgress: number;
        currentSentenceIndex: number;
        lastReadAt: number;
        status: "in_progress" | "complete";
        completedAt: number | null;
      };
    };

export function readingProgressChange(
  current: ReadingProgressSnapshot,
  command: ReadingProgressCommand,
  now: number,
): ReadingProgressChange {
  const status = command.progress >= 100 ? "complete" : "in_progress";
  if (
    current.readProgress === command.progress
    && current.currentSentenceIndex === command.currentSentenceIndex
    && current.status === status
  ) {
    return { kind: "unchanged" };
  }

  return {
    kind: "update",
    completedNow: status === "complete" && current.status !== "complete",
    patch: {
      readProgress: command.progress,
      currentSentenceIndex: command.currentSentenceIndex,
      lastReadAt: now,
      status,
      completedAt: status === "complete" ? now : current.completedAt,
    },
  };
}
