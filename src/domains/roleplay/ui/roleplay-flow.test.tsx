// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RoleplayFlow } from "./roleplay-flow";

const setup = vi.hoisted(() => ({
  stage: "choose" as const,
  entryPath: "situation" as const,
  setEntryPath: vi.fn(),
  bucketId: "food",
  selectedSceneId: "busy_counter",
  setSelectedSceneId: vi.fn(),
  customSituation: "",
  setCustomSituation: vi.fn(),
  skillCategoryId: "numbers",
  setSkillCategoryId: vi.fn(),
  skillId: "count",
  setSkillId: vi.fn(),
  customSkill: "",
  setCustomSkill: vi.fn(),
  difficulty: "adaptive" as const,
  setDifficulty: vi.fn(),
  explicitCast: null as string | null,
  setExplicitCast: vi.fn(),
  suggestionAction: null as "surprise" | "remix" | "shape" | null,
  error: null as string | null,
  selectedBucket: {
    id: "food",
    label: "Food",
    icon: () => null,
    scenes: [{ id: "busy_counter", title: "Busy counter", seed: "Order at a crowded counter." }],
  },
  selectedSkillCategory: { id: "numbers", label: "Numbers", targets: [] },
  trimmedCustomSituation: "",
  isSuggesting: false,
  situationLabel: "Busy counter",
  setupSummary: "Adaptive",
  cancelSuggestions: vi.fn(),
  selectBucket: vi.fn(),
  start: vi.fn(),
  surprise: vi.fn(),
  remix: vi.fn(),
  shapeCustom: vi.fn(),
}));

vi.mock("@/domains/roleplay/client/use-roleplay-setup", () => ({
  useRoleplaySetup: () => setup,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setup.customSituation = "";
  setup.trimmedCustomSituation = "";
  setup.error = "Could not shape this roleplay moment.";
});

describe("Roleplay setup surprise", () => {
  it("stays on the path chooser when the surprise suggestion fails", async () => {
    setup.error = "Could not shape this roleplay moment.";
    setup.surprise.mockResolvedValue({ ok: false });
    render(
      <RoleplayFlow
        coachSessionId={"jd7sessions000000000000000" as never}
        onExit={vi.fn()}
        onStarted={vi.fn()}
      />,
    );

    screen.getByRole("button", { name: /Surprise me/i }).click();
    await waitFor(() => expect(setup.surprise).toHaveBeenCalledOnce());
    expect(screen.getByRole("heading", { name: "New roleplay" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "What happens?" })).toBeNull();
  });

  it("advances to the moment only after a successful surprise suggestion", async () => {
    setup.error = null;
    setup.surprise.mockResolvedValue({ ok: true });
    render(
      <RoleplayFlow
        coachSessionId={"jd7sessions000000000000000" as never}
        onExit={vi.fn()}
        onStarted={vi.fn()}
      />,
    );

    screen.getByRole("button", { name: /Surprise me/i }).click();
    await waitFor(() => expect(screen.getByRole("heading", { name: "What happens?" })).toBeTruthy());
  });
});
