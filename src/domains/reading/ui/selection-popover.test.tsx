// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReadingSelectionPopover } from "./selection-popover";

const mocks = vi.hoisted(() => ({
  addOrAppendMeaning: vi.fn(),
  getTermMeaning: vi.fn(),
  play: vi.fn(),
  playSound: vi.fn(),
  stop: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("convex/react", () => ({
  useAction: () => mocks.getTermMeaning,
  useMutation: () => mocks.addOrAppendMeaning,
}));

vi.mock("@/domains/identity/ui/auth-context", () => ({
  useAuth: () => ({ user: { uid: "learner-1" } }),
}));

vi.mock("@/domains/learning-profile/ui/language-context", () => ({
  useLanguage: () => ({ learningProfileId: "profile-1" }),
}));

vi.mock("@/platform/sensory/sound-effects", () => ({
  useSoundEffects: () => ({ playSound: mocks.playSound }),
}));

vi.mock("@/platform/audio/tts-context", () => ({
  useTTS: () => ({
    play: mocks.play,
    stop: mocks.stop,
    isPlaying: false,
    isLoading: false,
    currentText: null,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
  },
}));

const meaning = {
  term: "riscrivere",
  translation: "to rewrite",
  grammaticalContext: "An infinitive used for writing something again.",
  examples: [
    { text: "Sta per riscrivere le regole.", translation: "She is about to rewrite the rules." },
    { text: "Devo riscrivere questa email.", translation: "I need to rewrite this email." },
  ],
};

function renderPopover(onClose = vi.fn()) {
  return render(
    <ReadingSelectionPopover
      selectedText="riscrivere"
      contextSentence="Sta per riscrivere le regole."
      position={{ x: 300, top: 200, bottom: 224 }}
      onClose={onClose}
    />,
  );
}

describe("ReadingSelectionPopover", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTermMeaning.mockResolvedValue(meaning);
    mocks.addOrAppendMeaning.mockResolvedValue({
      id: "term-1",
      created: true,
      duplicate: false,
      restored: false,
    });
  });

  afterEach(cleanup);

  it("clears the persistent selection highlight when the popover closes", () => {
    const onClose = vi.fn();
    const highlight = document.createElement("span");
    highlight.setAttribute("data-l2-selection-highlight", "");
    document.body.appendChild(highlight);
    renderPopover(onClose);

    fireEvent.pointerDown(document.body);

    expect(document.querySelector("[data-l2-selection-highlight]")).toBeNull();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("pronounces the learning-language Term from the expanded explanation", async () => {
    renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "Explain" }));
    await screen.findByText("to rewrite");

    fireEvent.click(screen.getByRole("button", { name: "Listen to riscrivere" }));

    expect(mocks.play).toHaveBeenCalledWith("riscrivere");
  });

  it("saves a selected Term directly from the compact pill", async () => {
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    await waitFor(() => expect(mocks.addOrAppendMeaning).toHaveBeenCalledWith({
      learningProfileId: "profile-1",
      term: "riscrivere",
      meaning: {
        translation: "to rewrite",
        grammaticalContext: "An infinitive used for writing something again.",
        examples: [
          { text: "Sta per riscrivere le regole.", translation: "She is about to rewrite the rules." },
          { text: "Devo riscrivere questa email.", translation: "I need to rewrite this email." },
        ],
      },
    }));
  });

  it("finishes the save interaction before the network work completes", () => {
    mocks.getTermMeaning.mockReturnValue(new Promise(() => {}));
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    expect(screen.getByRole("button", { name: "riscrivere saved" })).toBeTruthy();
  });

  it("notifies the learner if the optimistic save later fails", async () => {
    mocks.addOrAppendMeaning.mockRejectedValue(new Error("Save failed"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    expect(screen.getByRole("button", { name: "riscrivere saved" })).toBeTruthy();
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Term wasn’t saved. Select it to try again.",
      );
    });
    consoleError.mockRestore();
  });

  it("refuses to save when the active backend does not return context examples", async () => {
    mocks.getTermMeaning.mockResolvedValue({
      term: "riscrivere",
      translation: "to rewrite",
      grammaticalContext: "An infinitive used for writing something again.",
      contextTranslation: "She is about to rewrite the rules.",
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    renderPopover();

    fireEvent.click(screen.getByRole("button", { name: "Save riscrivere" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Term wasn’t saved. Select it to try again.",
      );
    });
    expect(mocks.addOrAppendMeaning).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save riscrivere" })).toBeTruthy();
    consoleError.mockRestore();
  });
});
