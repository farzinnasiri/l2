export type AudioSpan = { start: number; end: number };

export type SayItAudio = {
  level: number | null;
  elapsed: number;
  startRecording(): Promise<'started' | 'denied' | 'blocked'>;
  stopRecording(): Promise<ArrayBuffer | null>;
  cancelRecording(): Promise<void>;
  setReference(wav: Uint8Array): void;
  play(which: 'reference' | 'take', span?: AudioSpan): Promise<void>;
  stop(): void;
};
