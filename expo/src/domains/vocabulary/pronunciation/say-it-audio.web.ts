import { useCallback, useEffect, useRef, useState } from 'react';
import { createPronunciationPlayer, decodePronunciationAudio, monoPcm, recordPronunciation } from './browser-audio.web';
import type { AudioSpan, SayItAudio } from './say-it-audio-types';

export function useSayItAudio(): SayItAudio {
  const player = useRef<ReturnType<typeof createPronunciationPlayer> | null>(null);
  const buffers = useRef<{ reference?: AudioBuffer; take?: AudioBuffer }>({});
  const capture = useRef<{ controller: AbortController; recording: Awaited<ReturnType<typeof recordPronunciation>> } | null>(null);
  const finish = useRef<(() => void) | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    player.current = createPronunciationPlayer();
    return () => {
      clearTimeout(timer.current);
      capture.current?.controller.abort();
      player.current?.close();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    if (started === null) return;
    const interval = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(interval);
  }, [started]);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    player.current?.stop();
    finish.current?.();
    finish.current = undefined;
  }, []);

  return {
    level: null,
    elapsed: started === null ? 0 : Math.max(0, (now - started) / 1000),
    async startRecording() {
      stop();
      void player.current?.unlock();
      const controller = new AbortController();
      try {
        capture.current = { controller, recording: await recordPronunciation(controller.signal) };
      } catch (error) {
        if (error instanceof DOMException && error.name === 'NotAllowedError') return 'blocked';
        throw error;
      }
      setStarted(Date.now());
      return 'started';
    },
    async stopRecording() {
      const current = capture.current;
      capture.current = null;
      setStarted(null);
      if (!current) return null;
      current.recording.stop();
      const blob = await current.recording.audio;
      if (!blob) return null;
      const audio = await decodePronunciationAudio(await blob.arrayBuffer());
      buffers.current.take = audio;
      return monoPcm(audio);
    },
    async cancelRecording() {
      capture.current?.controller.abort();
      capture.current = null;
      setStarted(null);
    },
    setReference(wav) {
      const copy = wav.slice().buffer;
      void new OfflineAudioContext(1, 1, 24000).decodeAudioData(copy).then(audio => { buffers.current.reference = audio; });
    },
    async play(which, span?: AudioSpan) {
      stop();
      const buffer = buffers.current[which];
      if (!buffer || !player.current) return;
      await player.current.play(buffer, span);
      const seconds = span ? span.end - span.start : buffer.duration;
      await new Promise<void>(resolve => {
        finish.current = resolve;
        timer.current = setTimeout(() => { finish.current = undefined; resolve(); }, seconds * 1000 + 60);
      });
    },
    stop,
  };
}
