// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, type RenderOptions } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PartnerMeetingFlow } from "./partner-meeting-flow";
import { SoundEffectsContextProvider } from "@/platform/sensory/sound-effects";

const soundEffects = { enabled: false, setEnabled: vi.fn(), playSound: vi.fn() };
const renderMeeting = (ui: ReactNode, options?: RenderOptions) => render(ui, {
  wrapper: ({ children }) => <SoundEffectsContextProvider value={soundEffects}>{children}</SoundEffectsContextProvider>,
  ...options,
});

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(cleanup);

describe("Partner meeting", () => {
  it("shows the live preview after the type card exits", async () => {
    const { container } = renderMeeting(<PartnerMeetingFlow language="it" proposal={{ name: "Nico" }} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Buddy" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(container.querySelector("[data-partner-preview]")).toBeNull();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Choose their gender" })).toBeTruthy());
    expect(container.querySelector("[data-partner-preview]")).not.toBeNull();
  });

  it("changes the Partner face and default palette when gender changes", async () => {
    const { container } = renderMeeting(<PartnerMeetingFlow language="it" proposal={{ name: "Nico" }} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Buddy" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Female" })).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Female" }));
    const face = container.querySelector<HTMLElement>("[data-partner-preview] [data-expression]");
    expect(face?.dataset.expression).toBe("happy");
    expect(face?.style.getPropertyValue("--face-outer")).toBe("#286859");

    fireEvent.click(screen.getByRole("button", { name: "Male" }));
    expect(face?.dataset.expression).toBe("playful");
    expect(face?.style.getPropertyValue("--face-outer")).toBe("#a4553e");
  });

  it("moves from a Romantic meeting context straight to color", async () => {
    const onComplete = vi.fn();
    const { container } = renderMeeting(<PartnerMeetingFlow language="it" proposal={{ name: "Nico" }} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Romantic" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Female" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Female" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Choose a name" })).toBeTruthy());
    const customName = screen.getByRole("button", { name: "Use a custom name" });
    fireEvent.click(customName);
    expect(customName.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(customName);
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Warm" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Warm" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "At a café" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "At a café" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Choose their color" })).toBeTruthy());
    expect(screen.queryByRole("heading", { name: "How flirty?" })).toBeNull();

    const advancedColors = screen.getByRole("button", { name: "Advanced color customization" });
    fireEvent.click(advancedColors);
    expect(advancedColors.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("group", { name: "Middle ring color" })).toBeTruthy();
    fireEvent.click(advancedColors);
    await waitFor(() => expect(screen.queryByRole("group", { name: "Middle ring color" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Choose their hair" })).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Textured crop" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Curls" }));
    fireEvent.click(screen.getByRole("button", { name: "Black" }));
    const hairLayer = container.querySelector('[data-partner-preview] [data-hair="woman-curls"][data-hair-color="black"] image');
    expect(hairLayer?.getAttribute("href")).toBe("/images/partners/hair/woman-curls-black.png");
    fireEvent.click(screen.getByRole("button", { name: "No hair" }));
    await waitFor(() => expect(container.querySelector('[data-partner-preview] svg[data-hair="woman-curls"]')).toBeNull());
    expect(screen.getByRole("button", { name: "No hair" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Curls" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Choose an accessory" })).toBeTruthy());
    const flower = screen.getByRole("button", { name: "Flower" });
    expect(flower.querySelector("[data-look]")).toBeNull();
    fireEvent.click(flower);
    expect(container.querySelector('[data-partner-preview] [data-accessory="flower"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Necklace" }));
    await waitFor(() => expect(container.querySelectorAll('[data-partner-preview] [data-accessory="flower"]')).toHaveLength(0));
    expect(container.querySelector('[data-partner-preview] [data-accessory="necklace"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "See all accessories" }));
    expect(screen.getByRole("button", { name: "Beret" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show suggestions" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Beret" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /^Meet / }));
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ hair: "woman-curls", hairColor: "black", accessory: "necklace" }));
  });
});
