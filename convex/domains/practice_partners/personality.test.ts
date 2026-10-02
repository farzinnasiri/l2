import { describe, expect, it } from "vitest";
import { eligiblePersonalityTypes, revisePersonalityProfile, samplePersonalityProfile } from "./personality";

describe("Partner personality", () => {
  it("varies strengths within eligible types while respecting both selected qualities", () => {
    let seed = 42;
    const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const profiles = Array.from({ length: 40 }, () => samplePersonalityProfile("Outgoing · Curious", random));
    for (const profile of profiles) {
      expect(eligiblePersonalityTypes("Outgoing · Curious")).toContain(profile.type);
      expect(profile.type.startsWith("EN")).toBe(true);
      expect(profile.extraversion).toBeGreaterThan(50);
      expect(profile.intuition).toBeGreaterThan(50);
      for (const axis of [profile.extraversion, profile.intuition, profile.feeling, profile.perceiving]) {
        expect(axis).toBeGreaterThanOrEqual(10);
        expect(axis).toBeLessThanOrEqual(90);
      }
    }
    expect(new Set(profiles.map((profile) => profile.type)).size).toBeGreaterThan(1);
    expect(new Set(profiles.map((profile) => profile.extraversion)).size).toBeGreaterThan(1);
    expect(eligiblePersonalityTypes("Witty · Calm")).toHaveLength(16);
  });

  it("keeps conflicting preferences near the middle and changes only affected axes when edited", () => {
    const balanced = samplePersonalityProfile("Supportive · Direct", () => 0.75);
    expect(Math.abs(balanced.feeling - 50)).toBeLessThanOrEqual(10);
    const previous = samplePersonalityProfile("Curious · Gentle", () => 0.7);
    const edited = revisePersonalityProfile(previous, "Curious · Gentle", "Curious · Direct");
    expect(edited.feeling).toBeLessThan(50);
    expect(edited.type[2]).toBe("T");
    expect(edited.extraversion).toBe(previous.extraversion);
    expect(edited.intuition).toBe(previous.intuition);
    expect(edited.perceiving).toBe(previous.perceiving);
    expect(revisePersonalityProfile(previous, "Curious · Gentle", "Gentle · Curious")).toEqual(previous);
  });
});
