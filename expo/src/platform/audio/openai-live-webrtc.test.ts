// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { prepareOpenAILiveWebRtc } from "./openai-live-webrtc";

function liveTransportHarness(readyState: RTCDataChannelState = "open") {
  const track = { enabled: true, stop: vi.fn() };
  const microphone = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue(microphone) },
  });
  const dataListeners = new Map<string, (event: MessageEvent) => void>();
  const events = {
    readyState,
    close: vi.fn(),
    send: vi.fn(),
    addEventListener: vi.fn((type: string, listener: (event: MessageEvent) => void) => {
      dataListeners.set(type, listener);
    }),
  };
  const connection = {
    iceGatheringState: "complete",
    connectionState: "new",
    localDescription: null as RTCSessionDescriptionInit | null,
    createDataChannel: vi.fn(() => events),
    addEventListener: vi.fn(),
    addTrack: vi.fn(),
    createOffer: vi.fn().mockResolvedValue({ type: "offer", sdp: "offer-sdp" }),
    setLocalDescription: vi.fn(async function (this: typeof connection, description) {
      this.localDescription = description;
    }),
    setRemoteDescription: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
  };
  const source = { connect: vi.fn(), disconnect: vi.fn() };
  const analyser = {
    fftSize: 0,
    smoothingTimeConstant: 0,
    frequencyBinCount: 8,
    getByteTimeDomainData: vi.fn(),
    disconnect: vi.fn(),
  };
  const audioContext = {
    resume: vi.fn().mockResolvedValue(undefined),
    createMediaStreamSource: vi.fn(() => source),
    createAnalyser: vi.fn(() => analyser),
    close: vi.fn().mockResolvedValue(undefined),
  };
  vi.stubGlobal("RTCPeerConnection", function PeerConnectionMock() {
    return connection;
  });
  vi.stubGlobal("AudioContext", function AudioContextMock() {
    return audioContext;
  });
  vi.stubGlobal("MediaStream", class MediaStream {});
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
  const audioElement = document.createElement("audio");
  vi.spyOn(audioElement, "pause").mockImplementation(() => undefined);
  vi.spyOn(audioElement, "play").mockResolvedValue(undefined);

  return {
    audioElement,
    events,
    track,
    providerMessage(value: unknown) {
      dataListeners.get("message")?.({ data: JSON.stringify(value) } as MessageEvent);
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("OpenAI Live browser resource acquisition", () => {
  it("releases the microphone, peer, data channel, and audio context when setup fails", async () => {
    const stop = vi.fn();
    const microphone = { getTracks: () => [{ stop }] };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(microphone) },
    });
    const events = { close: vi.fn(), addEventListener: vi.fn() };
    const connection = {
      createDataChannel: vi.fn(() => events),
      close: vi.fn(),
    };
    const audioContext = {
      resume: vi.fn().mockRejectedValue(new Error("audio setup failed")),
      close: vi.fn().mockResolvedValue(undefined),
    };
    function PeerConnectionMock() {
      return connection;
    }
    function AudioContextMock() {
      return audioContext;
    }
    vi.stubGlobal("RTCPeerConnection", PeerConnectionMock);
    vi.stubGlobal("AudioContext", AudioContextMock);
    vi.stubGlobal("MediaStream", class MediaStream {});
    const audioElement = document.createElement("audio");
    vi.spyOn(audioElement, "pause").mockImplementation(() => undefined);

    await expect(prepareOpenAILiveWebRtc({
      audioElement,
      onEvent: vi.fn(),
      onConnectionState: vi.fn(),
      onAudioBlocked: vi.fn(),
      onLocalLevel: vi.fn(),
      onRemoteLevel: vi.fn(),
    })).rejects.toThrow("audio setup failed");

    expect(stop).toHaveBeenCalledOnce();
    expect(events.close).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledOnce();
    expect(audioContext.close).toHaveBeenCalledOnce();
  });

  it("keeps local capture muted when provider controls are unavailable", async () => {
    const harness = liveTransportHarness("connecting");
    const transport = await prepareOpenAILiveWebRtc({
      audioElement: harness.audioElement,
      onEvent: vi.fn(),
      onConnectionState: vi.fn(),
      onAudioBlocked: vi.fn(),
      onLocalLevel: vi.fn(),
      onRemoteLevel: vi.fn(),
    });

    await expect(transport.setMuted(true)).rejects.toThrow("not connected");

    expect(harness.track.enabled).toBe(false);
    transport.cleanup();
  });

  it("keeps local capture muted when an unmute is rejected", async () => {
    const harness = liveTransportHarness();
    const transport = await prepareOpenAILiveWebRtc({
      audioElement: harness.audioElement,
      onEvent: vi.fn(),
      onConnectionState: vi.fn(),
      onAudioBlocked: vi.fn(),
      onLocalLevel: vi.fn(),
      onRemoteLevel: vi.fn(),
    });
    const mute = transport.setMuted(true);
    const muteEvent = JSON.parse(String(harness.events.send.mock.calls[0]?.[0]));
    harness.providerMessage({
      type: "session.input_audio.muted",
      client_event_id: muteEvent.event_id,
    });
    await mute;

    const unmute = transport.setMuted(false);
    const unmuteEvent = JSON.parse(String(harness.events.send.mock.calls[1]?.[0]));
    harness.providerMessage({
      type: "error",
      error: { client_event_id: unmuteEvent.event_id, code: "unmute_rejected" },
    });

    await expect(unmute).rejects.toThrow("unmute_rejected");
    expect(harness.track.enabled).toBe(false);
    transport.cleanup();
  });

  it("keeps local capture muted when a mute acknowledgment times out", async () => {
    vi.useFakeTimers();
    const harness = liveTransportHarness();
    const transport = await prepareOpenAILiveWebRtc({
      audioElement: harness.audioElement,
      onEvent: vi.fn(),
      onConnectionState: vi.fn(),
      onAudioBlocked: vi.fn(),
      onLocalLevel: vi.fn(),
      onRemoteLevel: vi.fn(),
    });

    const mute = transport.setMuted(true);
    const assertion = expect(mute).rejects.toThrow("not acknowledged");
    await vi.advanceTimersByTimeAsync(5_000);
    await assertion;

    expect(harness.track.enabled).toBe(false);
    transport.cleanup();
  });
});
