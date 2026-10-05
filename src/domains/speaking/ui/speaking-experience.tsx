"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Captions, Info, Loader2, Mic, MicOff, PhoneOff, Sparkles, Volume2 } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { L2Face, type L2Expression } from "@/platform/sensory/l2-face/l2-face";
import {
  prepareOpenAILiveWebRtc,
  type OpenAILiveBrowserEvent,
  type OpenAILiveTransport,
} from "@/platform/audio/openai-live-webrtc";
import {
  formatSpeakingDuration,
  groupCaptionFragments,
  type CaptionFragment,
  type SpeakingHelpIntent,
  type SpeakingVoice,
} from "@/domains/speaking/model";
import {
  createSpeakingStartAttempt,
  type SpeakingStartAttempt,
} from "@/domains/speaking/start-attempt";
import { SpeakingHistory } from "@/domains/speaking/ui/speaking-history";
import { SpeakingSessionTimer } from "@/domains/speaking/ui/speaking-session-timer";
import { ExternalSpeaking } from "./external-speaking";
import { FEATURES } from "@/constants/features";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

type Phase = "ready" | "permission" | "creating" | "connecting" | "connected" | "ending" | "complete" | "incomplete" | "error";

const PHASE_LABELS: Record<Phase, string> = {
  ready: "Ready when you are",
  permission: "Waiting for microphone",
  creating: "Bringing L2 in…",
  connecting: "Connecting…",
  connected: "Listening",
  ending: "Wrapping up…",
  complete: "Conversation finished",
  incomplete: "Finalizing in the background",
  error: "Couldn’t start speaking",
};

function eventNumber(event: OpenAILiveBrowserEvent, key: string) {
  return typeof event[key] === "number" ? event[key] as number : null;
}

function eventString(event: OpenAILiveBrowserEvent, key: string) {
  return typeof event[key] === "string" ? event[key] as string : null;
}

function speakingFaceExpression(
  phase: Phase,
  remoteSpeaking: boolean,
  blocks: ReturnType<typeof groupCaptionFragments>,
): L2Expression {
  if (phase !== "connected") return "happy";
  const latest = blocks.at(-1);
  if (remoteSpeaking) {
    return latest?.speaker === "l2" && latest.text.trim().length > 80
      ? "excited"
      : "happy";
  }
  if (latest?.speaker === "learner" && latest.text.trim().length > 12) {
    return "wideEyed";
  }
  return "happy";
}

function unavailableMessage(availability: ReturnType<typeof useQuery> | undefined) {
  if (!availability || typeof availability !== "object") return "Speaking isn’t available right now.";
  const data = availability as {
    reason?: string;
    cycleRenewsAt?: number;
    nextAppointment?: { startAt: number } | null;
  };
  if (data.reason === "no_schedule") return "Choose a Coach Appointment before speaking with L2.";
  if (data.reason === "unsupported_language") return "Live speaking is currently available for Italian.";
  if (data.reason === "appointment_later" && data.nextAppointment) {
    return `Speaking opens ${new Date(data.nextAppointment.startAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}.`;
  }
  if (data.reason === "daily_budget") return "You’ve used today’s five-minute speaking time.";
  if (data.reason === "cycle_budget" && data.cycleRenewsAt) {
    return `Your speaking time renews ${new Date(data.cycleRenewsAt).toLocaleDateString([], { month: "long", day: "numeric" })}.`;
  }
  if (data.reason === "active_session") return "A speaking session is already open.";
  if (data.reason === "not_enough_time") return "There isn’t a useful minute left in this appointment.";
  return "Speaking isn’t available right now.";
}

function OwnAiHelp() {
  const [open, setOpen] = useState(false);
  return <TooltipProvider>
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          className="size-11 shrink-0 rounded-full text-muted-foreground"
          aria-label="About using your own AI"
          aria-expanded={open}
          onPointerDown={(event) => event.preventDefault()}
          onClick={(event) => { event.preventDefault(); setOpen((value) => !value); }}
        >
          <Info className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="z-[120]">
        Use ChatGPT, Gemini, Claude, or another AI with voice mode. Copy L2’s prompt, talk there, then bring the conversation back here.
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>;
}

