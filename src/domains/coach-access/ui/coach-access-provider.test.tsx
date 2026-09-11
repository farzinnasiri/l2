// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CoachAccessProvider } from "./coach-access-provider";

const server = vi.hoisted(() => ({ query: vi.fn(), transition: 0 }));
vi.mock("@/domains/learning-profile/ui/language-context", () => ({
  useLanguage: () => ({ learningProfileId: "profile", profile: { setupStatus: "completed" } }),
}));
vi.mock("convex/react", () => ({
  useQuery: (_reference: unknown, args: "skip" | { presentationNow: number }) => {
    server.query(args);
    return args === "skip" ? undefined : {
      presentationNow: args.presentationNow,
      nextTransitionAt: server.transition > args.presentationNow ? server.transition : null,
      limitedChat: { resetsAt: server.transition + 86_400_000 },
    };
  },
}));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

it("reuses minute-aligned refresh arguments but refreshes at exact access boundaries", () => {
  vi.useFakeTimers();
  const minute = Date.parse("2026-09-10T20:00:00Z");
  vi.setSystemTime(minute + 10_000);
  server.transition = minute + 45_000;
  const first = render(<CoachAccessProvider>{null}</CoachAccessProvider>);
  expect(server.query).toHaveBeenLastCalledWith({ learningProfileId: "profile", presentationNow: minute });
  first.unmount();
  vi.setSystemTime(minute + 20_000);
  render(<CoachAccessProvider>{null}</CoachAccessProvider>);
  expect(server.query).toHaveBeenLastCalledWith({ learningProfileId: "profile", presentationNow: minute });
  act(() => { vi.advanceTimersByTime(25_250); });
  expect(server.query).toHaveBeenLastCalledWith({ learningProfileId: "profile", presentationNow: minute + 45_250 });
});
