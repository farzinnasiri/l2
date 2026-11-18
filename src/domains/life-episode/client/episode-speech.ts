export type SpeechOptions = { speaker: string; phone?: boolean; slow?: boolean };
export type Playback = { stop: () => void; finished: Promise<void> };
export type SpeechReport = { outcome: "completed" | "stopped" | "unavailable" | "timed_out"; fallback?: string; cached: boolean; latencyMs: number; speaker: string };

class SpeechDeadlineError extends Error {}

type Dependencies = {
  voices: Readonly<Record<string, string>>;
  language: string;
  generate: (args: { text: string; voice: string; language: string }) => Promise<string>;
  playAudio: (audio: string, options: SpeechOptions, signal: AbortSignal) => Promise<void>;
  playBrowser: (text: string, options: SpeechOptions, signal: AbortSignal) => Promise<void>;
  online: () => boolean;
  unlock?: () => void;
  report?: (report: SpeechReport) => void;
};

/** Session-only speech: one generation per line, including concurrent replays and late responses. */
export function createEpisodeSpeech(deps: Dependencies) {
  const cache = new Map<string, Promise<string>>();
  const listeners = new Set<() => void>();
  let current: AbortController | undefined;
  let state: "idle" | "pending" | "speaking" = "idle";
  let sessionFallback: string | undefined;
  const setState = (value: typeof state) => { state = value; listeners.forEach(listener => listener()); };
  const key = (text: string, voice: string, slow: boolean) => JSON.stringify([deps.language, voice, text, slow]);

  function load(text: string, voice: string, slow: boolean) {
    const id = key(text, voice, slow);
    const cached = cache.get(id);
    if (cached) return cached;
    // Slow is pitch-preserving playback, so both cache variants share one generation.
    const request = cache.get(key(text, voice, !slow)) ?? deps.generate({ text, voice, language: deps.language }).then(audio => {
      if (!audio) throw new Error("Empty speech audio");
      return audio;
    });
    cache.set(id, request);
    void request.catch(() => { if (cache.get(id) === request) cache.delete(id); });
    return request;
  }

  function stop() {
    current?.abort();
    current = undefined;
    setState("idle");
  }

  function speak(text: string, options: SpeechOptions): Playback {
    stop();
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    const voice = deps.voices[options.speaker];
    const cached = Boolean(voice && (cache.has(key(text, voice, Boolean(options.slow))) || cache.has(key(text, voice, !options.slow))));
    const started = performance.now();
    let latencyMs = 0;
    let fallback = sessionFallback;
    deps.unlock?.();
    setState("pending");
    const finished = (async () => {
      try {
        try {
          if (sessionFallback) throw new Error(sessionFallback);
          if (!deps.online()) throw new Error("offline");
          if (!voice) throw new Error("missing_voice");
          const audio = await new Promise<string>((resolve, reject) => {
            const cleanup = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); };
            const timer = setTimeout(() => { cleanup(); reject(new SpeechDeadlineError("timeout")); }, 10_000);
            const abort = () => { cleanup(); reject(new Error("stopped")); };
            signal.addEventListener("abort", abort, { once: true });
            void load(text, voice, Boolean(options.slow)).then(
              audio => { cleanup(); resolve(audio); },
              error => { cleanup(); reject(error); },
            );
          });
          if (signal.aborted) return;
          latencyMs = performance.now() - started;
          setState("speaking");
          await deps.playAudio(audio, options, signal);
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof SpeechDeadlineError) {
            deps.report?.({ outcome: "timed_out", cached, latencyMs: performance.now() - started, speaker: options.speaker });
            return;
          }
          fallback = error instanceof Error ? error.message : "generation_failed";
          sessionFallback = fallback;
          latencyMs = performance.now() - started;
          setState("speaking");
          await deps.playBrowser(text, options, signal);
        }
        deps.report?.({ outcome: signal.aborted ? "stopped" : "completed", fallback, cached, latencyMs, speaker: options.speaker });
      } catch {
        deps.report?.({ outcome: signal.aborted ? "stopped" : "unavailable", fallback, cached, latencyMs, speaker: options.speaker });
      } finally {
        if (current === controller) { current = undefined; setState("idle"); }
      }
    })();
    return { stop: () => { controller.abort(); if (current === controller) { current = undefined; setState("idle"); } }, finished };
  }

  return {
    speak, stop,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    getState: () => state,
    isSpeaking: () => state === "speaking",
  };
}
