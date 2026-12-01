import { FEATURES } from "../../../src/constants/features";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { addLocalDays, instantForLocal, localDateAt } from "../../platform/time/local_calendar";
import {
  SPEAKING_CYCLE_MS,
  SPEAKING_CYCLE_SECONDS,
  SPEAKING_DAILY_SECONDS,
  SPEAKING_DAILY_START_ATTEMPTS,
  SPEAKING_MINIMUM_START_SECONDS,
  SPEAKING_POLICY_VERSION,
} from "../speaking/model";

type ReadCtx = QueryCtx | MutationCtx;

export function speakingCycleBounds(anchor: number, now: number) {
  const elapsed = Math.max(0, now - anchor);
  const startAt = anchor + Math.floor(elapsed / SPEAKING_CYCLE_MS) * SPEAKING_CYCLE_MS;
  return { startAt, endAt: startAt + SPEAKING_CYCLE_MS };
}

export function speakingDayBounds(now: number, timeZone: string) {
  const localDate = localDateAt(now, timeZone);
  return {
    localDate,
    startAt: instantForLocal(localDate, 0, timeZone),
    endAt: instantForLocal(addLocalDays(localDate, 1), 0, timeZone),
  };
}

export function speakingEffectiveDayBounds(
  now: number,
  timeZone: string,
  previousDay?: Pick<Doc<"speakingUsageWindows">, "startAt" | "endAt"> | null,
) {
  const day = speakingDayBounds(now, timeZone);
  if (
    !previousDay
    || previousDay.startAt === day.startAt
    || previousDay.endAt <= day.startAt
  ) return day;

  const endAt = Math.max(previousDay.endAt, day.endAt);
  if (now >= endAt) return day;
  return { ...day, startAt: previousDay.startAt, endAt };
}

async function windowAt(
  ctx: ReadCtx,
  userId: Id<"users">,
  kind: "day" | "cycle",
  startAt: number,
) {
  return await ctx.db
    .query("speakingUsageWindows")
    .withIndex("by_userId_and_kind_and_startAt", (q) =>
      q.eq("userId", userId).eq("kind", kind).eq("startAt", startAt),
    )
    .unique();
}

async function latestDayWindow(ctx: ReadCtx, userId: Id<"users">) {
  return (await ctx.db
    .query("speakingUsageWindows")
    .withIndex("by_userId_and_kind_and_startAt", (q) =>
      q.eq("userId", userId).eq("kind", "day"),
    )
    .order("desc")
    .take(1))[0] ?? null;
}

export async function speakingBudgetProjection(
  ctx: ReadCtx,
  input: {
    user: Doc<"users">;
    timeZone: string;
    now: number;
  },
) {
  const cycle = speakingCycleBounds(input.user.createdAt, input.now);
  const [storedCycle, previousDay] = await Promise.all([
    windowAt(ctx, input.user._id, "cycle", cycle.startAt),
    latestDayWindow(ctx, input.user._id),
  ]);
  const openDay = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED && previousDay && previousDay.endAt > input.now
    ? previousDay
    : null;
  const timeZone = storedCycle?.timeZone ?? input.timeZone;
  const dayTimeZone = openDay?.timeZone ?? timeZone;
  const day = openDay
    ? {
      localDate: localDateAt(input.now, dayTimeZone),
      startAt: openDay.startAt,
      endAt: openDay.endAt,
    }
    : speakingEffectiveDayBounds(input.now, dayTimeZone, previousDay);
  const storedDay = previousDay?.startAt === day.startAt
    ? previousDay
    : await windowAt(ctx, input.user._id, "day", day.startAt);
  const dailyRemainingSeconds = Math.max(
    0,
    SPEAKING_DAILY_SECONDS
      - (storedDay?.consumedSeconds ?? 0)
      - (storedDay?.reservedSeconds ?? 0),
  );
  const cycleRemainingSeconds = Math.max(
    0,
    SPEAKING_CYCLE_SECONDS
      - (storedCycle?.consumedSeconds ?? 0)
      - (storedCycle?.reservedSeconds ?? 0),
  );
  return {
    cycle,
    day,
    timeZone,
    dayTimeZone,
    storedCycle,
    storedDay,
    dailyRemainingSeconds,
    cycleRemainingSeconds,
    startAttemptsRemaining: Math.max(
      0,
      SPEAKING_DAILY_START_ATTEMPTS - (storedDay?.startAttempts ?? 0),
    ),
  };
}

async function ensureWindow(
  ctx: MutationCtx,
  input: {
    userId: Id<"users">;
    kind: "day" | "cycle";
    startAt: number;
    endAt: number;
    timeZone: string;
    existing?: Doc<"speakingUsageWindows"> | null;
    now: number;
  },
) {
  if (input.existing) {
    if (input.existing.endAt !== input.endAt || input.existing.timeZone !== input.timeZone) {
      await ctx.db.patch(input.existing._id, {
        endAt: input.endAt,
        timeZone: input.timeZone,
        updatedAt: input.now,
      });
      return { ...input.existing, endAt: input.endAt, timeZone: input.timeZone };
    }
    return input.existing;
  }
  const id = await ctx.db.insert("speakingUsageWindows", {
    userId: input.userId,
    kind: input.kind,
    startAt: input.startAt,
    endAt: input.endAt,
    timeZone: input.timeZone,
    policyVersion: SPEAKING_POLICY_VERSION,
    consumedSeconds: 0,
    reservedSeconds: 0,
    startAttempts: 0,
    createdAt: input.now,
    updatedAt: input.now,
  });
  const created = await ctx.db.get(id);
  if (!created) throw new Error("Could not create speaking usage window");
  return created;
}

