// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { Id } from "../../../../convex/_generated/dataModel";
import { PlanWithL2 } from "./plan-with-l2";

const server = vi.hoisted(() => ({
  send: vi.fn(),
  agreed: false,
}));
const multiline = "Keep this first line\nSecond line\nThird line\nFourth line\nLast line";
const reply = {
  content: "What happened?", suggestions: [], plan: null,
  understanding: { goals: [{ id: "work", title: "Work meetings" }] },
};
const turns = [{ _id: "turn", requestId: "previous", content: multiline, reply }];
vi.mock("convex/react", () => ({
  useAction: () => server.send,
  useMutation: () => vi.fn(),
  useQuery: (reference: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(reference).endsWith(":get") ? {
      agreement: {
        revision: 1, reply, proposal: null,
        agreed: server.agreed ? {
          goals: [{ id: "work", title: "Work meetings", priority: "focus", proof: "Answer a question", targetDate: null }],
        } : null,
      },
      turns, attempts: [],
    } : [],
  usePaginatedQuery: (reference: Parameters<typeof getFunctionName>[0]) => ({
    results: getFunctionName(reference).endsWith(":conversation") ? turns : [],
    status: "Exhausted", loadMore: vi.fn(),
  }),
}));
vi.mock("@/domains/learning-profile/ui/language-context", () => ({ useLanguage: () => ({ profile: null }) }));
vi.mock("@/platform/sensory/sound-effects", () => ({ useSoundEffects: () => ({ playSound: vi.fn() }) }));
vi.mock("@/platform/sensory/l2-face/l2-face", () => ({ L2Face: () => null }));

function openPlanning(goalsContainer: HTMLElement | null = null) {
  HTMLElement.prototype.scrollTo = vi.fn();
  return render(<PlanWithL2
    learningProfileId={"profile" as Id<"learningProfiles">}
    language="it" languageLabel="Italian" goalsContainer={goalsContainer}
    goalsOpen onGoalsOpenChange={vi.fn()}
  />);
}

afterEach(() => { cleanup(); vi.clearAllMocks(); server.agreed = false; });

it("preserves literal messages and the learner's next draft when an earlier send fails", async () => {
  const pending = Promise.withResolvers<unknown>();
  server.send.mockReturnValueOnce(pending.promise);
  openPlanning();
  fireEvent.click(screen.getByRole("button", { name: "Continue planning" }));
  expect(screen.getByRole("log").textContent).toContain(multiline);
  const input = screen.getByRole("textbox", { name: "Message L2 about your goals" });
  fireEvent.change(input, { target: { value: "First message" } });
  fireEvent.submit(input.closest("form")!);
  fireEvent.change(input, { target: { value: "My next thought" } });
  await act(async () => pending.reject(new Error("Network failure")));
  expect((input as HTMLTextAreaElement).value).toBe("My next thought");
  expect(screen.getByRole("alert")).toBeTruthy();
});

it("attaches an explicit goal update to the selected goal", async () => {
  server.agreed = true;
  server.send.mockResolvedValueOnce(reply);
  const host = document.createElement("div");
  document.body.append(host);
  try {
    openPlanning(host);
    fireEvent.click(screen.getByRole("button", { name: "Share an update" }));
    const input = screen.getByRole("textbox", { name: "Message L2 about your goals" });
    fireEvent.change(input, { target: { value: "I answered the question" } });
    fireEvent.submit(input.closest("form")!);
    await waitFor(() => expect(server.send).toHaveBeenCalledWith(expect.objectContaining({
      reportedGoalId: "work", content: "I answered the question",
    })));
  } finally {
    host.remove();
  }
});
