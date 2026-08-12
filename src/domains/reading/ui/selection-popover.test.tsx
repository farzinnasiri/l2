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

const meaning = {
  term: "riscrivere",
  translation: "to rewrite",
  grammaticalContext: "An infinitive used for writing something again.",
  contextTranslation: "She is rewriting the rules.",
};

function renderPopover() {
  return render(
    <ReadingSelectionPopover
      selectedText="riscrivere"
      contextSentence="Sta per riscrivere le regole."
      position={{ x: 300, top: 200, bottom: 224 }}
      onClose={vi.fn()}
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
        contextPhrase: "Sta per riscrivere le regole.",
        contextTranslation: "She is rewriting the rules.",
      },
    }));
  });
});
