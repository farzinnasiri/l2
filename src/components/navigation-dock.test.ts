import { describe, expect, it } from "vitest";
import { shouldShowFloatingDock } from "./navigation-visibility";

describe("floating dock visibility", () => {
  it.each([
    "/sign-in",
    "/sign-in/factor-one",
    "/sign-up",
    "/verify-email",
    "/login",
    "/onboarding",
    "/landing1",
    "/landing2",
    "/landing3",
  ])(
    "stays hidden on public route %s",
    (pathname) => {
      expect(shouldShowFloatingDock({ pathname, authLoading: false, signedIn: false })).toBe(false);
      expect(shouldShowFloatingDock({ pathname, authLoading: false, signedIn: true })).toBe(false);
    },
  );

  it("stays hidden while authentication is unresolved or signed out", () => {
    expect(shouldShowFloatingDock({ pathname: "/chat", authLoading: true, signedIn: false })).toBe(false);
    expect(shouldShowFloatingDock({ pathname: "/chat", authLoading: false, signedIn: false })).toBe(false);
  });

  it("shows only for an authenticated app route", () => {
    expect(shouldShowFloatingDock({ pathname: "/chat", authLoading: false, signedIn: true })).toBe(true);
  });
});
