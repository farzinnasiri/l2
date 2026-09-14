export type OpenAILiveBrowserEvent = Record<string, unknown> & { type?: string };

export type OpenAILiveTransport = {
  offerSdp: string;
  applyAnswer: (sdp: string) => Promise<void>;
  setMuted: (muted: boolean) => Promise<void>;
  sendClose: () => void;
  enableRemoteAudio: () => Promise<void>;
  cleanup: () => void;
};

function aborted() {
  return new DOMException("Speaking startup was cancelled", "AbortError");
}

function waitForIceGathering(connection: RTCPeerConnection, signal?: AbortSignal) {
  if (connection.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timeout);
      connection.removeEventListener("icegatheringstatechange", onState);
      signal?.removeEventListener("abort", onAbort);
    };
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("Timed out while preparing the connection."));
    }, 10_000);
    function onState() {
      if (connection.iceGatheringState !== "complete") return;
      cleanup();
      resolve();
    }
    function onAbort() {
      cleanup();
      reject(aborted());
    }
    connection.addEventListener("icegatheringstatechange", onState);
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
}

function startLevelMeter(
  context: AudioContext,
  stream: MediaStream,
  onLevel: (level: number) => void,
) {
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.82;
  source.connect(analyser);
  const samples = new Uint8Array(analyser.frequencyBinCount);
  let frame = 0;
  const update = () => {
    analyser.getByteTimeDomainData(samples);
    let energy = 0;
    for (const sample of samples) {
      const centered = (sample - 128) / 128;
      energy += centered * centered;
    }
    const rms = Math.sqrt(energy / samples.length);
    onLevel(Math.max(0, Math.min(1, (rms - 0.015) * 7)));
    frame = window.requestAnimationFrame(update);
  };
  frame = window.requestAnimationFrame(update);
  return () => {
    window.cancelAnimationFrame(frame);
    source.disconnect();
    analyser.disconnect();
    onLevel(0);
  };
}

export async function prepareOpenAILiveWebRtc(input: {
  audioElement: HTMLAudioElement;
  onEvent: (event: OpenAILiveBrowserEvent) => void;
  onConnectionState: (state: RTCPeerConnectionState) => void;
  onAudioBlocked: () => void;
  onLocalLevel: (level: number) => void;
  onRemoteLevel: (level: number) => void;
  signal?: AbortSignal;
}): Promise<OpenAILiveTransport> {
  let microphone: MediaStream | null = null;
  let connection: RTCPeerConnection | null = null;
  let events: RTCDataChannel | null = null;
  let audioContext: AudioContext | null = null;
  const stopMeters: Array<() => void> = [];
  let cleaned = false;
  let localMuted = false;
  const pendingCommands = new Map<string, {
    expectedType: string;
    resolve: () => void;
    reject: (error: Error) => void;
    timeout: number;
  }>();

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    stopMeters.forEach((stop) => stop());
    for (const pending of pendingCommands.values()) {
      window.clearTimeout(pending.timeout);
      pending.reject(new Error("The audio connection closed"));
    }
    pendingCommands.clear();
    for (const track of microphone?.getTracks() ?? []) track.stop();
    const remote = input.audioElement.srcObject;
    if (remote instanceof MediaStream) {
      for (const track of remote.getTracks()) track.stop();
    }
    input.audioElement.pause();
    input.audioElement.srcObject = null;
    events?.close();
    connection?.close();
    if (audioContext) void audioContext.close();
  };

  try {
    microphone = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    if (input.signal?.aborted) throw aborted();
    connection = new RTCPeerConnection();
    events = connection.createDataChannel("oai-events");
    audioContext = new AudioContext();
    await audioContext.resume();
    if (input.signal?.aborted) throw aborted();
    stopMeters.push(startLevelMeter(audioContext, microphone, input.onLocalLevel));

    events.addEventListener("message", (message) => {
      try {
        const event: unknown = JSON.parse(String(message.data));
        if (event && typeof event === "object" && !Array.isArray(event)) {
          const providerEvent = event as OpenAILiveBrowserEvent;
          const error = providerEvent.error && typeof providerEvent.error === "object"
            ? providerEvent.error as Record<string, unknown>
            : null;
          const clientEventId = typeof providerEvent.client_event_id === "string"
            ? providerEvent.client_event_id
            : typeof error?.client_event_id === "string"
              ? error.client_event_id
              : null;
          const pending = clientEventId ? pendingCommands.get(clientEventId) : undefined;
          if (clientEventId && pending) {
            if (providerEvent.type === pending.expectedType) {
              window.clearTimeout(pending.timeout);
              pendingCommands.delete(clientEventId);
              pending.resolve();
            } else if (providerEvent.type === "error") {
              window.clearTimeout(pending.timeout);
              pendingCommands.delete(clientEventId);
              pending.reject(new Error(typeof error?.code === "string" ? error.code : "Live command rejected"));
            }
          }
          input.onEvent(providerEvent);
        }
      } catch {
        // Ignore malformed provider messages. The server remains authoritative.
      }
    });
    connection.addEventListener("connectionstatechange", () => {
      input.onConnectionState(connection!.connectionState);
    });
    connection.addEventListener("track", (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      input.audioElement.srcObject = stream;
      stopMeters.push(startLevelMeter(audioContext!, stream, input.onRemoteLevel));
      void input.audioElement.play().catch(input.onAudioBlocked);
    });
    for (const track of microphone.getTracks()) connection.addTrack(track, microphone);
    await connection.setLocalDescription(await connection.createOffer());
    await waitForIceGathering(connection, input.signal);
  } catch (error) {
    cleanup();
    throw error;
  }
  const offerSdp = connection.localDescription?.sdp;
  if (!offerSdp) {
    cleanup();
    throw new Error("The browser did not create an audio connection offer.");
  }

  return {
    offerSdp,
    applyAnswer: async (sdp) => {
      await connection.setRemoteDescription({ type: "answer", sdp });
    },
    setMuted: async (muted) => {
      localMuted = muted;
      for (const track of microphone.getAudioTracks()) track.enabled = !localMuted;
      if (events.readyState !== "open") {
        if (!muted) {
          localMuted = true;
          for (const track of microphone.getAudioTracks()) track.enabled = false;
        }
        throw new Error("The audio controls are not connected yet");
      }
      const eventId = crypto.randomUUID();
      const acknowledgment = new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          pendingCommands.delete(eventId);
          reject(new Error("The mute command was not acknowledged"));
        }, 5_000);
        pendingCommands.set(eventId, {
          expectedType: muted ? "session.input_audio.muted" : "session.input_audio.unmuted",
          resolve,
          reject,
          timeout,
        });
      });
      events.send(JSON.stringify({
        type: muted ? "session.input_audio.mute" : "session.input_audio.unmute",
        event_id: eventId,
      }));
      try {
        await acknowledgment;
      } catch (error) {
        if (!muted) {
          localMuted = true;
          for (const track of microphone.getAudioTracks()) track.enabled = false;
        }
        throw error;
      }
    },
    sendClose: () => {
      if (events.readyState === "open") events.send(JSON.stringify({ type: "session.close" }));
    },
    enableRemoteAudio: async () => {
      await audioContext.resume();
      await input.audioElement.play();
    },
    cleanup,
  };
}
