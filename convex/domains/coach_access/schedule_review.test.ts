import { describe, expect, it } from "vitest";
import type { Doc, Id } from "../../_generated/dataModel";
import type { LearnerStateSnapshot } from "../learner_state/model";
import { deriveScheduleFit } from "../learner_state/snapshot";
import { recommendScheduleAdjustment } from "./schedule_review";

const scheduleId = "schedule" as Id<"coachSchedules">;
const learningProfileId = "profile" as Id<"learningProfiles">;

function appointment(input: {
  sourceLocalDate: string;
  sourceStartMinute: number;
  status: "attended" | "missed";
  scheduleRevision?: number;
}): Doc<"coachAppointmentOccurrences"> {
  return {
    _id: `${input.sourceLocalDate}:${input.sourceStartMinute}` as Id<"coachAppointmentOccurrences">,
    _creationTime: 0,
    scheduleId,
    learningProfileId,
    sourceLocalDate: input.sourceLocalDate,
    localDate: input.sourceLocalDate,
    timeZone: "UTC",
    startAt: 0,
    endAt: 1,
    scheduleRevision: input.scheduleRevision ?? 1,
    source: "recurring",
    status: input.status,
    sourceStartMinute: input.sourceStartMinute,
    createdAt: 0,
    updatedAt: 0,
  };
}

const healthyScheduleFit: LearnerStateSnapshot["scheduleFit"] = {
  score: 50,
  observedAppointments: 4,
  attendedAppointments: 2,
  missedAppointments: 2,
  consecutiveMisses: 0,
  observedDays: 4,
  missedDays: 2,
  recentAppointmentOutcomes: [],
};

