// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { coordinatedPlan } from "../../../../convex/domains/learning_plan/planning.fixture";
import { PlanningDraftView } from "./planning-draft-view";

afterEach(() => {
  cleanup();
});

it("blocks a goal date that falls before the last step", async () => {
  const plan = coordinatedPlan();
  const work = plan.goals.find((goal) => goal.id === "work")!;
  work.targetDate = "2026-11-20";
  plan.commitments = [
    {
      id: "cafe",
      goalId: "work",
      title: "Order something in Italian at a café.",
      targetDate: "2026-11-14",
      proof: "Order without switching to English",
      ifStuck: "Point and name the item",
    },
  ];
  const onChangeDate = vi.fn();
  render(
    <PlanningDraftView
      plan={plan}
      mode="proposal"
      onAgree={vi.fn()}
      onChangeDate={onChangeDate}
    />,
  );

  const proposal = screen.getByRole("article", { name: "Proposed plan" });
  fireEvent.click(within(proposal).getByRole("button", { name: "View plan" }));
  await waitFor(() =>
    expect(within(proposal).getByRole("button", { name: "Change goal date" })).toBeTruthy(),
  );
  fireEvent.click(within(proposal).getByRole("button", { name: "Change goal date" }));
  const date = screen.getByLabelText("Target date for Handle work meetings");
  fireEvent.change(date, { target: { value: "2026-11-01" } });

  expect(screen.getByText(/The last step is Nov 14/)).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Save date" }).hasAttribute("disabled"),
  ).toBe(true);
  expect(onChangeDate).not.toHaveBeenCalled();
});