export async function reserveSpeakingUsage(
  ctx: MutationCtx,
  input: {
    user: Doc<"users">;
    timeZone: string;
    appointmentEndsAt?: number;
    requestedSeconds: number;
    allowDailyOverage: boolean;
    requireDailyStartAllowance: boolean;
    now: number;
  },
) {
  const projection = await speakingBudgetProjection(ctx, input);
  const availableSeconds = speakingReservationSeconds({
    dailyRemainingSeconds: projection.dailyRemainingSeconds,
    cycleRemainingSeconds: projection.cycleRemainingSeconds,
    appointmentEndsAt: input.appointmentEndsAt,
    dayEndsAt: projection.day.endAt,
    cycleEndsAt: projection.cycle.endAt,
    requestedSeconds: input.requestedSeconds,
    allowDailyOverage: input.allowDailyOverage,
    now: input.now,
  });
  if (projection.startAttemptsRemaining <= 0) {
    return { kind: "denied" as const, code: "SPEAKING_START_ATTEMPTS_EXHAUSTED" };
  }
  if (
    input.requireDailyStartAllowance
    && projection.dailyRemainingSeconds < SPEAKING_MINIMUM_START_SECONDS
  ) {
    return { kind: "denied" as const, code: "SPEAKING_DAILY_BUDGET_EXHAUSTED" };
  }
  if (availableSeconds < SPEAKING_MINIMUM_START_SECONDS) {
    const code = projection.cycleRemainingSeconds < SPEAKING_MINIMUM_START_SECONDS
      ? "SPEAKING_CYCLE_BUDGET_EXHAUSTED"
      : projection.dailyRemainingSeconds < SPEAKING_MINIMUM_START_SECONDS
        ? "SPEAKING_DAILY_BUDGET_EXHAUSTED"
        : "SPEAKING_NOT_ENOUGH_TIME";
    return { kind: "denied" as const, code };
  }
  const [cycleWindow, dayWindow] = await Promise.all([
    ensureWindow(ctx, {
      userId: input.user._id,
      kind: "cycle",
      ...projection.cycle,
      timeZone: projection.timeZone,
      existing: projection.storedCycle,
      now: input.now,
    }),
    ensureWindow(ctx, {
      userId: input.user._id,
      kind: "day",
      startAt: projection.day.startAt,
      endAt: projection.day.endAt,
      timeZone: projection.dayTimeZone,
      existing: projection.storedDay,
      now: input.now,
    }),
  ]);
  await Promise.all([
    ctx.db.patch(cycleWindow._id, {
      reservedSeconds: cycleWindow.reservedSeconds + availableSeconds,
      updatedAt: input.now,
    }),
    ctx.db.patch(dayWindow._id, {
      reservedSeconds: dayWindow.reservedSeconds + availableSeconds,
      startAttempts: dayWindow.startAttempts + 1,
      updatedAt: input.now,
    }),
  ]);
  return {
    kind: "reserved" as const,
    reservedSeconds: availableSeconds,
    dayWindowId: dayWindow._id,
    cycleWindowId: cycleWindow._id,
    dayEndsAt: projection.day.endAt,
    cycleEndsAt: projection.cycle.endAt,
  };
}

export function speakingReservationSeconds(input: {
  dailyRemainingSeconds: number;
  cycleRemainingSeconds: number;
  appointmentEndsAt?: number;
  dayEndsAt: number;
  cycleEndsAt: number;
  requestedSeconds: number;
  allowDailyOverage: boolean;
  now: number;
}) {
  return Math.max(0, Math.floor(Math.min(
    input.allowDailyOverage ? Number.POSITIVE_INFINITY : input.dailyRemainingSeconds,
    input.cycleRemainingSeconds,
    ((input.appointmentEndsAt ?? Number.POSITIVE_INFINITY) - input.now) / 1_000,
    (input.dayEndsAt - input.now) / 1_000,
    (input.cycleEndsAt - input.now) / 1_000,
    input.requestedSeconds,
  )));
}

export async function releaseSpeakingReservation(
  ctx: MutationCtx,
  session: Doc<"speakingSessions">,
  now: number,
) {
  if (!session.dayWindowId || !session.cycleWindowId || session.source === "external") {
    throw new Error("Only a live Speaking Session can settle a voice allowance");
  }
  const [day, cycle] = await Promise.all([
    ctx.db.get(session.dayWindowId),
    ctx.db.get(session.cycleWindowId),
  ]);
  if (day) {
    await ctx.db.patch(day._id, {
      reservedSeconds: Math.max(0, day.reservedSeconds - session.reservedSeconds),
      updatedAt: now,
    });
  }
  if (cycle) {
    await ctx.db.patch(cycle._id, {
      reservedSeconds: Math.max(0, cycle.reservedSeconds - session.reservedSeconds),
      updatedAt: now,
    });
  }
}

export async function settleSpeakingUsage(
  ctx: MutationCtx,
  session: Doc<"speakingSessions">,
  finalSeconds: number,
  now: number,
) {
  if (!session.dayWindowId || !session.cycleWindowId || session.source === "external") {
    throw new Error("Only a live Speaking Session can settle a voice allowance");
  }
  const [day, cycle] = await Promise.all([
    ctx.db.get(session.dayWindowId),
    ctx.db.get(session.cycleWindowId),
  ]);
  for (const window of [day, cycle]) {
    if (!window) continue;
    await ctx.db.patch(window._id, {
      reservedSeconds: Math.max(0, window.reservedSeconds - session.reservedSeconds),
      consumedSeconds: window.consumedSeconds + finalSeconds,
      updatedAt: now,
    });
  }
}
