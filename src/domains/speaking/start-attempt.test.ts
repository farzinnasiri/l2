import { describe, expect, it, vi } from "vitest";
import { createSpeakingStartAttempt } from "./start-attempt";
import type { OpenAILiveTransport } from "@/platform/audio/openai-live-webrtc";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function transport(): OpenAILiveTransport {
  return {
    offerSdp: "v=0",
    applyAnswer: vi.fn(),
    setMuted: vi.fn(),
    sendClose: vi.fn(),
    enableRemoteAudio: vi.fn(),
    cleanup: vi.fn(),
  };
}

describe("Speaking Session startup ownership", () => {
  it("disposes late media and never admits after cancellation during preparation", async () => {
    const preparation = deferred<OpenAILiveTransport>();
    const prepared = transport();
    const admit = vi.fn();
    const captured: { signal?: AbortSignal } = {};
    const attempt = createSpeakingStartAttempt({
      prepare: (signal) => {
        expect(signal.aborted).toBe(false);
        captured.signal = signal;
        return preparation.promise;
      },
      admit,
      close: vi.fn(),
    });
    const result = attempt.run();

    attempt.cancel();
    expect(captured.signal?.aborted).toBe(true);
    preparation.resolve(prepared);

    await expect(result).resolves.toEqual({ kind: "cancelled" });
    expect(prepared.cleanup).toHaveBeenCalledOnce();
    expect(admit).not.toHaveBeenCalled();
  });

  it("closes a late admitted session after cancellation", async () => {
    const admission = deferred<{ speakingSessionId: never }>();
    const prepared = transport();
    const close = vi.fn().mockResolvedValue(null);
    const attempt = createSpeakingStartAttempt({
      prepare: async () => prepared,
      admit: () => admission.promise,
      close,
    });
    const result = attempt.run();
    await Promise.resolve();

    attempt.cancel();
    admission.resolve({ speakingSessionId: "speaking-late" as never });

    await expect(result).resolves.toEqual({ kind: "cancelled" });
    expect(prepared.cleanup).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledWith("speaking-late");
  });
});
