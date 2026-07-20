import { describe, expect, it } from "vitest";

import {
  LANDING_LANGUAGE_TTL_MS,
  parseLandingLanguagePreference,
  serializeLandingLanguagePreference,
} from "./landing-language";

describe("landing page language preference", () => {
  it("round-trips a supported language before expiry", () => {
    const now = 1_000;
    const stored = serializeLandingLanguagePreference("fr", now);
    expect(parseLandingLanguagePreference(stored, now + LANDING_LANGUAGE_TTL_MS - 1)).toBe("fr");
  });

  it("rejects expired, unsupported, and malformed preferences", () => {
    expect(parseLandingLanguagePreference(serializeLandingLanguagePreference("it", 1_000), 1_000 + LANDING_LANGUAGE_TTL_MS)).toBeNull();
    expect(parseLandingLanguagePreference('{"language":"nl","expiresAt":9999}', 1_000)).toBeNull();
    expect(parseLandingLanguagePreference("not-json", 1_000)).toBeNull();
  });
});
