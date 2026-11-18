import { afterEach, describe, expect, it, vi } from "vitest";
import { createEpisodeSpeech } from "./episode-speech";

function speechFixture() {
  const generate = vi.fn().mockResolvedValue("mp3");
  const playAudio = vi.fn().mockResolvedValue(undefined);
  const playBrowser = vi.fn().mockResolvedValue(undefined);
  const online = vi.fn().mockReturnValue(true);
  const speech = createEpisodeSpeech({ voices: { merchant: "Sulafat", courier: "Fenrir" }, language: "it", generate, playAudio, playBrowser, online });
  return { speech, generate, playAudio, playBrowser, online };
}
afterEach(() => vi.useRealTimers());

describe("episode speech", () => {
  it("reuses replays, slow and phone playback, while keeping speakers distinct", async () => {
    const { speech, generate, playAudio } = speechFixture();
    await speech.speak("Buongiorno", { speaker: "merchant" }).finished;
    await speech.speak("Buongiorno", { speaker: "merchant", phone: true }).finished;
    expect(generate).toHaveBeenCalledTimes(1);
    await speech.speak("Buongiorno", { speaker: "merchant", slow: true, phone: true }).finished;
    await speech.speak("Buongiorno", { speaker: "merchant", slow: true, phone: true }).finished;
    expect(generate).toHaveBeenCalledTimes(1);
    expect(playAudio).toHaveBeenLastCalledWith("mp3", { speaker: "merchant", slow: true, phone: true }, expect.any(AbortSignal));
    await speech.speak("Buongiorno", { speaker: "courier" }).finished;
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it.each(["provider", "offline"])("keeps the session on browser speech after a hard %s failure, including cached lines", async failure => {
    const { speech, generate, playBrowser, playAudio, online } = speechFixture();
    await speech.speak("Buongiorno", { speaker: "merchant" }).finished;
    if (failure === "provider") generate.mockRejectedValueOnce(new Error("Provider down"));
    else online.mockReturnValue(false);
    await speech.speak("Pronto", { speaker: "courier" }).finished;
    online.mockReturnValue(true);
    await speech.speak("Buongiorno", { speaker: "merchant" }).finished;
    await speech.speak("Un pacco", { speaker: "courier" }).finished;
    expect(generate).toHaveBeenCalledTimes(failure === "provider" ? 2 : 1);
    expect(playBrowser).toHaveBeenCalledTimes(3);
    expect(playAudio).toHaveBeenCalledTimes(1);
    expect(speech.isSpeaking()).toBe(false);
  });

  it("keeps waiting past four seconds and plays Gemini when the current line arrives", async () => {
    vi.useFakeTimers();
    const { speech, generate, playBrowser, playAudio } = speechFixture();
    let deliver!: (value: string) => void;
    generate.mockReturnValue(new Promise<string>(resolve => { deliver = resolve; }));
    const playback = speech.speak("Buongiorno", { speaker: "merchant" });
    expect(speech.getState()).toBe("pending");
    await vi.advanceTimersByTimeAsync(6000);
    expect(speech.getState()).toBe("pending");
    expect(playBrowser).not.toHaveBeenCalled();
    expect(playAudio).not.toHaveBeenCalled();
    deliver("Gemini mp3");
    await playback.finished;
    expect(playAudio).toHaveBeenCalledWith("Gemini mp3", expect.any(Object), expect.any(AbortSignal));
    expect(playBrowser).not.toHaveBeenCalled();
    expect(speech.getState()).toBe("idle");
  });

  it("gives up silently at ten seconds, caches late audio for replay, and keeps Gemini available", async () => {
    vi.useFakeTimers();
    const { speech, generate, playBrowser, playAudio } = speechFixture();
    let deliver!: (value: string) => void;
    generate.mockReturnValue(new Promise<string>(resolve => { deliver = resolve; }));
    const first = speech.speak("Buongiorno", { speaker: "merchant" });
    await vi.advanceTimersByTimeAsync(9999);
    expect(speech.getState()).toBe("pending");
    expect(playBrowser).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await first.finished;
    expect(speech.getState()).toBe("idle");
    expect(playBrowser).not.toHaveBeenCalled();
    deliver("late mp3");
    await Promise.resolve();
    expect(playAudio).not.toHaveBeenCalled();
    await speech.speak("Buongiorno", { speaker: "merchant" }).finished;
    expect(playAudio).toHaveBeenCalledWith("late mp3", expect.any(Object), expect.any(AbortSignal));
    expect(generate).toHaveBeenCalledTimes(1);
    expect(playBrowser).not.toHaveBeenCalled();
  });

  it("stops pending and active playback without a late start or fallback", async () => {
    const { speech, generate, playAudio, playBrowser } = speechFixture();
    let deliver!: (value: string) => void;
    generate.mockReturnValue(new Promise<string>(resolve => { deliver = resolve; }));
    const pending = speech.speak("Buongiorno", { speaker: "merchant" });
    speech.stop();
    await pending.finished;
    deliver("mp3");
    await Promise.resolve();
    expect(playAudio).not.toHaveBeenCalled();
    expect(playBrowser).not.toHaveBeenCalled();
    let signal!: AbortSignal;
    playAudio.mockImplementation((_audio, _options, value: AbortSignal) => new Promise<void>(resolve => {
      signal = value; value.addEventListener("abort", () => resolve(), { once: true });
    }));
    const active = speech.speak("Buongiorno", { speaker: "merchant" });
    await vi.waitFor(() => expect(playAudio).toHaveBeenCalledTimes(1));
    speech.stop();
    await active.finished;
    expect(signal.aborted).toBe(true);
    expect(speech.isSpeaking()).toBe(false);
  });
});
