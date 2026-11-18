// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useLifeEpisode } from "./use-life-episode";
import { italianNeighborhood } from "../packs/italian-neighborhood";
import { mockEpisodeServices } from "./mock-services";

const voice = vi.hoisted(() => ({ generate: vi.fn(), playAudio: vi.fn(), playBrowser: vi.fn(), startRecording: vi.fn() }));
vi.mock("convex/react", () => ({ useAction: () => voice.generate }));
vi.mock("./browser-episode-speech", () => ({ createBrowserEpisodeSpeech: () => ({ playAudio: voice.playAudio, playBrowser: voice.playBrowser, unlock() {}, dispose() {} }) }));
vi.mock("@/platform/audio/use-audio-recorder", () => ({ useAudioRecorder: () => ({ isRecording: false, startRecording: voice.startRecording, cancelRecording: vi.fn() }) }));
vi.mock("@/platform/sensory/sound-effects", () => ({ useSoundEffects: () => ({ enabled: true, setEnabled: vi.fn(), playSound: vi.fn() }) }));
afterEach(() => vi.clearAllMocks());

it.each(["pause", "reply", "record", "leave", "prompt"])("discards Rita's pending audio after %s", async interruption => {
  let deliver!: (value: string) => void;
  voice.generate.mockReturnValueOnce(new Promise<string>(resolve => { deliver = resolve; })).mockReturnValue(new Promise<never>(() => {}));
  const services = { ...mockEpisodeServices, mode: "real" as const, turn: vi.fn(() => new Promise<never>(() => {})) };
  const { result, unmount } = renderHook(() => useLifeEpisode(italianNeighborhood, services, 3));
  act(() => { result.current.start("Farzin"); });
  act(() => { result.current.dispatch({ type: "interact", place: "market" }); });
  await waitFor(() => expect(voice.generate).toHaveBeenCalledTimes(1));
  expect(result.current.voicePending).toBe(true);
  expect(result.current.speaking).toBe(false);
  act(() => {
    if (interruption === "pause") result.current.pause();
    if (interruption === "reply") void result.current.send("Vorrei dei pomodori.");
    if (interruption === "record") void result.current.toggleRecording();
    if (interruption === "leave") result.current.restart();
    if (interruption === "prompt") result.current.dispatch({ type: "npc_greeting", result: { npcLines: [{ speakerId: "merchant", text: "Un momento, arrivo.", translation: "One moment." }], learnerMove: "greeting", facts: [], proposedOutcome: null, npcMood: "warm", languageNote: null } });
  });
  if (interruption === "prompt") expect(voice.generate).toHaveBeenCalledTimes(2);
  if (interruption !== "prompt") expect(result.current.voicePending).toBe(false);
  await act(async () => { deliver("rita mp3"); });
  expect(voice.playAudio).not.toHaveBeenCalled();
  expect(voice.playBrowser).not.toHaveBeenCalled();
  unmount();
});
