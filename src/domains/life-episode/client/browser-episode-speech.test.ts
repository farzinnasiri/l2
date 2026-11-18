// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createBrowserEpisodeSpeech } from "./browser-episode-speech";

afterEach(() => vi.unstubAllGlobals());

it("plays a slow phone call through the telephone chain and releases its audio on stop", async () => {
  function node() { return { connect: vi.fn((next: unknown) => next), disconnect: vi.fn() }; }
  const source = node();
  const high = { ...node(), type: "", frequency: { value: 0 } };
  const low = { ...node(), type: "", frequency: { value: 0 } };
  const compressor = { ...node(), threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 } };
  const destination = {};
  const play = vi.fn().mockResolvedValue(undefined);
  const pause = vi.fn();
  const audios: { src: string; preservesPitch: boolean; playbackRate: number }[] = [];
  vi.stubGlobal("Audio", class {
    src: string; preservesPitch = false; playbackRate = 1;
    play = play; pause = pause; removeAttribute = vi.fn(); load = vi.fn();
    constructor(src: string) { this.src = src; audios.push(this); }
  });
  vi.stubGlobal("AudioContext", class {
    state = "running"; destination = destination;
    createMediaElementSource = () => source;
    createBiquadFilter = vi.fn().mockReturnValueOnce(high).mockReturnValueOnce(low);
    createDynamicsCompressor = () => compressor;
    resume = vi.fn().mockResolvedValue(undefined); close = vi.fn().mockResolvedValue(undefined);
  });
  const player = createBrowserEpisodeSpeech("it-IT");
  const controller = new AbortController();
  const finished = player.playAudio("mp3", { speaker: "courier", slow: true, phone: true }, controller.signal);
  await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(audios[0]).toMatchObject({ preservesPitch: true, playbackRate: 0.85 });
  expect(high).toMatchObject({ type: "highpass", frequency: { value: 300 } });
  expect(low).toMatchObject({ type: "lowpass", frequency: { value: 3400 } });
  expect(source.connect).toHaveBeenCalledWith(high);
  expect(high.connect).toHaveBeenCalledWith(low);
  expect(low.connect).toHaveBeenCalledWith(compressor);
  expect(compressor.connect).toHaveBeenCalledWith(destination);
  controller.abort();
  await finished;
  expect(pause).toHaveBeenCalled();
  for (const connected of [source, high, low, compressor]) expect(connected.disconnect).toHaveBeenCalledOnce();
  player.dispose();
});
