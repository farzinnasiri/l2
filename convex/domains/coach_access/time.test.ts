import { describe, expect, it } from "vitest";
import { addLocalDays, instantForLocal, isoWeekday, localDateAt } from "../../platform/time/local_calendar";

describe("coach appointment local time", () => {
  it("keeps the selected wall-clock day across a DST spring gap", () => {
    const instant = instantForLocal("2026-03-29", 150, "Europe/Rome");
    expect(localDateAt(instant, "Europe/Rome")).toBe("2026-03-29");
    expect(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(instant)).toBe("03:30");
  });

  it("uses the earlier instant when autumn repeats a wall-clock time", () => {
    const instant = instantForLocal("2026-10-25", 150, "Europe/Rome");
    expect(new Date(instant).toISOString()).toBe("2026-10-25T00:30:00.000Z");
  });

  it("handles calendar arithmetic without UTC drift", () => {
    expect(addLocalDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(isoWeekday("2026-07-13")).toBe(1);
  });
});
