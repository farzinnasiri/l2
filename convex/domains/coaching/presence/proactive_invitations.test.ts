import { describe, expect, it } from "vitest";
import {
  PROACTIVE_HOME_INVITATION_MAX_DELAY_MS,
  PROACTIVE_HOME_INVITATION_MIN_DELAY_MS,
  proactiveHomeInvitationDelay,
  proactiveInvitationPeriod,
  shouldPlanProactiveHomeInvitation,
  selectProactiveInvitation,
} from "./proactive_invitations";

describe("proactive invitation timing", () => {
  it("offers a supported first exchange at zero without using it for advanced learners", () => {
    for (const language of ["it", "es", "de", "fr"] as const) {
      for (const localHour of [1, 8, 14, 20]) {
        expect(
          selectProactiveInvitation({
            language,
            localHour,
            proficiencyLevel: 0,
            random: () => 0,
          }).templateId,
        ).toBe(`${language}-anytime-zero`);
        expect(
          selectProactiveInvitation({
            language,
            localHour,
            proficiencyLevel: 6,
            random: () => 0,
          }).templateId,
        ).not.toBe(`${language}-anytime-zero`);
      }
    }
  });
  it("applies the probability, delay, and local-time boundaries", () => {
    expect(shouldPlanProactiveHomeInvitation(() => 0.79)).toBe(true);
    expect(shouldPlanProactiveHomeInvitation(() => 0.8)).toBe(false);
    expect(proactiveHomeInvitationDelay(sequence(0, 0))).toBe(
      PROACTIVE_HOME_INVITATION_MIN_DELAY_MS,
    );
    expect(proactiveHomeInvitationDelay(sequence(0.99, 1))).toBe(
      PROACTIVE_HOME_INVITATION_MAX_DELAY_MS,
    );
    expect([8, 14, 20, 1].map(proactiveInvitationPeriod)).toEqual([
      "morning",
      "afternoon",
      "evening",
      "late",
    ]);
  });
});

function sequence(...values: number[]) {
  let index = 0;
  return () => values[index++] ?? values.at(-1) ?? 0;
}
