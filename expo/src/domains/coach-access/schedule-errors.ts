type CoachScheduleErrorData = {
  code?: string;
  availableAt?: number;
};

export type CoachScheduleSaveError = {
  code: string;
  availableAt?: number;
  message: string;
  expected: boolean;
};

function errorData(error: unknown): CoachScheduleErrorData | null {
  if (!error || typeof error !== "object" || !("data" in error)) return null;
  const data = error.data;
  return data && typeof data === "object" ? data as CoachScheduleErrorData : null;
}

function retryTime(availableAt: number) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(availableAt));
}

export function describeCoachScheduleSaveError(error: unknown): CoachScheduleSaveError {
  const data = errorData(error);
  const rawMessage = error instanceof Error ? error.message : String(error);
  const code = data?.code
    ?? rawMessage.match(/COACH_[A-Z_]+/)?.[0]
    ?? "COACH_SCHEDULE_SAVE_FAILED";

  if (code === "COACH_SCHEDULE_CHANGE_LIMIT") {
    return {
      code,
      availableAt: data?.availableAt,
      message: data?.availableAt
        ? `You’ve used all three schedule changes for this rolling week. You can change these times again ${retryTime(data.availableAt)}.`
        : "You’ve used all three schedule changes for this rolling week. Try again later.",
      expected: true,
    };
  }

  if (code === "COACH_SCHEDULE_CONFLICT") {
    return {
      code,
      message: "These times changed in another window. Refresh and try again.",
      expected: true,
    };
  }

  return {
    code,
    message: "Couldn’t save these times. Please try again.",
    expected: false,
  };
}
