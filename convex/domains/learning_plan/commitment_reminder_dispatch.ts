export type ReminderSendDisposition =
  | "enqueued"
  | "already_enqueued"
  | "skipped";

export type ReminderDispatchSummary = {
  attempted: number;
  enqueued: number;
  skipped: number;
  alreadyEnqueued: number;
  failed: number;
  firstFailedProfileId?: string;
  firstFailedPhase?: string;
  firstError?: string;
};

export async function dispatchReminderCandidates<
  T extends { learningProfileId: string },
>(
  items: readonly T[],
  send: (item: T) => Promise<ReminderSendDisposition>,
): Promise<ReminderDispatchSummary> {
  const summary: ReminderDispatchSummary = {
    attempted: 0,
    enqueued: 0,
    skipped: 0,
    alreadyEnqueued: 0,
    failed: 0,
  };
  for (const item of items) {
    summary.attempted += 1;
    try {
      const disposition = await send(item);
      if (disposition === "enqueued") summary.enqueued += 1;
      else if (disposition === "already_enqueued") summary.alreadyEnqueued += 1;
      else summary.skipped += 1;
    } catch (error) {
      summary.failed += 1;
      if (!summary.firstFailedProfileId) {
        summary.firstFailedProfileId = item.learningProfileId;
        summary.firstFailedPhase = "send";
        summary.firstError =
          error instanceof Error ? error.message : "Unknown reminder send error";
      }
    }
  }
  return summary;
}
