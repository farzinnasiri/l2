import { AudioModule, AudioQuality, IOSOutputFormat, useAudioPlayer, useAudioRecorder, useAudioRecorderState, type RecordingOptions } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef } from 'react';
import { MAX_PRONUNCIATION_SECONDS, PRONUNCIATION_SAMPLE_RATE } from '@shared/audio/pronunciation';
import { setLearningAudioMode } from '@/platform/audio/foreground-mode';
import { monoPcmWavHeader } from '../speech-wav';
import type { AudioSpan, SayItAudio } from './say-it-audio-types';

/** Linear PCM at 16 kHz, so the take reaches the engine exactly as recorded. iOS only: Android can't record PCM. */
const takeOptions: RecordingOptions = {
  extension: '.wav',
  sampleRate: PRONUNCIATION_SAMPLE_RATE,
  numberOfChannels: 1,
  bitRate: PRONUNCIATION_SAMPLE_RATE * 16,
  isMeteringEnabled: true,
  android: { outputFormat: 'default', audioEncoder: 'default' },
  ios: {
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.MAX,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {},
};

/** The 16-bit samples of a WAV file as 16 kHz mono PCM. */
export function wavToTakePcm(bytes: Uint8Array): ArrayBuffer {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let rate = PRONUNCIATION_SAMPLE_RATE;
  let channels = 1;
  let bits = 16;
  for (let offset = 12; offset + 8 <= bytes.byteLength;) {
    const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') {
      channels = view.getUint16(offset + 10, true);
      rate = view.getUint32(offset + 12, true);
      bits = view.getUint16(offset + 22, true);
    } else if (id === 'data') {
      if (bits !== 16) throw new Error('Unsupported recording format');
      const frames = Math.floor(Math.min(size, bytes.byteLength - offset - 8) / 2 / channels);
      const source = new Float32Array(frames);
      for (let frame = 0; frame < frames; frame++) source[frame] = view.getInt16(offset + 8 + frame * channels * 2, true);
      const length = Math.min(Math.floor(frames * PRONUNCIATION_SAMPLE_RATE / rate), PRONUNCIATION_SAMPLE_RATE * MAX_PRONUNCIATION_SECONDS);
      const pcm = new Int16Array(length);
      for (let index = 0; index < length; index++) {
        const position = index * rate / PRONUNCIATION_SAMPLE_RATE;
        const left = Math.floor(position);
        const right = Math.min(frames - 1, left + 1);
        pcm[index] = Math.round(source[left] + (source[right] - source[left]) * (position - left));
      }
      return pcm.buffer;
    }
    offset += 8 + size + (size & 1);
  }
  throw new Error('Recording had no audio');
}

export function pcmWav(pcm: ArrayBuffer) {
  const wav = new Uint8Array(44 + pcm.byteLength);
  wav.set(monoPcmWavHeader(pcm.byteLength, PRONUNCIATION_SAMPLE_RATE));
  wav.set(new Uint8Array(pcm), 44);
  return wav;
}

let nextFile = 0;
function writeWav(wav: Uint8Array) {
  const file = new File(Paths.cache, `l2-say-it-${Date.now()}-${nextFile++}.wav`);
  file.create();
  file.write(wav);
  return file;
}

export function useSayItAudio(): SayItAudio {
  const recorder = useAudioRecorder(takeOptions);
  const recorderState = useAudioRecorderState(recorder, 80);
  const reference = useAudioPlayer(null);
  const take = useAudioPlayer(null);
  const files = useRef<File[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const finish = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => {
    clearTimeout(timer.current);
    for (const file of files.current) try { if (file.exists) file.delete(); } catch {}
  }, []);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    for (const player of [reference, take]) try { player.pause(); } catch {}
    finish.current?.();
    finish.current = undefined;
  }, [reference, take]);

  const load = useCallback((which: 'reference' | 'take', wav: Uint8Array) => {
    const file = writeWav(wav);
    files.current.push(file);
    (which === 'reference' ? reference : take).replace({ uri: file.uri });
  }, [reference, take]);

  const play = useCallback(async (which: 'reference' | 'take', span?: AudioSpan) => {
    stop();
    const player = which === 'reference' ? reference : take;
    await setLearningAudioMode();
    for (let waited = 0; !player.isLoaded && waited < 3000; waited += 50) await new Promise(resolve => setTimeout(resolve, 50));
    await player.seekTo(span?.start ?? 0);
    player.play();
    const seconds = span ? span.end - span.start : Math.max(0.3, player.duration);
    await new Promise<void>(resolve => {
      finish.current = resolve;
      timer.current = setTimeout(() => {
        try { player.pause(); } catch {}
        finish.current = undefined;
        resolve();
      }, seconds * 1000 + 60);
    });
  }, [reference, stop, take]);

  return {
    level: recorderState.isRecording ? recorderState.metering ?? null : null,
    elapsed: recorderState.durationMillis / 1000,
    async startRecording() {
      stop();
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) return permission.canAskAgain ? 'denied' : 'blocked';
      await setLearningAudioMode(true);
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: MAX_PRONUNCIATION_SECONDS - 1 });
      return 'started';
    },
    async stopRecording() {
      try {
        await recorder.stop();
        const uri = recorder.uri;
        if (!uri) return null;
        const file = new File(uri);
        files.current.push(file);
        const bytes = await file.bytes();
        const pcm = wavToTakePcm(bytes);
        load('take', pcmWav(pcm));
        return pcm;
      } finally {
        await setLearningAudioMode().catch(() => {});
      }
    },
    async cancelRecording() {
      try { await recorder.stop(); } catch {}
      await setLearningAudioMode().catch(() => {});
    },
    setReference: wav => load('reference', wav),
    play,
    stop,
  };
}
