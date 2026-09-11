// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionSetupProgress, SessionSetupShell } from "./session-setup";

afterEach(() => {
  cleanup();
});

describe("SessionSetupShell", () => {
  it("labels the top action as Back to Home and uses it to leave setup", () => {
    const onExit = vi.fn();
    render(
      <SessionSetupShell onExit={onExit}>
        <p>Stage</p>
      </SessionSetupShell>,
    );

    screen.getByRole("button", { name: "Back to Home" }).click();
    expect(onExit).toHaveBeenCalledOnce();
  });
});

describe("SessionSetupProgress", () => {
  it("exposes every step label and marks the current step", () => {
    render(<SessionSetupProgress steps={["Subject", "Support", "Detail", "Review"]} activeStep={1} />);

    const progress = screen.getByRole("navigation", { name: "Setup progress" });
    expect(progress.textContent).toContain("Subject");
    expect(progress.textContent).toContain("Support");
    expect(progress.textContent).toContain("Detail");
    expect(progress.textContent).toContain("Review");
    expect(screen.getByText("Support").getAttribute("aria-current")).toBe("step");
    expect(screen.getByText("Subject").getAttribute("aria-current")).toBeNull();
  });
});
