import type { OpenAILiveBrowserEvent, OpenAILiveTransport } from '@l2/platform/audio/openai-live-webrtc';

export type LiveSpeakingOptions = {
  signal: AbortSignal;
  onEvent: (event: OpenAILiveBrowserEvent) => void;
  onConnectionState: (state: RTCPeerConnectionState) => void;
  onRemoteLevel: (level: number) => void;
  onAudioBlocked: () => void;
};

export type PrepareLiveSpeaking = (options: LiveSpeakingOptions) => Promise<OpenAILiveTransport>;

export function speakingUnavailable(message: string) {
  const error = new Error(message);
  error.name = 'SpeakingUnavailable';
  return error;
}
