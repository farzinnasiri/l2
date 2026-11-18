// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createEpisode, episodeReducer } from "../engine";
import { italianNeighborhood as pack } from "../packs/italian-neighborhood";
import type { LifeEpisodeGame } from "../client/use-life-episode";
import { NpcSpeech } from "./npc-speech";

vi.mock("framer-motion", () => ({ useReducedMotion: () => true }));
afterEach(cleanup);

it("keeps the replay action in place while speech generates, in person and on a call", () => {
  const state = episodeReducer(pack, episodeReducer(pack, createEpisode(pack, 1, 1), { type: "start", name: "Farzin" }), { type: "interact", place: "market" });
  const replay = vi.fn();
  const view = { state, replay, sound: true, speaking: false, voicePending: false, captions: false, setCaptions: vi.fn(), busy: false, awaitingGreeting: false } satisfies Pick<LifeEpisodeGame, "state" | "replay" | "sound" | "speaking" | "voicePending" | "captions" | "setCaptions" | "busy" | "awaitingGreeting">;
  for (const telephone of [false, true]) {
    const { rerender, unmount } = render(<NpcSpeech game={view} pack={pack} telephone={telephone} />);
    const button = screen.getByRole("button", { name: "Hear it again, slowly" });
    rerender(<NpcSpeech game={{ ...view, voicePending: true }} pack={pack} telephone={telephone} />);
    expect(screen.getByRole("button", { name: "Hear it again, slowly" })).toBe(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
    rerender(<NpcSpeech game={view} pack={pack} telephone={telephone} />);
    expect(button.getAttribute("aria-busy")).toBe("false");
    fireEvent.click(button);
    unmount();
  }
  expect(replay).toHaveBeenCalledTimes(2);
});
