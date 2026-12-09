export type AudioSpan = { start: number; end: number };

/** Recording a take and playing back L2's example and the take, whole or one part at a time. */
export type SayItAudio = {
  /** Microphone level in dB while recording, when the platform reports it. */
  level: number | null;
  /** Seconds recorded so far. */
  elapsed: number;
  startRecording(): Promise<'started' | 'denied' | 'blocked'>;
  /** The take as 16 kHz 16-bit mono PCM, or null when nothing was recorded. */
  stopRecording(): Promise<ArrayBuffer | null>;
  cancelRecording(): Promise<void>;
  /** L2's example as a WAV file. */
  setReference(wav: Uint8Array): void;
  play(which: 'reference' | 'take', span?: AudioSpan): Promise<void>;
  stop(): void;
};
