import type { SpeechOptions } from "./episode-speech";

export function createBrowserEpisodeSpeech(locale: string) {
  let context: AudioContext | undefined;
  function unlock() {
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") void context.resume().catch(() => {});
    } catch { /* HTML audio and browser speech can still work without Web Audio. */ }
  }

  async function playAudio(base64: string, options: SpeechOptions, signal: AbortSignal) {
    if (signal.aborted) return;
    const audio = new Audio(`data:audio/mpeg;base64,${base64}`);
    audio.preservesPitch = true;
    // Model directions were inconsistently spoken aloud in repeated real calls.
    audio.playbackRate = options.slow ? 0.85 : 1;
    const nodes: AudioNode[] = [];
    try {
      if (options.phone) {
        unlock();
        if (!context) throw new Error("phone_audio_unavailable");
        await context.resume();
        if (signal.aborted) return;
        const source = context.createMediaElementSource(audio);
        const high = context.createBiquadFilter(); high.type = "highpass"; high.frequency.value = 300;
        const low = context.createBiquadFilter(); low.type = "lowpass"; low.frequency.value = 3400;
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -24; compressor.knee.value = 20; compressor.ratio.value = 3;
        source.connect(high).connect(low).connect(compressor).connect(context.destination);
        nodes.push(source, high, low, compressor);
      }
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => { signal.removeEventListener("abort", abort); audio.onended = audio.onerror = null; };
        const abort = () => { audio.pause(); cleanup(); resolve(); };
        signal.addEventListener("abort", abort, { once: true });
        audio.onended = () => { cleanup(); resolve(); };
        audio.onerror = () => { cleanup(); reject(new Error("audio_playback_failed")); };
        void audio.play().catch(error => { cleanup(); reject(error); });
      });
    } finally {
      audio.pause(); audio.removeAttribute("src"); audio.load();
      nodes.forEach(node => node.disconnect());
    }
  }

  async function playBrowser(text: string, options: SpeechOptions, signal: AbortSignal) {
    if (signal.aborted) return;
    if (!("speechSynthesis" in window)) throw new Error("browser_speech_unavailable");
    await new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text.replace(/…/g, ", "));
      utterance.lang = locale;
      utterance.voice = window.speechSynthesis.getVoices().find(voice => voice.lang.replace("_", "-").startsWith(locale.split("-")[0])) ?? null;
      utterance.rate = options.slow ? 0.85 : 0.96;
      const abort = () => { window.speechSynthesis.cancel(); cleanup(); resolve(); };
      const cleanup = () => { signal.removeEventListener("abort", abort); utterance.onend = utterance.onerror = null; };
      utterance.onend = () => { cleanup(); resolve(); };
      utterance.onerror = () => { cleanup(); reject(new Error("browser_speech_failed")); };
      signal.addEventListener("abort", abort, { once: true });
      window.speechSynthesis.speak(utterance);
    });
  }

  return { unlock, playAudio, playBrowser, dispose: () => { void context?.close().catch(() => {}); context = undefined; } };
}
