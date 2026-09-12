// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ComponentProps } from "react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { PlanWithL2 } from "./plan-with-l2";

const server = vi.hoisted(() => ({
  send: vi.fn(),
  agreed: false,
  subscriptions: new Map<string, unknown>(),
}));
const multiline =
  "Keep this first line\nSecond line\nThird line\nFourth line\nLast line";
const reply = {
  content: "What happened?",
  suggestions: [],
  plan: null,
  understanding: { goals: [{ id: "work", title: "Work meetings" }] },
};
const turns = [
  { _id: "turn", requestId: "previous", content: multiline, reply },
];
vi.mock("convex/react", () => ({
  useAction: () => server.send,
  useMutation: () => vi.fn(),
  useQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) => {
    server.subscriptions.set(getFunctionName(reference).split(":")[1], args);
    return args === "skip" ? undefined : getFunctionName(reference).endsWith(":get")
      ? {
          agreement: {
            revision: 1,
            reply,
            proposal: null,
            agreed: server.agreed
              ? {
                  goals: [
                    {
                      id: "work",
                      title: "Work meetings",
                      priority: "focus",
                      proof: "Answer a question",
                      targetDate: null,
                    },
                  ],
                  commitments: [
                    {
                      id: "answer-live-question",
                      goalId: "work",
                      title: "Ask a colleague for one unprepared question",
                      targetDate: "2026-09-08",
                      proof: "Answer without notes",
                      ifStuck: "Ask for the question in writing",
                    },
                  ],
                  activities: [
                    {
                      id: "practice-answer",
                      goalIds: ["work"],
                      title: "Practice an answer",
                      action: "Record one answer",
                      proof: "Answer without notes",
                      minutes: 10,
                      weeklyAttempts: 1,
                      when: "Before work",
                      ifStuck: "Use one sentence",
                      ifReady: "Answer a second question",
                    },
                  ],
                  firstActivityId: "practice-answer",
                }
              : null,
          },
          turns,
          attempts: [],
        }
      : [];
  },
  usePaginatedQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) => {
    server.subscriptions.set(getFunctionName(reference).split(":")[1], args);
    return {
    results: args !== "skip" && getFunctionName(reference).endsWith(":conversation") ? turns : [],
    status: "Exhausted",
    loadMore: vi.fn(),
    };
  },
}));
vi.mock("@/domains/learning-profile/ui/language-context", () => ({
  useLanguage: () => ({ profile: null }),
}));
vi.mock("@/platform/sensory/l2-face/l2-face", () => ({ L2Face: () => null }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function openPlanning(props: Partial<ComponentProps<typeof PlanWithL2>> = {}) {
  HTMLElement.prototype.scrollTo = vi.fn();
  return render(
    <PlanWithL2
      learningProfileId={"profile" as Id<"learningProfiles">}
      language="it"
      languageLabel="Italian"
      {...props}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  server.agreed = false;
  server.subscriptions.clear();
});

it("opens the planning conversation from a homepage invitation", async () => {
  const onPlanStatusChange = vi.fn();
  const onLaunchHandled = vi.fn();
  const view = openPlanning({
    launchRequest: "profile" as Id<"learningProfiles">,
    onPlanStatusChange,
    onLaunchHandled,
  });

  expect(
    screen.getByRole("textbox", { name: "Message L2 about your goals" }),
  ).toBeTruthy();
  expect(onLaunchHandled).toHaveBeenCalled();
  view.rerender(
    <PlanWithL2
      learningProfileId={"profile" as Id<"learningProfiles">}
      language="it"
      languageLabel="Italian"
      onPlanStatusChange={onPlanStatusChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Close$/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() =>
    expect(onPlanStatusChange).toHaveBeenCalledWith("profile", false),
  );
});

it("does not open a planning request belonging to another language profile", () => {
  const onLaunchHandled = vi.fn();
  openPlanning({
    launchRequest: "other-profile" as Id<"learningProfiles">,
    onLaunchHandled,
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onLaunchHandled).toHaveBeenCalled();
});

it("loads planning conversations only when opened and archives only on history", () => {
  openPlanning();
  expect(server.subscriptions.get("get")).toMatchObject({ includeConversation: false });
  expect(server.subscriptions.get("conversation")).toBe("skip");
  expect(server.subscriptions.get("previousConversations")).toBe("skip");
  expect(server.subscriptions.get("planHistory")).toBe("skip");
  fireEvent.click(screen.getByRole("button", { name: "Continue planning" }));
  expect(server.subscriptions.get("conversation")).not.toBe("skip");
  expect(screen.getByRole("log").textContent).toContain(multiline);
  expect(server.subscriptions.get("previousConversations")).toBe("skip");
  fireEvent.click(screen.getByRole("button", { name: /^History$/ }));
  expect(server.subscriptions.get("previousConversations")).not.toBe("skip");
  expect(server.subscriptions.get("planHistory")).not.toBe("skip");
  fireEvent.click(screen.getByRole("button", { name: /^Close$/ }));
  expect(server.subscriptions.get("conversation")).toBe("skip");
  expect(server.subscriptions.get("previousConversations")).toBe("skip");
  expect(server.subscriptions.get("planHistory")).toBe("skip");
});

it("preserves literal messages and the learner's next draft when an earlier send fails", async () => {
  const pending = Promise.withResolvers<unknown>();
  server.send.mockReturnValueOnce(pending.promise);
  openPlanning();
  fireEvent.click(screen.getByRole("button", { name: "Continue planning" }));
  expect(screen.getByRole("log").textContent).toContain(multiline);
  const input = screen.getByRole("textbox", {
    name: "Message L2 about your goals",
  });
  fireEvent.change(input, { target: { value: "First message" } });
  fireEvent.submit(input.closest("form")!);
  fireEvent.change(input, { target: { value: "My next thought" } });
  await act(async () => pending.reject(new Error("Network failure")));
  expect((input as HTMLTextAreaElement).value).toBe("My next thought");
  expect(screen.getByRole("alert")).toBeTruthy();
});

it("attaches an update to the exact dated commitment", async () => {
  server.agreed = true;
  server.send.mockResolvedValueOnce(reply);
  openPlanning();
  const plan = screen.getByRole("article", { name: "Your plan" });
  fireEvent.click(within(plan).getByRole("button", { name: "Check in" }));
  expect(screen.queryByRole("article", { name: "Current plan" })).toBeNull();
  expect(
    screen.queryByRole("textbox", { name: "Message L2 about your goals" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Yes, I did" }));
  const input = screen.getByRole("textbox", {
    name: "Message L2 about your goals",
  });
  expect(screen.getByText("How did it go?")).toBeTruthy();
  expect(input.getAttribute("placeholder")).toBe("Tell L2 what happened…");
  fireEvent.change(input, { target: { value: "I answered the question" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() =>
    expect(server.send).toHaveBeenCalledWith(
      expect.objectContaining({
        reportedGoalId: "work",
        reportedCommitmentId: "answer-live-question",
        content: "I answered the question",
      }),
    ),
  );
  const savedStatus = (await screen.findByText("Check-in saved")).closest("[role=status]");
  expect(savedStatus?.textContent).toContain(
    "Ask a colleague for one unprepared question",
  );
});

it("keeps the latest agreed plan in the planning conversation", () => {
  server.agreed = true;
  openPlanning();
  const homePlan = screen.getByRole("article", { name: "Your plan" });
  fireEvent.click(within(homePlan).getByRole("button", { name: "Need help" }));
  expect(screen.getByRole("article", { name: "Current plan" })).toBeTruthy();
  expect(
    (
      screen.getByRole("textbox", {
        name: "Message L2 about your goals",
      }) as HTMLTextAreaElement
    ).value,
  ).toContain(
    "I need help with this step: Ask a colleague for one unprepared question",
  );
});

it("replaces the next action with an explicitly collapsible plan", async () => {
  server.agreed = true;
  openPlanning();
  const plan = screen.getByRole("article", { name: "Your plan" });
  fireEvent.click(within(plan).getByRole("button", { name: "View plan" }));
  await waitFor(() =>
    expect(within(plan).getByRole("button", { name: "Collapse" })).toBeTruthy(),
  );
  expect(within(plan).queryByRole("button", { name: "Check in" })).toBeNull();
  expect(within(plan).getByText(/Sep 8 · Check in/)).toBeTruthy();
  fireEvent.click(within(plan).getByRole("button", { name: "Collapse" }));
  await waitFor(() =>
    expect(
      within(plan).getByRole("button", { name: "View plan" }),
    ).toBeTruthy(),
  );
});

it("opens an emailed commitment as a check-in before proposing an adjustment", () => {
  server.agreed = true;
  const handled = vi.fn();
  openPlanning({
    commitmentRequest: {
      key: "email:answer-live-question",
      learningProfileId: "profile" as Id<"learningProfiles">,
      goalId: "work",
      commitmentId: "answer-live-question",
      intent: "check_in",
    },
    onCommitmentRequestHandled: handled,
  });

  expect(
    screen.getByText("Did you get a chance to try this step?"),
  ).toBeTruthy();
  expect(
    screen.queryByRole("textbox", { name: "Message L2 about your goals" }),
  ).toBeNull();
  expect(screen.queryByRole("article", { name: "Current plan" })).toBeNull();
  expect(
    screen.getAllByText("Ask a colleague for one unprepared question"),
  ).not.toHaveLength(0);
  fireEvent.click(
    screen.getByRole("button", { name: "Not yet · Adjust plan" }),
  );
  expect(
    (
      screen.getByRole("textbox", {
        name: "Message L2 about your goals",
      }) as HTMLTextAreaElement
    ).value,
  ).toContain("Help me choose a better date or a smaller step");
  expect(screen.queryByText(/Update on/)).toBeNull();
  expect(handled).toHaveBeenCalledOnce();
});

it("waits until the requested Learning Profile is active", async () => {
  const { toast } = await import("sonner");
  server.agreed = true;
  const handled = vi.fn();
  openPlanning({
    commitmentRequest: {
      key: "email:other-profile",
      learningProfileId: "other-profile" as Id<"learningProfiles">,
      goalId: "work",
      commitmentId: "answer-live-question",
      intent: "check_in",
    },
    onCommitmentRequestHandled: handled,
  });
  expect(handled).not.toHaveBeenCalled();
  expect(toast.error).not.toHaveBeenCalled();
  expect(
    screen.queryByText("Did you get a chance to try this step?"),
  ).toBeNull();
});

it("makes a missing emailed commitment visible instead of silently consuming it", async () => {
  const { toast } = await import("sonner");
  server.agreed = true;
  const handled = vi.fn();
  openPlanning({
    commitmentRequest: {
      key: "email:missing",
      learningProfileId: "profile" as Id<"learningProfiles">,
      goalId: "work",
      commitmentId: "missing-step",
      intent: "check_in",
    },
    onCommitmentRequestHandled: handled,
  });
  expect(toast.error).toHaveBeenCalled();
  expect(handled).toHaveBeenCalledOnce();
  expect(
    screen.queryByText("Did you get a chance to try this step?"),
  ).toBeNull();
});
