import { MAX_PRONUNCIATION_SECONDS, PRONUNCIATION_SAMPLE_RATE } from '@shared/audio/pronunciation';

export type AudioSpan = { start: number; end: number };

export function createPronunciationPlayer() {
  const context = new AudioContext();
  let source: AudioBufferSourceNode | undefined;
  function stop() {
    source?.stop();
    source = undefined;
  }
  return {
    unlock: () => context.resume(),
    stop,
    close: () => { stop(); void context.close(); },
    async play(buffer: AudioBuffer, span?: AudioSpan) {
      await context.resume();
      stop();
      const next = context.createBufferSource();
      source = next;
      next.buffer = buffer;
      next.connect(context.destination);
      next.onended = () => { if (source === next) source = undefined; next.disconnect(); };
      next.start(0, span?.start ?? 0, span ? span.end - span.start : buffer.duration);
    },
  };
}

export function decodePronunciationAudio(bytes: ArrayBuffer) {
  return new OfflineAudioContext(1, 1, PRONUNCIATION_SAMPLE_RATE).decodeAudioData(bytes);
}

export function monoPcm(buffer: AudioBuffer) {
  const length = Math.min(buffer.length, PRONUNCIATION_SAMPLE_RATE * MAX_PRONUNCIATION_SECONDS);
  const pcm = new ArrayBuffer(length * 2);
  const view = new DataView(pcm);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < length; index++) {
      const next = Math.max(-32768, Math.min(32767, Math.round(samples[index] * 32768 / buffer.numberOfChannels)));
      view.setInt16(index * 2, Math.min(32767, Math.max(-32768, view.getInt16(index * 2, true) + next)), true);
    }
  }
  return pcm;
}

export async function recordPronunciation(signal: AbortSignal) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, autoGainControl: false, echoCancellation: false, noiseSuppression: false },
  });
  const release = () => stream.getTracks().forEach(track => track.stop());
  try {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    let cancelled = false;
    const timer = setTimeout(stop, MAX_PRONUNCIATION_SECONDS * 1000);
    function stop() {
      clearTimeout(timer);
      if (recorder.state !== 'inactive') recorder.stop();
      release();
    }
    function cancel() {
      cancelled = true;
      stop();
    }
    const audio = new Promise<Blob | null>((resolve, reject) => {
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onstop = () => {
        stop();
        signal.removeEventListener('abort', cancel);
        resolve(cancelled ? null : new Blob(chunks, { type: recorder.mimeType }));
      };
      recorder.onerror = () => {
        stop();
        signal.removeEventListener('abort', cancel);
        if (cancelled) resolve(null);
        else reject(new Error('Microphone recording failed'));
      };
    });
    try { recorder.start(); }
    catch (error) { clearTimeout(timer); throw error; }
    signal.addEventListener('abort', cancel, { once: true });
    return { audio, stop };
  } catch (error) {
    release();
    throw error;
  }
}
