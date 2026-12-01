import { AudioModule } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';
import type { MediaStream, RTCPeerConnection } from 'react-native-webrtc';
import type { OpenAILiveBrowserEvent } from '@l2/platform/audio/openai-live-webrtc';
import { speakingUnavailable, type PrepareLiveSpeaking } from './live-speaking-contract';

function waitForIce(connection: RTCPeerConnection, signal: AbortSignal) {
  if (signal.aborted) return Promise.reject(new Error('Speaking startup was cancelled.'));
  if (connection.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error('The audio connection took too long.')), 10_000);
    function connected() { if (connection.iceGatheringState === 'complete') finish(); }
    function aborted() { finish(new Error('Speaking startup was cancelled.')); }
    function finish(error?: Error) {
      clearTimeout(timer);
      signal.removeEventListener('abort', aborted);
      connection.removeEventListener('icegatheringstatechange', connected);
      if (error) reject(error); else resolve();
    }
    connection.addEventListener('icegatheringstatechange', connected);
    signal.addEventListener('abort', aborted, { once: true });
    if (signal.aborted) aborted(); else connected();
  });
}

export const prepareLiveSpeaking: PrepareLiveSpeaking = async options => {
  const sdk = await import('react-native-webrtc').catch(() => {
    throw speakingUnavailable('Live speaking needs the installed L2 development build. You can also use your own AI.');
  });
  if (options.signal.aborted) throw new Error('Speaking startup was cancelled.');
  const permission = await AudioModule.requestRecordingPermissionsAsync();
  if (!permission.granted) {
    const error = new Error('Microphone access is required.');
    error.name = 'NotAllowedError';
    throw error;
  }
  if (options.signal.aborted) throw new Error('Speaking startup was cancelled.');
  const connection = new sdk.RTCPeerConnection();
  const events = connection.createDataChannel('oai-events');
  let microphone: MediaStream | null = null;
  let cleaned = false;
  let closing = false;
  let levelTimer: ReturnType<typeof setTimeout> | undefined;

  type AudioSample = { energy?: number; duration?: number; packets?: number; bytes?: number };
  let previousSamples = new Map<string, AudioSample>();
  const numeric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
  const delta = (current?: number, previous?: number) =>
    current !== undefined && previous !== undefined && current >= previous ? current - previous : undefined;

  async function sampleRemoteLevel() {
    if (cleaned) return;
    let level = 0;
    try {
      const stats = await connection.getStats();
      const samples = new Map<string, AudioSample>();
      for (const [id, report] of stats) {
        if (report.type !== 'inbound-rtp' || (report.kind ?? report.mediaType) !== 'audio') continue;
        const current = {
          energy: numeric(report.totalAudioEnergy), duration: numeric(report.totalSamplesDuration),
          packets: numeric(report.packetsReceived), bytes: numeric(report.bytesReceived),
        };
        samples.set(id, current);
        const previous = previousSamples.get(id);
        const energy = delta(current.energy, previous?.energy);
        const duration = delta(current.duration, previous?.duration);
        const active = (delta(current.packets, previous?.packets) ?? 0) > 0 || (delta(current.bytes, previous?.bytes) ?? 0) > 0;
        const fallback = energy !== undefined && duration
          ? Math.sqrt(energy / duration)
          : energy !== undefined ? (energy > 0 ? 0.06 : 0) : active ? 0.06 : 0;
        level = Math.max(level, Math.min(1, numeric(report.audioLevel) ?? fallback));
      }
      previousSamples = samples;
    } catch { /* Audio playback can continue without statistics. */ }
    if (cleaned) return;
    options.onRemoteLevel(level);
    levelTimer = setTimeout(() => void sampleRemoteLevel(), 150);
  }
  const pending = new Map<string, { type: string; complete: (error?: Error) => void }>();

  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(levelTimer);
    pending.forEach(command => command.complete(new Error('The audio connection closed.')));
    for (const track of microphone?.getTracks() ?? []) track.stop();
    microphone?.release();
    microphone = null;
    events.close();
    connection.close();
  }

  function enableMicrophone(enabled: boolean) {
    for (const track of microphone?.getAudioTracks() ?? []) track.enabled = enabled;
  }

  events.addEventListener('message', ({ data }) => {
    let message: unknown;
    try { message = JSON.parse(String(data)); } catch { return; }
    if (!message || typeof message !== 'object' || Array.isArray(message)) return;
    const event = message as OpenAILiveBrowserEvent;
    const error = event.error && typeof event.error === 'object' ? event.error as Record<string, unknown> : null;
    const commandId = event.client_event_id ?? error?.client_event_id;
    const command = typeof commandId === 'string' ? pending.get(commandId) : undefined;
    if (command && event.type === command.type) command.complete();
    else if (command && event.type === 'error') command.complete(new Error('The audio control was rejected.'));
    options.onEvent(event);
  });
  connection.addEventListener('connectionstatechange', () => options.onConnectionState(connection.connectionState));

  connection.addEventListener('track', ({ track }) => {
    if (track?.kind === 'audio' && !levelTimer) levelTimer = setTimeout(() => void sampleRemoteLevel(), 150);
  });

  try {
    microphone = await sdk.mediaDevices.getUserMedia({ audio: true, video: false });
    if (options.signal.aborted) throw new Error('Speaking startup was cancelled.');
    for (const track of microphone.getAudioTracks()) connection.addTrack(track, microphone);
    await connection.setLocalDescription(await connection.createOffer());
    await waitForIce(connection, options.signal);
    const offerSdp = connection.localDescription?.sdp;
    if (!offerSdp) throw new Error('No audio connection offer is available.');
    return {
      offerSdp,
      applyAnswer: async sdp => { await connection.setRemoteDescription({ type: 'answer', sdp }); },
      async setMuted(muted) {
        if (closing) throw new Error('The audio connection is closing.');
        if (muted) enableMicrophone(false);
        if (events.readyState !== 'open') throw new Error('The audio controls are connecting.');
        const id = randomUUID();
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => complete(new Error('The audio control timed out.')), 5_000);
          function complete(error?: Error) {
            clearTimeout(timer);
            pending.delete(id);
            if (error) reject(error); else resolve();
          }
          pending.set(id, { type: muted ? 'session.input_audio.muted' : 'session.input_audio.unmuted', complete });
          try { events.send(JSON.stringify({ type: muted ? 'session.input_audio.mute' : 'session.input_audio.unmute', event_id: id })); }
          catch { complete(new Error('The audio controls are disconnected.')); }
        });
        if (!muted && !cleaned && !closing) enableMicrophone(true);
      },
      sendClose() {
        if (closing) return;
        closing = true;
        enableMicrophone(false);
        if (events.readyState === 'open') events.send(JSON.stringify({ type: 'session.close' }));
      },
      // The native audio track is routed by WebRTC and does not need an HTML player.
      enableRemoteAudio: async () => {},
      cleanup,
    };
  } catch (error) { cleanup(); throw error; }
};

export function watchSpeakingBackground(onBackground: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function refresh(state: typeof AppState.currentState) {
    clearTimeout(timer);
    if (state === 'background') timer = setTimeout(onBackground, 30_000);
  }
  const subscription = AppState.addEventListener('change', refresh);
  refresh(AppState.currentState);
  return () => { clearTimeout(timer); subscription.remove(); };
}
