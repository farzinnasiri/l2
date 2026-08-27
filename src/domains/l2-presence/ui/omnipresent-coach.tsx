"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, ArrowUp, Loader2, Maximize2, Mic, Minimize2, Square, X } from "lucide-react";
import { useAction, useMutation } from "convex/react";
import { toast } from "sonner";
import type {
  CoachSurfaceRef,
  OmnipresentCoachExperience,
  OmnipresentCoachPrompt,
  OpenL2CoachRequest,
} from "@/domains/l2-presence/model";
import {
  DraggableL2Companion,
  type L2CompanionAnchor,
} from "@/platform/sensory/l2-face/draggable-l2-companion";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import type { L2Expression } from "@/platform/sensory/model";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { Button } from "@/components/ui/button";
import {
  COMPOSER_MIC_CLASS,
  COMPOSER_SEND_CLASS,
  COMPOSER_SURFACE_CLASS,
  ComposerLanguageCharacters,
  ComposerSendReveal,
} from "@/domains/coaching/ui/composer-parts";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { cn } from "@/lib/utils";
import { MessageMarkdown } from "@/components/ui/message-markdown";
import { api } from "../../../../convex/_generated/api";
import styles from "./omnipresent-coach.module.css";
import { useSurfaceCoachSession } from "@/domains/l2-presence/client/use-surface-coach-session";
import { createWideEvent } from "@/platform/observability/wide-events";
import { setStoredCoachMode, setStoredCoachSession } from "@/domains/coaching/client/session-storage";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

function invitationEntryTransform(edge: L2CompanionAnchor["edge"]) {
  if (edge === "left") return "translate3d(-12px, 0, 0) scale(0.96)";
  if (edge === "top") return "translate3d(0, -12px, 0) scale(0.96)";
  return "translate3d(12px, 0, 0) scale(0.96)";
}

function scheduleWhenDocumentVisible(callback: () => void, delay: number) {
  let timer: number | null = null;
  const run = () => {
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", run);
    callback();
  };
  timer = window.setTimeout(() => {
    timer = null;
    if (document.visibilityState === "visible") callback();
    else document.addEventListener("visibilitychange", run);
  }, delay);
  return () => {
    if (timer !== null) window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", run);
  };
}

