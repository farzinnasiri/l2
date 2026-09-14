import type { Id } from "../../../convex/_generated/dataModel";
import type { OpenAILiveTransport } from "@/platform/audio/openai-live-webrtc";

type Admission = { speakingSessionId: Id<"speakingSessions"> };

export function createSpeakingStartAttempt(input: {
  prepare: (signal: AbortSignal) => Promise<OpenAILiveTransport>;
  admit: (transport: OpenAILiveTransport) => Promise<Admission>;
  close: (speakingSessionId: Id<"speakingSessions">) => Promise<unknown>;
}) {
  const abortController = new AbortController();
  let cancelled = false;
  let transport: OpenAILiveTransport | null = null;
  let transportDisposed = false;
  let speakingSessionId: Id<"speakingSessions"> | null = null;
  let closeStarted = false;

  const closeAdmittedSession = async () => {
    if (!speakingSessionId || closeStarted) return;
    closeStarted = true;
    await input.close(speakingSessionId);
  };
  const disposeTransport = () => {
    if (!transport || transportDisposed) return;
    transportDisposed = true;
    transport.cleanup();
  };

  return {
    get cancelled() {
      return cancelled;
    },
    cancel() {
      if (cancelled) return;
      cancelled = true;
      abortController.abort();
      disposeTransport();
      void closeAdmittedSession().catch(() => undefined);
    },
    async run() {
      try {
        const prepared = await input.prepare(abortController.signal);
        transport = prepared;
        if (cancelled) {
          disposeTransport();
          return { kind: "cancelled" as const };
        }
        const admitted = await input.admit(prepared);
        speakingSessionId = admitted.speakingSessionId;
        if (cancelled) {
          disposeTransport();
          await closeAdmittedSession().catch(() => undefined);
          return { kind: "cancelled" as const };
        }
        return {
          kind: "ready" as const,
          speakingSessionId: admitted.speakingSessionId,
          transport: prepared,
        };
      } catch (error) {
        disposeTransport();
        if (cancelled) return { kind: "cancelled" as const };
        throw error;
      }
    },
  };
}

export type SpeakingStartAttempt = ReturnType<typeof createSpeakingStartAttempt>;
