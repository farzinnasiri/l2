// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { prepareOpenAILiveWebRtc } from "./openai-live-webrtc";

function liveTransportHarness(readyState: RTCDataChannelState = "open") {
  const track = { enabled: true, stop: vi.fn() };
  const microphone = { getTracks: () => [track], getAudioTracks: () => [track] };
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue(microphone) } });
  const dataListeners = new Map<string, (event: MessageEvent) => void>();
  const events = {
    readyState, close: vi.fn(), send: vi.fn(),
    addEventListener: vi.fn((type: string, listener: (event: MessageEvent) => void) => { dataListeners.set(type, listener); }),
  };
  const connection = {
    iceGatheringState: "complete", connectionState: "new", localDescription: null as RTCSessionDescriptionInit | null,
    createDataChannel: vi.fn(() => events), addEventListener: vi.fn(), addTrack: vi.fn(), close: vi.fn(),
    createOffer: vi.fn().mockResolvedValue({ type: "offer", sdp: "offer-sdp" }),
    setLocalDescription: vi.fn(async function (this: typeof connection, description) { this.localDescription = description; }),
    setRemoteDescription: vi.fn().mockResolvedValue(undefined),
  };
  const analyser = { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 8, getByteTimeDomainData: vi.fn(), disconnect: vi.fn() };
  const audioContext = {
    resume: vi.fn().mockResolvedValue(undefined), close: vi.fn().mockResolvedValue(undefined),
    createMediaStreamSource: vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() })), createAnalyser: vi.fn(() => analyser),
  };
  vi.stubGlobal("RTCPeerConnection", function PeerConnectionMock() { return connection; });
  vi.stubGlobal("AudioContext", function AudioContextMock() { return audioContext; });
  vi.stubGlobal("MediaStream", class MediaStream {});
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
  const audioElement = document.createElement("audio");
  vi.spyOn(audioElement, "pause").mockImplementation(() => undefined);
  vi.spyOn(audioElement, "play").mockResolvedValue(undefined);
  return {
    audioElement, audioContext, connection, events, track,
    providerMessage(value: unknown) { dataListeners.get("message")?.({ data: JSON.stringify(value) } as MessageEvent); },
  };
}

const prepare = (harness: ReturnType<typeof liveTransportHarness>) => prepareOpenAILiveWebRtc({
  audioElement: harness.audioElement, onEvent: vi.fn(), onConnectionState: vi.fn(),
  onAudioBlocked: vi.fn(), onLocalLevel: vi.fn(), onRemoteLevel: vi.fn(),
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("OpenAI Live browser resource acquisition", () => {
  it("releases the microphone, peer, data channel, and audio context when setup fails", async () => {
    const harness = liveTransportHarness();
    harness.audioContext.resume.mockRejectedValueOnce(new Error("audio setup failed"));
    await expect(prepare(harness)).rejects.toThrow("audio setup failed");
    expect(harness.track.stop).toHaveBeenCalledOnce();
    expect(harness.events.close).toHaveBeenCalledOnce();
    expect(harness.connection.close).toHaveBeenCalledOnce();
    expect(harness.audioContext.close).toHaveBeenCalledOnce();
  });

  it.each([
    ["provider controls are unavailable", "connecting" as const, async (transport: Awaited<ReturnType<typeof prepare>>) => {
      await expect(transport.setMuted(true)).rejects.toThrow("not connected");
    }],
    ["an unmute is rejected", "open" as const, async (transport: Awaited<ReturnType<typeof prepare>>, harness: ReturnType<typeof liveTransportHarness>) => {
      const mute = transport.setMuted(true);
      harness.providerMessage({ type: "session.input_audio.muted", client_event_id: JSON.parse(String(harness.events.send.mock.calls[0]?.[0])).event_id });
      await mute;
      const unmute = transport.setMuted(false);
      harness.providerMessage({ type: "error", error: { client_event_id: JSON.parse(String(harness.events.send.mock.calls[1]?.[0])).event_id, code: "unmute_rejected" } });
      await expect(unmute).rejects.toThrow("unmute_rejected");
    }],
    ["a mute acknowledgment times out", "open" as const, async (transport: Awaited<ReturnType<typeof prepare>>) => {
      vi.useFakeTimers();
      const mute = expect(transport.setMuted(true)).rejects.toThrow("not acknowledged");
      await vi.advanceTimersByTimeAsync(5_000);
      await mute;
    }],
  ])("keeps local capture muted when %s", async (_label, readyState, exercise) => {
    const harness = liveTransportHarness(readyState);
    const transport = await prepare(harness);
    await exercise(transport, harness);
    expect(harness.track.enabled).toBe(false);
    transport.cleanup();
  });
});