export function OmnipresentCoach({
  experience,
  surface = experience.surface,
  scopeKey = experience.scopeKey,
  activation,
  expression = experience.expression,
}: {
  experience: OmnipresentCoachExperience;
  surface?: CoachSurfaceRef;
  scopeKey?: string;
  activation?: (OpenL2CoachRequest & { id: number }) | null;
  expression?: L2Expression;
}) {
  const panelId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const messagesContentRef = useRef<HTMLDivElement>(null);
  const scrollCompletionTimerRef = useRef<number | null>(null);
  const handledActivationRef = useRef(0);
  const atLatestRef = useRef(true);
  const previousVisibleMessageCountRef = useRef(0);
  const openedAtRef = useRef<number | null>(null);
  const trackedInvitationRef = useRef<string | null>(null);
  const soundedInvitationRef = useRef<string | null>(null);
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const { playSound } = useSoundEffects();
  const { language, learningProfileId } = useLanguage();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [anchor, setAnchor] = useState<L2CompanionAnchor>({ edge: "right", left: 0, top: 160, size: 82 });
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [atLatest, setAtLatest] = useState(true);
  const [newMessageCount, setNewMessageCount] = useState(0);
  const [dismissedInvitationId, setDismissedInvitationId] = useState<string | null>(null);
  const [startingConversation, setStartingConversation] = useState(false);
  const [continuingConversation, setContinuingConversation] = useState(false);
  const { coachSessionId, messages, responding, send } = useSurfaceCoachSession({
    scopeKey,
    surface,
  });
  const transcribeAudio = useAction(api.platform.ai.interface.transcribe);
  const createProactiveGeneral = useMutation(api.domains.coaching.interface.createProactiveGeneral);
  const continueSurfaceGeneral = useMutation(api.domains.coaching.interface.continueSurfaceGeneral);
  const {
    isRecording,
    startRecording,
    stopRecording,
    cancelRecording,
    audioStream,
    error: recordingError,
    duration,
  } = useAudioRecorder();
  const showPrompts = messages.length === 0 && !draft.trim() && !isRecording && !transcribing;
  const contextLabel = activation?.contextLabel ?? experience.contextLabel;
  const placeholder = activation?.placeholder ?? experience.placeholder;
  const prompts = activation?.prompts ?? experience.prompts;
  const visibleMessageCount = messages.reduce((count, message) => count + (message.pending ? 0 : 1), 0);
  const proactiveInvitation = experience.proactiveInvitation;
  const showProactiveInvitation = Boolean(
    proactiveInvitation
    && proactiveInvitation.templateId !== dismissedInvitationId
    && !open
    && !dragging,
  );

  const trackProactiveInvitation = useCallback((
    action: "shown" | "dismissed" | "superseded" | "accepted" | "accept_failed",
    source?: "dismiss_button" | "mascot_open" | "mascot_drag",
  ) => {
    const event = createWideEvent("proactive_l2_invitation")
      .set("proactive_invitation.action", action)
      .set("proactive_invitation.template_id", proactiveInvitation?.templateId ?? "none")
      .set("surface.kind", surface.kind);
    if (source) event.set("proactive_invitation.disposition_source", source);
    if (learningProfileId) event.setUser(learningProfileId);
    if (action === "accept_failed") event.failure("Proactive conversation could not start");
    else event.success();
    event.emit();
  }, [learningProfileId, proactiveInvitation?.templateId, surface.kind]);

  useEffect(() => {
    if (
      !showProactiveInvitation
      || !proactiveInvitation
      || trackedInvitationRef.current === proactiveInvitation.templateId
    ) return;

    return scheduleWhenDocumentVisible(() => {
      trackedInvitationRef.current = proactiveInvitation.templateId;
      trackProactiveInvitation("shown");
    }, reduceMotion ? 0 : 260);
  }, [proactiveInvitation, reduceMotion, showProactiveInvitation, trackProactiveInvitation]);

  useEffect(() => {
    if (
      !showProactiveInvitation
      || !proactiveInvitation
      || soundedInvitationRef.current === proactiveInvitation.templateId
    ) return;

    return scheduleWhenDocumentVisible(() => {
      soundedInvitationRef.current = proactiveInvitation.templateId;
      playSound("notification.companion");
    }, reduceMotion ? 0 : 260);
  }, [playSound, proactiveInvitation, reduceMotion, showProactiveInvitation]);

  const trackPanelInteraction = useCallback((action: "open" | "close" | "expand" | "shrink", source: string) => {
    const event = createWideEvent("omnipresent_coach_interaction")
      .set("coach.action", action)
      .set("coach.source", source)
      .set("surface.kind", surface.kind)
      .set("conversation.message_count", messages.length);
    if (action === "close" && openedAtRef.current !== null) {
      event.setTiming("panel_open", Date.now() - openedAtRef.current);
      openedAtRef.current = null;
    }
    if (action === "open") openedAtRef.current = Date.now();
    event.success().emit();
  }, [messages.length, surface.kind]);

  useEffect(() => {
    if (open && window.matchMedia("(min-width: 640px)").matches) {
      window.setTimeout(() => inputRef.current?.focus(), reduceMotion ? 0 : 180);
    }
  }, [open, reduceMotion]);

  const resizeInput = useCallback(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = "0px";
    const nextHeight = Math.min(element.scrollHeight, 200);
    element.style.height = `${nextHeight}px`;
    element.style.overflowY = element.scrollHeight > 200 ? "auto" : "hidden";
  }, []);

  useLayoutEffect(() => {
    resizeInput();
  }, [draft, resizeInput]);

  useEffect(() => {
    const element = inputRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(resizeInput);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, resizeInput]);

  useEffect(() => {
    if (recordingError) toast.error(recordingError);
  }, [recordingError]);

  useEffect(() => {
    return () => {
      if (scrollCompletionTimerRef.current !== null) window.clearTimeout(scrollCompletionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activation || handledActivationRef.current === activation.id) return;
    handledActivationRef.current = activation.id;
    if (!open) trackPanelInteraction("open", activation.message ? "page_action" : "page_control");
    setOpen(true);
    if (activation.message) void send(activation.message, activation.quickAction);
  }, [activation, open, send, trackPanelInteraction]);

  const setLatestState = useCallback((latest: boolean) => {
    atLatestRef.current = latest;
    setAtLatest(latest);
    if (latest) setNewMessageCount(0);
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const element = messagesRef.current;
    if (!element) return;
    const distanceFromLatest = element.scrollHeight - element.scrollTop - element.clientHeight;
    setLatestState(distanceFromLatest <= 24);
  }, [setLatestState]);

  const scrollToLatest = useCallback((behavior: ScrollBehavior = "smooth") => {
    const element = messagesRef.current;
    if (!element) return;
    if (scrollCompletionTimerRef.current !== null) window.clearTimeout(scrollCompletionTimerRef.current);
    atLatestRef.current = true;
    setAtLatest(true);
    setNewMessageCount(0);
    element.scrollTo({ top: element.scrollHeight, behavior: reduceMotion ? "auto" : behavior });
    scrollCompletionTimerRef.current = window.setTimeout(() => {
      const current = messagesRef.current;
      if (!current) return;
      setLatestState(current.scrollHeight - current.scrollTop - current.clientHeight <= 24);
    }, reduceMotion || behavior === "auto" ? 0 : 320);
  }, [reduceMotion, setLatestState]);

  useLayoutEffect(() => {
    const addedMessages = Math.max(0, visibleMessageCount - previousVisibleMessageCountRef.current);
    previousVisibleMessageCountRef.current = visibleMessageCount;
    if (!messagesRef.current) return;

    if (atLatestRef.current) {
      scrollToLatest("auto");
    } else if (addedMessages > 0) {
      setNewMessageCount((count) => count + addedMessages);
    }
  }, [scrollToLatest, visibleMessageCount]);

  useLayoutEffect(() => {
    const content = messagesContentRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;
    let frameId: number | null = null;
    const pinToLatest = () => {
      if (!atLatestRef.current) return;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        const viewport = messagesRef.current;
        if (viewport && atLatestRef.current) viewport.scrollTop = viewport.scrollHeight;
      });
    };
    const observer = new ResizeObserver(pinToLatest);
    observer.observe(content);
    pinToLatest();
    return () => {
      observer.disconnect();
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [messages.length]);

  const submitDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || responding) return;
    setDraft("");
    const sent = await send(text);
    if (!sent) setDraft(text);
  };

  const selectPrompt = async (prompt: OmnipresentCoachPrompt) => {
    await send(prompt.message, prompt.quickAction);
  };

  const closeCoach = (source = "close_button") => {
    if (isRecording) cancelRecording();
    trackPanelInteraction("close", source);
    setOpen(false);
  };

  const handleDraggingChange = (nextDragging: boolean) => {
    setDragging(nextDragging);
    if (!nextDragging) return;
    if (proactiveInvitation && proactiveInvitation.templateId !== dismissedInvitationId) {
      setDismissedInvitationId(proactiveInvitation.templateId);
      trackProactiveInvitation("superseded", "mascot_drag");
    }
    if (isRecording) cancelRecording();
    if (open) trackPanelInteraction("close", "drag_start");
    setOpen(false);
  };

  const toggleCoach = () => {
    if (open) closeCoach("mascot");
    else {
      if (proactiveInvitation && proactiveInvitation.templateId !== dismissedInvitationId) {
        setDismissedInvitationId(proactiveInvitation.templateId);
        trackProactiveInvitation("superseded", "mascot_open");
      }
      trackPanelInteraction("open", "mascot");
      setOpen(true);
    }
  };

  const startProactiveConversation = async () => {
    if (!learningProfileId || !proactiveInvitation || startingConversation) return;
    setStartingConversation(true);
    try {
      const session = await createProactiveGeneral({
        learningProfileId,
        templateId: proactiveInvitation.templateId,
      });
      trackProactiveInvitation("accepted");
      setStoredCoachSession(session.id);
      setStoredCoachMode("general");
      router.push("/chat");
    } catch {
      trackProactiveInvitation("accept_failed");
      toast.error("Could not start that conversation. Try again.");
      setStartingConversation(false);
    }
  };

  const moveConversationToChat = async () => {
    if (!coachSessionId || continuingConversation || responding) return;
    setContinuingConversation(true);
    try {
      const session = await continueSurfaceGeneral({ coachSessionId });
      setStoredCoachSession(session.id);
      setStoredCoachMode("general");
      router.push("/chat");
    } catch {
      toast.error("Could not move this conversation to chat. Try again.");
      setContinuingConversation(false);
    }
  };

  const handleVoice = async () => {
    if (!isRecording) {
      await startRecording();
      return;
    }

    setTranscribing(true);
    try {
      const audioBlob = await stopRecording();
      if (!audioBlob) return;
      const transcription = await transcribeAudio({
        base64Audio: await convertBlobToBase64(audioBlob),
        mimeType: audioBlob.type,
      });
      setDraft((current) => {
        const trimmed = current.trim();
        if (!trimmed) return transcription;
        return `${trimmed}${/[\s\.,!?;:]$/.test(trimmed) ? "" : " "}${transcription}`;
      });
    } catch {
      toast.error("Could not transcribe that recording.");
    } finally {
      setTranscribing(false);
    }
  };

  const handleInsertCharacter = useCallback((character: string) => {
    const textarea = inputRef.current;
    const selectionStart = textarea?.selectionStart ?? draft.length;
    const selectionEnd = textarea?.selectionEnd ?? selectionStart;
    const nextValue = `${draft.slice(0, selectionStart)}${character}${draft.slice(selectionEnd)}`;
    const nextCaret = selectionStart + character.length;
    setDraft(nextValue);
    window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextCaret, nextCaret);
    }, 0);
  }, [draft]);

  return (
    <>
      <DraggableL2Companion
        onActivate={toggleCoach}
        onAnchorChange={setAnchor}
        onDraggingChange={handleDraggingChange}
        expanded={open}
        controls={panelId}
        label={open ? "Close L2 coach" : `Ask L2 about ${contextLabel.toLowerCase()}`}
      >
        <div
          className={styles.companionPresence}
          data-edge={anchor.edge}
          data-inviting={showProactiveInvitation || undefined}
        >
          <L2Face
            expression={responding
              ? "thinking"
              : showProactiveInvitation
                ? "happy"
                : [...messages].reverse().find((message) => message.speaker === "l2" && message.expression)?.expression ?? expression}
            size="presence"
          />
        </div>
      </DraggableL2Companion>

      <AnimatePresence>
        {showProactiveInvitation && proactiveInvitation && (
          <motion.aside
            aria-label="Conversation invitation from L2"
            data-edge={anchor.edge}
            className={styles.invitation}
            style={{
              "--anchor-left": `${anchor.left}px`,
              "--anchor-top": `${anchor.top}px`,
              "--anchor-size": `${anchor.size}px`,
            } as React.CSSProperties}
            initial={reduceMotion
              ? { opacity: 0 }
              : { opacity: 0, transform: invitationEntryTransform(anchor.edge) }}
            animate={{ opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" }}
            exit={reduceMotion
              ? { opacity: 0 }
              : { opacity: 0, transform: invitationEntryTransform(anchor.edge) }}
            transition={{
              duration: reduceMotion ? 0.16 : 0.28,
              delay: reduceMotion ? 0 : 0.26,
              ease: [0.23, 1, 0.32, 1],
            }}
          >
            <span className="sr-only" role="status">{proactiveInvitation.text}</span>
            <button
              type="button"
              onClick={() => void startProactiveConversation()}
              disabled={startingConversation}
              className={styles.invitationAction}
            >
              <motion.span
                className={styles.invitationCopy}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translate3d(0, 4px, 0)" }}
                animate={{ opacity: 1, transform: "translate3d(0, 0, 0)" }}
                transition={{
                  duration: reduceMotion ? 0.16 : 0.22,
                  delay: reduceMotion ? 0 : 0.46,
                  ease: [0.23, 1, 0.32, 1],
                }}
              >
                <span>{proactiveInvitation.text}</span>
                <span className={styles.invitationReply}>
                  Reply
                  {startingConversation
                    ? <Loader2 className="size-3.5 animate-spin" />
                    : <ArrowRight className="size-3.5" />}
                </span>
              </motion.span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDismissedInvitationId(proactiveInvitation.templateId);
                trackProactiveInvitation("dismissed", "dismiss_button");
              }}
              className={styles.invitationDismiss}
              aria-label="Dismiss L2 invitation"
            >
              <X className="size-3.5" />
            </button>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            id={panelId}
            role="dialog"
            aria-label={`L2 coach for ${contextLabel}`}
            aria-modal="false"
            data-edge={anchor.edge}
            data-dragging={dragging}
            data-expanded={expanded}
            className={styles.panel}
            layout="size"
            style={{
              "--anchor-left": `${anchor.left}px`,
              "--anchor-top": `${anchor.top}px`,
              "--anchor-size": `${anchor.size}px`,
            } as React.CSSProperties}
            initial={reduceMotion
              ? { opacity: 0 }
              : anchor.edge === "top"
                ? { opacity: 0, y: -10, scale: 0.98 }
                : { opacity: 0, x: anchor.edge === "right" ? 14 : -14, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
            transition={{
              duration: reduceMotion ? 0 : 0.22,
              ease: [0.22, 1, 0.36, 1],
              layout: { duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] },
            }}
          >
            <header className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{contextLabel}</h2>
              <button
                type="button"
                onClick={() => {
                  const nextExpanded = !expanded;
                  setExpanded(nextExpanded);
                  trackPanelInteraction(nextExpanded ? "expand" : "shrink", "header_button");
                }}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:bg-muted hover:text-foreground active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={expanded ? "Shrink L2 coach" : "Expand L2 coach"}
                aria-pressed={expanded}
              >
                {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
              <button
                type="button"
                onClick={() => closeCoach()}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:bg-muted hover:text-foreground active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Close L2 coach"
              >
                <X className="size-4" />
              </button>
            </header>

            {coachSessionId && messages.length > 0 && (
              <button
                type="button"
                onClick={() => void moveConversationToChat()}
                disabled={responding || continuingConversation}
                className="flex items-center justify-center gap-2 border-b border-border/70 px-4 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-surface disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                {continuingConversation ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Continue in General Conversation
                {!continuingConversation ? <ArrowRight className="size-3.5" /> : null}
              </button>
            )}

            <AnimatePresence initial={false}>
              {showPrompts && (
                <motion.div
                  key="prompts"
                  initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-wrap gap-2 px-3 pt-3">
                    {prompts.map((prompt) => (
                      <button
                        key={prompt.label}
                        type="button"
                        disabled={responding}
                        onClick={() => void selectPrompt(prompt)}
                        className="rounded-full border border-border bg-background px-3 py-2 text-left text-xs font-medium leading-4 transition-[color,background-color,border-color,transform] duration-[var(--duration-fast)] hover:border-primary/45 hover:bg-primary-surface active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {prompt.label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {messages.length > 0 && (
              <div
                ref={messagesRef}
                onScroll={handleMessagesScroll}
                className={cn(styles.messages, "min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-3")}
              >
                <div ref={messagesContentRef} className="space-y-3" aria-live="polite">
                  {messages.map((message) => (
                    <motion.div
                      key={message.id}
                      layout
                      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className={cn(
                        "w-fit max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-5",
                        message.speaker === "learner"
                          ? "ml-auto rounded-br-md bg-primary text-primary-foreground"
                          : "rounded-bl-md bg-muted text-foreground",
                      )}
                    >
                      {message.pending ? (
                        <div className="flex h-5 items-center gap-1" aria-label="L2 is thinking">
                          {[0, 1, 2].map((dot) => (
                            <motion.span
                              key={dot}
                              className="size-1.5 rounded-full bg-muted-foreground/65"
                              animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
                              transition={{ duration: 0.8, repeat: Infinity, delay: dot * 0.12 }}
                            />
                          ))}
                        </div>
                      ) : message.speaker === "l2" ? (
                        <MessageMarkdown>{message.text}</MessageMarkdown>
                      ) : (
                        <span className="whitespace-pre-wrap">{message.text}</span>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={submitDraft} className={styles.composerDock}>
              <AnimatePresence initial={false}>
                {messages.length > 0 && !atLatest && (
                  <motion.div
                    className={styles.latestButtonWrap}
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => scrollToLatest("smooth")}
                      className="relative size-9 rounded-full bg-background/95 shadow-md backdrop-blur-xl"
                      aria-label={newMessageCount > 0
                        ? `${newMessageCount} new ${newMessageCount === 1 ? "message" : "messages"}. Jump to latest.`
                        : "Jump to latest message"}
                    >
                      <ArrowDown className="size-4" />
                      {newMessageCount > 0 && (
                        <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
                          {newMessageCount > 9 ? "9+" : newMessageCount}
                        </span>
                      )}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className={cn(COMPOSER_SURFACE_CLASS, styles.composerSurface)}>
                {isRecording && audioStream ? (
                  <div className="flex h-[54px] min-w-0 flex-1 items-center self-center px-4">
                    <LiveWaveform
                      audioStream={audioStream}
                      onStop={() => void handleVoice()}
                      onCancel={cancelRecording}
                      duration={duration}
                    />
                  </div>
                ) : (
                  <textarea
                    ref={inputRef}
                    value={draft}
                    rows={1}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder={placeholder}
                    disabled={transcribing}
                    className="min-h-[54px] max-h-[200px] min-w-0 flex-1 resize-none self-center overflow-y-hidden border-0 bg-transparent px-5 py-[15px] text-[16px] outline-none shadow-none appearance-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-0 disabled:opacity-50"
                    aria-label={placeholder}
                  />
                )}
                <motion.div
                  layout
                  transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="mb-[3px] flex h-12 shrink-0 items-center gap-2 pr-2"
                >
                  <ComposerLanguageCharacters
                    language={language}
                    disabled={transcribing || responding || isRecording}
                    onInsert={handleInsertCharacter}
                  />
                  <Button
                    type="button"
                    onClick={() => void handleVoice()}
                    size="icon"
                    variant={isRecording ? "default" : "ghost"}
                    disabled={transcribing || responding}
                    className={cn(COMPOSER_MIC_CLASS, !isRecording && "hover:bg-muted")}
                    aria-label={transcribing ? "Transcribing recording" : isRecording ? "Stop recording" : "Record voice"}
                  >
                    {transcribing ? <Loader2 className="size-5 animate-spin" /> : isRecording ? <Square className="size-4 fill-current" /> : <Mic className="size-5 text-muted-foreground" />}
                  </Button>
                  <ComposerSendReveal visible={Boolean(draft.trim())} removeFromLayoutOnExit>
                    <Button
                      type="submit"
                      size="icon"
                      disabled={responding || transcribing || isRecording}
                      className={COMPOSER_SEND_CLASS}
                      aria-label="Send to L2"
                    >
                      <ArrowUp className="size-6 stroke-[2.5px]" />
                    </Button>
                  </ComposerSendReveal>
                </motion.div>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
