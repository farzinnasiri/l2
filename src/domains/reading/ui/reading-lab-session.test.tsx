// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Id } from "../../../../convex/_generated/dataModel";
import type { ReadingActivityLaunch } from "@/domains/learning-plan/model";

import { ReadingLabSessionFlow } from "./reading-lab-session";

vi.mock("convex/react", () => ({
  useAction: () => vi.fn(),
  useMutation: () => vi.fn(),
  useQuery: () => undefined,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/domains/reading/client/reading-lab-observability", () => ({
  captureReadingLabInteraction: vi.fn(),
}));

const socialLifePreset: ReadingActivityLaunch = {
  kind: "reading_lab",
  format: "article",
  topic: "social life",
  topicSource: "interest",
  length: "medium",
  difficulty: "adaptive",
};

describe("ReadingLabSessionFlow", () => {
  afterEach(cleanup);

  it("replaces the generic chooser when an Activity preset arrives", async () => {
    const { rerender } = render(
      <ReadingLabSessionFlow
        generalConversationId={"conversation-1" as Id<"chatSessions">}
        profile={null}
        onExit={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "New reading" })).toBeTruthy();

    rerender(
      <ReadingLabSessionFlow
        generalConversationId={"conversation-1" as Id<"chatSessions">}
        profile={null}
        onExit={vi.fn()}
        preset={socialLifePreset}
      />,
    );

    expect(await screen.findByRole("heading", { name: "An article on social life" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "New reading" })).toBeNull();
  });
});