describe("Coach Schedule review", () => {
  it("treats a day as attended when the learner makes any block that day", () => {
    const fit = deriveScheduleFit([
      appointment({ sourceLocalDate: "2026-07-20", sourceStartMinute: 8 * 60, status: "missed" }),
      appointment({ sourceLocalDate: "2026-07-20", sourceStartMinute: 17 * 60, status: "attended" }),
      appointment({ sourceLocalDate: "2026-07-21", sourceStartMinute: 8 * 60, status: "missed" }),
    ]);

    expect(fit).toMatchObject({
      observedDays: 2,
      missedDays: 1,
    });
  });

  it("moves only the repeatedly missed slot to a time that already works", () => {
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 1,
        weeklySlots: [
          { weekday: 1, startMinute: 8 * 60 },
          { weekday: 3, startMinute: 17 * 60 },
        ],
      },
      appointments: [
        appointment({ sourceLocalDate: "2026-07-06", sourceStartMinute: 8 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-13", sourceStartMinute: 8 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-08", sourceStartMinute: 17 * 60, status: "attended" }),
        appointment({ sourceLocalDate: "2026-07-15", sourceStartMinute: 17 * 60, status: "attended" }),
      ],
      exceptions: [],
      scheduleFit: healthyScheduleFit,
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result).toMatchObject({
      kind: "slot_mismatch",
      affectedSlots: [{ weekday: 1, startMinute: 8 * 60 }],
      suggestedSlots: [{ weekday: 1, startMinute: 17 * 60 }],
      proposedSlots: [
        { weekday: 1, startMinute: 17 * 60 },
        { weekday: 3, startMinute: 17 * 60 },
      ],
      evidence: { missed: 2, observed: 2 },
    });
  });

  it("removes every failed block on one day and gives each a distinct replacement", () => {
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 1,
        weeklySlots: [
          { weekday: 2, startMinute: 8 * 60 },
          { weekday: 2, startMinute: 11 * 60 },
          { weekday: 3, startMinute: 17 * 60 },
        ],
      },
      appointments: [
        appointment({ sourceLocalDate: "2026-07-07", sourceStartMinute: 8 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-14", sourceStartMinute: 8 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-07", sourceStartMinute: 11 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-14", sourceStartMinute: 11 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-08", sourceStartMinute: 17 * 60, status: "attended" }),
        appointment({ sourceLocalDate: "2026-07-15", sourceStartMinute: 17 * 60, status: "attended" }),
      ],
      exceptions: [],
      scheduleFit: healthyScheduleFit,
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result).toMatchObject({
      kind: "slot_mismatch",
      affectedSlots: [
        { weekday: 2, startMinute: 8 * 60 },
        { weekday: 2, startMinute: 11 * 60 },
      ],
      proposedSlots: [
        { weekday: 2, startMinute: 14 * 60 },
        { weekday: 2, startMinute: 17 * 60 },
        { weekday: 3, startMinute: 17 * 60 },
      ],
      evidence: { missed: 4, observed: 4 },
    });
    expect(result?.suggestedSlots).toHaveLength(2);
    expect(new Set(
      result?.suggestedSlots.map((slot) => `${slot.weekday}:${slot.startMinute}`),
    ).size).toBe(2);
    expect(result?.proposedSlots).not.toContainEqual({ weekday: 2, startMinute: 8 * 60 });
    expect(result?.proposedSlots).not.toContainEqual({ weekday: 2, startMinute: 11 * 60 });
  });

  it("keeps evidence for an unchanged slot when the Coach Schedule was edited", () => {
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 2,
        weeklySlots: [
          { weekday: 2, startMinute: 17 * 60 },
          { weekday: 3, startMinute: 20 * 60 },
        ],
      },
      appointments: [
        appointment({
          sourceLocalDate: "2026-07-21",
          sourceStartMinute: 17 * 60,
          status: "missed",
          scheduleRevision: 1,
        }),
        appointment({
          sourceLocalDate: "2026-07-28",
          sourceStartMinute: 17 * 60,
          status: "missed",
          scheduleRevision: 2,
        }),
        appointment({
          sourceLocalDate: "2026-07-22",
          sourceStartMinute: 20 * 60,
          status: "attended",
          scheduleRevision: 1,
        }),
        appointment({
          sourceLocalDate: "2026-07-29",
          sourceStartMinute: 20 * 60,
          status: "attended",
          scheduleRevision: 2,
        }),
      ],
      exceptions: [],
      scheduleFit: healthyScheduleFit,
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result).toMatchObject({
      kind: "slot_mismatch",
      affectedSlots: [{ weekday: 2, startMinute: 17 * 60 }],
      evidence: { missed: 2, observed: 2 },
    });
  });

  it("reduces broad appointment load after sustained misses even when learning activity is low", () => {
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 2,
        weeklySlots: [
          { weekday: 1, startMinute: 17 * 60 },
          { weekday: 1, startMinute: 20 * 60 },
          { weekday: 2, startMinute: 17 * 60 },
          { weekday: 2, startMinute: 20 * 60 },
          { weekday: 3, startMinute: 17 * 60 },
          { weekday: 3, startMinute: 20 * 60 },
          { weekday: 4, startMinute: 17 * 60 },
          { weekday: 4, startMinute: 20 * 60 },
        ],
      },
      appointments: [
        appointment({ sourceLocalDate: "2026-07-20", sourceStartMinute: 17 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-20", sourceStartMinute: 20 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-21", sourceStartMinute: 17 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-21", sourceStartMinute: 20 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-22", sourceStartMinute: 17 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-22", sourceStartMinute: 20 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-27", sourceStartMinute: 17 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-27", sourceStartMinute: 20 * 60, status: "missed" }),
      ],
      exceptions: [],
      scheduleFit: {
        score: 0,
        observedAppointments: 8,
        attendedAppointments: 0,
        missedAppointments: 8,
        consecutiveMisses: 8,
        observedDays: 4,
        missedDays: 4,
        recentAppointmentOutcomes: [],
      },
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result).toMatchObject({
      kind: "appointment_load_mismatch",
      affectedSlots: [
        { weekday: 1, startMinute: 17 * 60 },
        { weekday: 1, startMinute: 20 * 60 },
      ],
      proposedSlots: [
        { weekday: 2, startMinute: 17 * 60 },
        { weekday: 2, startMinute: 20 * 60 },
        { weekday: 3, startMinute: 17 * 60 },
        { weekday: 3, startMinute: 20 * 60 },
        { weekday: 4, startMinute: 17 * 60 },
        { weekday: 4, startMinute: 20 * 60 },
      ],
      evidence: { attended: 0, missed: 8, observed: 8 },
    });
  });

  it("resets a completely failed six-day rhythm to two days with one window each", () => {
    const weeklySlots = [1, 2, 3, 4, 5, 6].flatMap((weekday) => [
      { weekday, startMinute: 17 * 60 },
      { weekday, startMinute: 20 * 60 },
    ]);
    const dates = [
      "2026-07-20",
      "2026-07-21",
      "2026-07-22",
      "2026-07-23",
      "2026-07-24",
      "2026-07-25",
    ];
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 2,
        weeklySlots,
      },
      appointments: dates.flatMap((sourceLocalDate) => [
        appointment({ sourceLocalDate, sourceStartMinute: 17 * 60, status: "missed" }),
        appointment({ sourceLocalDate, sourceStartMinute: 20 * 60, status: "missed" }),
      ]),
      exceptions: [],
      scheduleFit: {
        score: 0,
        observedAppointments: 12,
        attendedAppointments: 0,
        missedAppointments: 12,
        consecutiveMisses: 12,
        observedDays: 6,
        missedDays: 6,
        recentAppointmentOutcomes: [],
      },
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result?.kind).toBe("appointment_load_mismatch");
    expect(new Set(result?.currentSlots.map((slot) => slot.weekday)).size).toBe(6);
    expect(new Set(result?.proposedSlots.map((slot) => slot.weekday)).size).toBe(2);
    expect(result?.proposedSlots).toHaveLength(2);
    for (const weekday of new Set(result?.proposedSlots.map((slot) => slot.weekday))) {
      expect(result?.proposedSlots.filter((slot) => slot.weekday === weekday))
        .toEqual([{ weekday, startMinute: 17 * 60 }]);
    }
  });

  it("takes a smaller step when the same six-day rhythm is only partly failing", () => {
    const dates = [
      ["2026-07-20", "missed"],
      ["2026-07-21", "missed"],
      ["2026-07-22", "missed"],
      ["2026-07-23", "attended"],
      ["2026-07-24", "attended"],
      ["2026-07-25", "attended"],
    ] as const;
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 2,
        weeklySlots: [1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          startMinute: 17 * 60,
        })),
      },
      appointments: dates.map(([sourceLocalDate, status]) =>
        appointment({ sourceLocalDate, sourceStartMinute: 17 * 60, status })
      ),
      exceptions: [],
      scheduleFit: healthyScheduleFit,
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result?.kind).toBe("appointment_load_mismatch");
    expect(new Set(result?.currentSlots.map((slot) => slot.weekday)).size).toBe(6);
    expect(new Set(result?.proposedSlots.map((slot) => slot.weekday)).size).toBe(5);
  });

  it("does not treat one missed window on an attended day as a missed weekly commitment", () => {
    const result = recommendScheduleAdjustment({
      schedule: {
        _id: scheduleId,
        revision: 1,
        weeklySlots: [
          { weekday: 1, startMinute: 8 * 60 },
          { weekday: 1, startMinute: 17 * 60 },
          { weekday: 2, startMinute: 17 * 60 },
          { weekday: 3, startMinute: 17 * 60 },
          { weekday: 4, startMinute: 17 * 60 },
        ],
      },
      appointments: [
        appointment({ sourceLocalDate: "2026-07-06", sourceStartMinute: 8 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-06", sourceStartMinute: 17 * 60, status: "attended" }),
        appointment({ sourceLocalDate: "2026-07-13", sourceStartMinute: 8 * 60, status: "missed" }),
        appointment({ sourceLocalDate: "2026-07-13", sourceStartMinute: 17 * 60, status: "attended" }),
        appointment({ sourceLocalDate: "2026-07-07", sourceStartMinute: 17 * 60, status: "attended" }),
        appointment({ sourceLocalDate: "2026-07-08", sourceStartMinute: 17 * 60, status: "attended" }),
      ],
      exceptions: [],
      scheduleFit: healthyScheduleFit,
      allowance: {
        minDays: 2,
        offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
      },
    });

    expect(result).toMatchObject({
      kind: "slot_mismatch",
      affectedSlots: [{ weekday: 1, startMinute: 8 * 60 }],
      suggestedSlots: [{ weekday: 1, startMinute: 11 * 60 }],
    });
  });
});