export function SpeakingExperience({
  learningProfileId,
  learningActivityId,
  activityAim,
  voice,
  existingSessionId,
  onExit,
}: {
  learningProfileId: Id<"learningProfiles">;
  learningActivityId?: Id<"masteryMissions">;
  activityAim?: string;
  voice: SpeakingVoice;
  existingSessionId?: Id<"speakingSessions">;
  onExit: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const { playSound } = useSoundEffects();
  const [now, setNow] = useState(() => Date.now());
  const availability = useQuery(api.domains.speaking.interface.availability, {
    learningProfileId,
    refreshMinute: Math.floor(now / 60_000),
  });
  const canUseCycleAllowance = availability?.reason === "daily_budget"
    && availability.canUseCycleAllowance;
  const admit = useMutation(api.domains.speaking.interface.admit);
  const acknowledgeAnswer = useMutation(api.domains.speaking.interface.acknowledgeAnswer);
  const endSession = useMutation(api.domains.speaking.interface.end);
  const sendHelp = useAction(api.domains.speaking.actions_interface.sendHelp);
  const [phase, setPhase] = useState<Phase>(existingSessionId ? "complete" : "ready");
  const [sessionId, setSessionId] = useState<Id<"speakingSessions"> | null>(existingSessionId ?? null);
  const session = useQuery(
    api.domains.speaking.interface.get,
    sessionId ? { speakingSessionId: sessionId } : "skip",
  );
  const transcriptBatches = useQuery(
    api.domains.speaking.interface.transcript,
    sessionId ? { speakingSessionId: sessionId } : "skip",
  );
  const [fragments, setFragments] = useState<CaptionFragment[]>([]);
  const [muted, setMuted] = useState(false);
  const [captionsVisible, setCaptionsVisible] = useState(true);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [providerStarted, setProviderStarted] = useState(false);
  const [remoteSpeaking, setRemoteSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captionAnnouncement, setCaptionAnnouncement] = useState("");
  const [addedTimeSeconds, setAddedTimeSeconds] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const transportRef = useRef<OpenAILiveTransport | null>(null);
  const startAttemptRef = useRef<SpeakingStartAttempt | null>(null);
  const sessionIdRef = useRef<Id<"speakingSessions"> | null>(null);
  const [external, setExternal] = useState(false);
  const appliedAnswerRef = useRef(false);
  const receiverSequenceRef = useRef(0);
  const seenEventIdsRef = useRef(new Set<string>());
  const hiddenTimerRef = useRef<number | null>(null);
  const speakingReleaseTimerRef = useRef<number | null>(null);
  const remoteSpeakingRef = useRef(false);
  const userEndingRef = useRef(false);
  const connectedSoundPlayedRef = useRef(false);
  const terminalSoundPlayedRef = useRef(false);

  const playConnectionWarning = useCallback(() => {
    if (terminalSoundPlayedRef.current) return;
    terminalSoundPlayedRef.current = true;
    playSound("notification.warning");
  }, [playSound]);

  useEffect(() => {
    setCaptionsVisible(window.localStorage.getItem("l2-speaking-captions") !== "hidden");
  }, []);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    if (external || phase === "complete" || phase === "incomplete" || phase === "error") return;
    const timer = window.setInterval(() => setNow(Date.now()), phase === "ready" ? 60_000 : 1_000);
    return () => window.clearInterval(timer);
  }, [external, phase]);

  const onRemoteLevel = useCallback((level: number) => {
    if (level > 0.055) {
      if (speakingReleaseTimerRef.current !== null) {
        window.clearTimeout(speakingReleaseTimerRef.current);
        speakingReleaseTimerRef.current = null;
      }
      if (!remoteSpeakingRef.current) {
        remoteSpeakingRef.current = true;
        setRemoteSpeaking(true);
      }
      return;
    }
    if (!remoteSpeakingRef.current) return;
    if (speakingReleaseTimerRef.current !== null) return;
    speakingReleaseTimerRef.current = window.setTimeout(() => {
      speakingReleaseTimerRef.current = null;
      remoteSpeakingRef.current = false;
      setRemoteSpeaking(false);
    }, 500);
  }, []);

  const onProviderEvent = useCallback((event: OpenAILiveBrowserEvent) => {
    if (event.type === "session.started") setProviderStarted(true);
    if (event.type === "session.closed") setPhase("ending");
    if (event.type === "session.input_audio.muted") setMuted(true);
    if (event.type === "session.input_audio.unmuted") setMuted(false);
    if (
      event.type === "session.input_transcript.delta"
      || event.type === "session.output_transcript.delta"
    ) {
      const eventId = eventString(event, "event_id");
      const delta = eventString(event, "delta");
      const startMs = eventNumber(event, "start_ms");
      const endMs = eventNumber(event, "end_ms");
      if (!eventId || delta === null || startMs === null || endMs === null || seenEventIdsRef.current.has(eventId)) return;
      seenEventIdsRef.current.add(eventId);
      receiverSequenceRef.current += 1;
      setFragments((current) => [...current, {
        speaker: event.type === "session.input_transcript.delta" ? "learner" : "l2",
        eventId,
        delta,
        startMs,
        endMs,
        receiverSequence: receiverSequenceRef.current,
      }]);
    }
    if (event.type === "error") {
      const message = eventString(event, "message");
      if (message) setError(message);
    }
  }, []);

  const start = useCallback(async (useCycleAllowance = false) => {
    const canStart = availability?.canStart
      || (useCycleAllowance && canUseCycleAllowance);
    if (!audioRef.current || !canStart || transportRef.current || startAttemptRef.current) return;
    setError(null);
    userEndingRef.current = false;
    connectedSoundPlayedRef.current = false;
    terminalSoundPlayedRef.current = false;
    setPhase("permission");
    const audioElement = audioRef.current;
    const attempt = createSpeakingStartAttempt({
      prepare: async (signal) => await prepareOpenAILiveWebRtc({
        audioElement,
        signal,
        onEvent: (event) => {
          if (!attempt.cancelled) onProviderEvent(event);
        },
        onConnectionState: (state) => {
          if (attempt.cancelled || (state !== "failed" && state !== "disconnected")) return;
          if (!userEndingRef.current) playConnectionWarning();
          setError("The audio connection was lost.");
          setPhase("ending");
          const current = sessionIdRef.current;
          if (current) void endSession({ speakingSessionId: current });
        },
        onAudioBlocked: () => {
          if (!attempt.cancelled) setAudioBlocked(true);
        },
        onLocalLevel: () => undefined,
        onRemoteLevel: (level) => {
          if (!attempt.cancelled) onRemoteLevel(level);
        },
      }),
      admit: async (transport) => {
        setPhase("creating");
        const result = await admit({
          learningProfileId,
          learningActivityId,
          requestId: crypto.randomUUID(),
          voice,
          requestedSeconds: learningActivityId ? 180 : 6000,
          useCycleAllowance: useCycleAllowance || undefined,
          sdp: transport.offerSdp,
        });
        if ("denied" in result) {
          throw new Error("Speaking isn’t available right now.");
        }
        return result;
      },
      close: async (speakingSessionId) => await endSession({ speakingSessionId }),
    });
    startAttemptRef.current = attempt;
    try {
      const result = await attempt.run();
      if (result.kind === "cancelled" || startAttemptRef.current !== attempt) return;
      transportRef.current = result.transport;
      sessionIdRef.current = result.speakingSessionId;
      setSessionId(result.speakingSessionId);
      startAttemptRef.current = null;
    } catch (reason) {
      if (startAttemptRef.current === attempt) startAttemptRef.current = null;
      if (attempt.cancelled) return;
      const denied = reason instanceof DOMException && reason.name === "NotAllowedError";
      setError(denied
        ? "Microphone access is off. Allow it in your browser settings, then try again."
        : reason instanceof Error ? reason.message : "Could not start speaking.");
      playConnectionWarning();
      setPhase("error");
    }
  }, [admit, availability?.canStart, canUseCycleAllowance, endSession, learningActivityId, learningProfileId, onProviderEvent, onRemoteLevel, playConnectionWarning, voice]);

  useEffect(() => {
    if (existingSessionId) return;
    if (!session?.providerAnswerSdp || !transportRef.current || appliedAnswerRef.current) return;
    appliedAnswerRef.current = true;
    setPhase("connecting");
    void transportRef.current.applyAnswer(session.providerAnswerSdp)
      .then(() => acknowledgeAnswer({ speakingSessionId: session.id }))
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not connect the audio session.");
        playConnectionWarning();
        setPhase("error");
        void endSession({ speakingSessionId: session.id });
      });
  }, [acknowledgeAnswer, endSession, existingSessionId, playConnectionWarning, session]);

  useEffect(() => {
    if (!session) return;
    if (session.lifecycle === "active" && providerStarted) {
      if (!connectedSoundPlayedRef.current) {
        connectedSoundPlayedRef.current = true;
        playSound("interaction.confirm");
      }
      setPhase("connected");
    } else if (session.lifecycle === "closed") {
      if (!terminalSoundPlayedRef.current) {
        terminalSoundPlayedRef.current = true;
        playSound("overlay.close");
      }
      transportRef.current?.cleanup();
      transportRef.current = null;
      setPhase("complete");
    } else if (session.lifecycle === "failed") {
      transportRef.current?.cleanup();
      transportRef.current = null;
      playConnectionWarning();
      setError("L2 couldn’t start this conversation. No speaking time was used.");
      setPhase("error");
    } else if (session.lifecycle === "reconciling" || session.lifecycle === "quarantined") {
      transportRef.current?.cleanup();
      transportRef.current = null;
      setError("The call ended while L2 was confirming the final time.");
      setPhase("incomplete");
    }
  }, [playConnectionWarning, playSound, providerStarted, session]);

  useEffect(() => {
    if (existingSessionId || (phase !== "complete" && phase !== "incomplete")) return;
    const timer = window.setTimeout(onExit, 900);
    return () => window.clearTimeout(timer);
  }, [existingSessionId, onExit, phase]);

  useEffect(() => {
    if (existingSessionId) return;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden" && sessionIdRef.current) {
        hiddenTimerRef.current = window.setTimeout(() => {
          const current = sessionIdRef.current;
          if (!current || document.visibilityState !== "hidden") return;
          transportRef.current?.sendClose();
          void endSession({ speakingSessionId: current });
        }, 30_000);
      } else if (hiddenTimerRef.current !== null) {
        window.clearTimeout(hiddenTimerRef.current);
        hiddenTimerRef.current = null;
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [endSession, existingSessionId]);

  useEffect(() => {
    if (phase !== "ending") return;
    const timer = window.setTimeout(() => {
      transportRef.current?.cleanup();
      transportRef.current = null;
      setPhase("incomplete");
    }, 20_000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => () => {
    startAttemptRef.current?.cancel();
    startAttemptRef.current = null;
    if (hiddenTimerRef.current !== null) window.clearTimeout(hiddenTimerRef.current);
    if (speakingReleaseTimerRef.current !== null) window.clearTimeout(speakingReleaseTimerRef.current);
    const current = sessionIdRef.current;
    if (!existingSessionId && current) {
      transportRef.current?.sendClose();
      void endSession({ speakingSessionId: current });
    }
    transportRef.current?.cleanup();
  }, [endSession, existingSessionId]);

  const end = () => {
    userEndingRef.current = true;
    terminalSoundPlayedRef.current = true;
    startAttemptRef.current?.cancel();
    startAttemptRef.current = null;
    if (!sessionId) {
      transportRef.current?.cleanup();
      transportRef.current = null;
      onExit();
      return;
    }
    setPhase("ending");
    transportRef.current?.sendClose();
    void endSession({ speakingSessionId: sessionId });
  };

  const setMute = () => {
    const transport = transportRef.current;
    if (!transport) return;
    const nextMuted = !muted;
    setMuted(nextMuted);
    void transport.setMuted(nextMuted).catch(() => {
      if (!nextMuted) setMuted(true);
      setError("L2 couldn’t change the microphone state.");
    });
  };

  const requestHelp = (intent: SpeakingHelpIntent) => {
    if (!sessionId || session?.lifecycle !== "active") return;
    void sendHelp({ speakingSessionId: sessionId, intent }).catch(() => {
      setError("That help isn’t available yet. You can ask L2 out loud.");
    });
  };

  const captionBlocks = useMemo(() => groupCaptionFragments(fragments), [fragments]);
  const visibleCaptionBlocks = captionsVisible ? captionBlocks.slice(-3) : [];
  const persistedCaptionBlocks = useMemo(
    () => groupCaptionFragments(transcriptBatches?.flatMap((batch) => batch.fragments) ?? []),
    [transcriptBatches],
  );
  useEffect(() => {
    if (!captionBlocks.length) return;
    const timer = window.setTimeout(() => {
      setCaptionAnnouncement(captionBlocks.at(-1)?.text ?? "");
    }, 900);
    return () => window.clearTimeout(timer);
  }, [captionBlocks]);

  const elapsedSeconds = session
    ? Math.max(0, Math.floor((now - session.startsAt) / 1_000))
    : 0;
  const recommendedSeconds = session
    ? Math.max(1, Math.round((session.conversationCutoffAt - session.startsAt) / 1_000))
    : learningActivityId ? 180 : 300;
  const maximumSessionSeconds = session
    ? Math.max(recommendedSeconds, Math.round((session.hardDeadlineAt - session.startsAt) / 1_000))
    : availability && "maximumSeconds" in availability
      ? availability.maximumSeconds
      : recommendedSeconds;
  const targetSeconds = Math.min(
    maximumSessionSeconds,
    recommendedSeconds + addedTimeSeconds,
  );
  const extensionSeconds = Math.min(300, maximumSessionSeconds - targetSeconds);
  const interactive = phase === "connected" && session?.lifecycle === "active";
  const canAddTime = interactive
    && extensionSeconds >= 60
    && elapsedSeconds >= targetSeconds;
  const faceExpression = speakingFaceExpression(phase, remoteSpeaking, captionBlocks);
  const status = muted
    ? "Microphone muted"
    : remoteSpeaking && interactive
      ? "L2 is speaking"
      : PHASE_LABELS[phase];

  if (existingSessionId) {
    const historyStatus = session?.source === "external"
      ? "Imported conversation"
      : session?.finalUsageSeconds !== undefined
      ? `${formatSpeakingDuration(session.finalUsageSeconds)} spoken`
      : session?.lifecycle === "reconciling" || session?.lifecycle === "quarantined"
        ? "Final time is still being confirmed"
        : session?.lifecycle === "failed"
          ? "Conversation unavailable"
          : "Conversation record is still being finalized";
    return <SpeakingHistory status={historyStatus} blocks={persistedCaptionBlocks} conclusion={session?.externalConclusion} onExit={onExit} />;
  }

  if (external) return <ExternalSpeaking
    key={String(learningProfileId)}
    learningProfileId={learningProfileId}
    learningActivityId={learningActivityId}
    onBack={() => setExternal(false)}
    onExit={onExit}
  />;

  if (phase === "ready") return <motion.main
    data-speaking-experience="ready"
    className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-y-auto bg-background px-5 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-20"
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}
  >
    <audio ref={audioRef} autoPlay playsInline className="sr-only" />
    <section className="w-full max-w-sm text-center">
      <L2Face expression="happy" size="companion" className="mx-auto !w-28" />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Let’s talk</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{activityAim ?? "A little conversation in your learning language."}</p>
      <Button className="mt-6 min-h-11 w-full rounded-full" disabled={!availability?.canStart && !canUseCycleAllowance} onClick={() => void start(Boolean(canUseCycleAllowance))}>
        <Mic className="size-4" /> {canUseCycleAllowance ? "Use 30-day time" : "Start in L2"}
      </Button>
      {availability && !availability.canStart && !canUseCycleAllowance && <p className="mt-3 text-sm text-muted-foreground">{unavailableMessage(availability)}</p>}
      {FEATURES.EXTERNAL_SPEAKING_ENABLED && <div className="mt-3 flex items-center gap-1">
        <Button variant="outline" className="min-h-11 flex-1 rounded-full" onClick={() => setExternal(true)}>
          <Sparkles className="size-4" /> Use my own AI
        </Button>
        <OwnAiHelp />
      </div>}
      <Button variant="ghost" className="mt-4 min-h-11 rounded-full" onClick={onExit}>Back to Chat</Button>
    </section>
  </motion.main>;

  return (
    <motion.main
      data-speaking-experience="live"
      className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-background px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-20 sm:px-8 sm:pt-24"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.22, ease: [0.23, 1, 0.32, 1] }}
    >
      <audio ref={audioRef} autoPlay playsInline className="sr-only" />
      <section className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center">
        {session ? (
          <SpeakingSessionTimer
            elapsedSeconds={elapsedSeconds}
            targetSeconds={targetSeconds}
            maximumSeconds={maximumSessionSeconds}
            extensionSeconds={extensionSeconds}
            canAddTime={canAddTime}
            onAddTime={() => {
              setAddedTimeSeconds((current) => current + extensionSeconds);
              requestHelp("continue");
            }}
          />
        ) : (
          <div className="flex min-h-11 items-center text-center text-sm text-muted-foreground">
            {activityAim ?? "Starting your conversation…"}
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-3 sm:py-5">
          <motion.div layoutId="l2-speaking-face" transition={{ type: "spring", duration: reduceMotion ? 0.18 : 0.46, bounce: 0.14 }}>
            <L2Face expression={faceExpression} size="companion" className="!w-[clamp(118px,24dvh,200px)] sm:!w-[clamp(148px,24dvh,210px)]" />
          </motion.div>
          <div className="mt-5 h-6 overflow-hidden text-sm font-medium">
            <motion.span className="block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0.08 : 0.16 }}>
              {status}
            </motion.span>
          </div>
        </div>

        <div className="flex min-h-[clamp(9rem,22dvh,12rem)] w-full max-w-xl -translate-y-[1dvh] flex-col justify-center sm:-translate-y-[3dvh]" aria-label="Live captions">
          {phase === "error" ? (
            <p role="alert" className="text-center text-base font-medium text-learning-warning-foreground sm:text-lg">{error}</p>
          ) : (
            <AnimatePresence initial={false} mode="popLayout">
              {visibleCaptionBlocks.map((block) => (
                <motion.div layout key={block.id} className="grid grid-cols-[2.5rem_1fr] gap-3 py-1.5 text-sm leading-6 sm:text-base" initial={{ opacity: 0, transform: reduceMotion ? "none" : "translateY(8px)" }} animate={{ opacity: 1, transform: "translateY(0px)" }} exit={{ opacity: 0, transform: reduceMotion ? "none" : "translateY(-6px)" }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
                  <span className="font-semibold text-muted-foreground">{block.speaker === "l2" ? "L2" : "You"}</span>
                  <span className="whitespace-pre-wrap">{block.text}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
        <span className="sr-only" aria-live="polite">{captionAnnouncement}</span>

        {error && phase !== "error" && <p role="status" className="mb-2 text-center text-xs text-learning-warning-foreground">{error}</p>}

        {phase === "error" ? (
          <div className="flex flex-wrap justify-center gap-2 pb-2 text-center">
            <Button sound="overlay.close" variant="outline" className="min-h-11 rounded-full" onClick={onExit}>Back to Chat</Button>
            {availability?.reason === "daily_budget" && availability.canUseCycleAllowance && (
              <Button sound="interaction.confirm" className="min-h-11 rounded-full" onClick={() => void start(true)}>
                Use 30-day time
                <span className="text-primary-foreground/70">
                  {formatSpeakingDuration(availability.cycleRemainingSeconds)} left
                </span>
              </Button>
            )}
          </div>
        ) : (
          <div className="w-full shrink-0 space-y-2.5">
            <div className="flex flex-wrap justify-center gap-2">
              <Button sound="interaction.subtle" variant="outline" className="min-h-11 active:scale-[.97]" disabled={!interactive} onClick={() => requestHelp("slower")}>Slower</Button>
              <Button sound="interaction.subtle" variant="outline" className="min-h-11 active:scale-[.97]" disabled={!interactive} onClick={() => requestHelp("repeat")}>Repeat</Button>
              <Button sound="interaction.subtle" variant="outline" className="min-h-11 active:scale-[.97]" disabled={!interactive} onClick={() => requestHelp("help_me_start")}>Help me start</Button>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {audioBlocked && <Button sound="interaction.confirm" variant="outline" className="min-h-11" onClick={() => void transportRef.current?.enableRemoteAudio().then(() => setAudioBlocked(false))}><Volume2 className="size-4" /> Enable audio</Button>}
              <Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label={captionsVisible ? "Hide captions" : "Show captions"} onClick={() => {
                const next = !captionsVisible;
                setCaptionsVisible(next);
                window.localStorage.setItem("l2-speaking-captions", next ? "visible" : "hidden");
              }}><Captions className="size-4" /></Button>
              <Button sound="interaction.toggle" variant="outline" size="icon" className="size-11 rounded-full" aria-label={muted ? "Unmute microphone" : "Mute microphone"} disabled={!interactive} onClick={setMute}>{muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}</Button>
              <Button sound="overlay.close" variant="destructive" className="min-h-11 rounded-full px-5" disabled={phase === "ending" || phase === "complete" || phase === "incomplete"} onClick={end}>
                {phase === "ending" ? <Loader2 className="size-4 animate-spin" /> : <PhoneOff className="size-4" />} End
              </Button>
            </div>
          </div>
        )}
      </section>
    </motion.main>
  );
}
