import { describe, expect, it } from "vitest";
import {
  PROACTIVE_HOME_INVITATION_MAX_DELAY_MS,
  PROACTIVE_HOME_INVITATION_MIN_DELAY_MS,
  PROACTIVE_INVITATION_TEMPLATES,
  proactiveHomeInvitationDelay,
  proactiveInvitationPeriod,
  selectProactiveInvitation,
  shouldPlanProactiveHomeInvitation,
} from "./proactive-invitations";

describe("proactive L2 invitations", () => {
  it("has independently authored time-aware copy for all four languages", () => {
    for (const language of ["it", "de", "es", "fr"] as const) {
      const templates = PROACTIVE_INVITATION_TEMPLATES.filter((template) => template.language === language);
      expect(templates.length).toBeGreaterThanOrEqual(10);
      expect(new Set(templates.flatMap((template) => template.periods))).toEqual(
        new Set(["morning", "afternoon", "evening", "late", "anytime"]),
      );
      expect(templates.some((template) => template.minLevel === 1)).toBe(true);
      expect(templates.some((template) => template.minLevel > 1)).toBe(true);
      expect(templates.every((template) => !/\p{Extended_Pictographic}/u.test(template.text))).toBe(true);
    }
  });

  it("selects copy that fits the language, time, level, and available name", () => {
    expect(selectProactiveInvitation({
      language: "it",
      proficiencyLevel: 1,
      localHour: 8,
      name: "Farzin",
      random: () => 0,
    })).toEqual({ templateId: "it-morning-name", text: "Ciaooo Farzin, come va stamattina?" });

    const unnamed = selectProactiveInvitation({
      language: "de",
      proficiencyLevel: 1,
      localHour: 8,
      random: () => 0,
    });
    expect(unnamed.text).not.toContain("{name}");
  });

  it("uses the requested 80 percent gate and bounded weighted delay", () => {
    expect(shouldPlanProactiveHomeInvitation(() => 0.79)).toBe(true);
    expect(shouldPlanProactiveHomeInvitation(() => 0.8)).toBe(false);
    expect(proactiveHomeInvitationDelay(sequence(0, 0))).toBe(PROACTIVE_HOME_INVITATION_MIN_DELAY_MS);
    expect(proactiveHomeInvitationDelay(sequence(0.99, 1))).toBe(PROACTIVE_HOME_INVITATION_MAX_DELAY_MS);
  });

  it("maps local hours to the four time periods", () => {
    expect(proactiveInvitationPeriod(8)).toBe("morning");
    expect(proactiveInvitationPeriod(14)).toBe("afternoon");
    expect(proactiveInvitationPeriod(20)).toBe("evening");
    expect(proactiveInvitationPeriod(1)).toBe("late");
  });
});

function sequence(...values: number[]) {
  let index = 0;
  return () => values[index++] ?? values.at(-1) ?? 0;
}
