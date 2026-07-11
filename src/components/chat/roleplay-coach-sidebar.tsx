"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, CheckCheck, CircleHelp, Compass, Loader2, Mic, PanelRightClose, ShieldCheck, Square, TextCursorInput, X } from "lucide-react";
import { useAction, useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LiveWaveform } from "@/components/LiveWaveform";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { convertBlobToBase64 } from "@/lib/audio-utils";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { roleplayCoachMessageFromDoc } from "@/lib/convex-mappers";
import { ChatBubble } from "@/components/chat/chat-bubble";
import { ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";

type RoleplayCoachSidebarProps = {
  roleplaySessionId: Id<"roleplaySessions"> | null;
  languageLabel: string;
  currentDraft: string;
  phase?: "live" | "review";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requestedAction?: RoleplayCoachQuickAction | null;
  onRequestedActionHandled?: () => void;
  requestedPrompt?: string | null;
  onRequestedPromptHandled?: () => void;
  onBusyChange?: (busy: boolean) => void;
};

type CoachToolType = "meaning" | "build_reply" | "situation" | "draft" | "review_summary" | "retry_plan" | "next_move" | "check_draft" | "repair" | "tone";
export type RoleplayCoachQuickAction = "meaning" | "build_reply" | "situation" | "draft";

export const ROLEPLAY_COACH_ACTIONS: Array<{
  type: RoleplayCoachQuickAction;
  label: string;
  prompt: string;
  icon: typeof CircleHelp;
}> = [
  {
    type: "meaning",
    label: "What did they say?",
    prompt: "What did the last in-scene message mean?",
    icon: CircleHelp,
  },
  {
    type: "build_reply",
    label: "Build reply",
    prompt: "Help me build my reply. Work with my draft if I have one, and help me choose the right direction, tone, and words without writing it for me.",
    icon: TextCursorInput,
  },
  {
    type: "situation",
    label: "Read the situation",
    prompt: "Read the whole situation: what is this conversation about, how is it going, what does the other person want, and what direction should I move toward?",
    icon: Compass,
  },
];

const COACH_TOOLS = ROLEPLAY_COACH_ACTIONS;

export const ROLEPLAY_DRAFT_ACTION = {
  type: "draft" as const,
  label: "Improve draft",
  prompt: "Work on my current draft. Evaluate it against the situation, then help me improve or rewrite it in the direction that fits what I want to achieve.",
  icon: CheckCheck,
};

const REVIEW_TOOLS: Array<{
  type: CoachToolType;
  label: string;
  prompt: string;
  icon: typeof CircleHelp;
}> = [
  {
    type: "review_summary",
    label: "Explain review",
    prompt: "Explain my review in plain language and tell me what mattered most.",
    icon: CircleHelp,
  },
  {
    type: "retry_plan",
    label: "Retry plan",
    prompt: "Help me plan the retry weak moment without writing my answer for me.",
    icon: Compass,
  },
];

type CoachConversationMessage = {
  id: string;
  role: "user" | "coach";
  content: string;
  toolType?: CoachToolType;
  isLoading?: boolean;
};

export function RoleplayCoachSidebar({
  roleplaySessionId,
  languageLabel,
  currentDraft,
  phase = "live",
  open,
  onOpenChange,
  requestedAction,
  onRequestedActionHandled,
  requestedPrompt,
  onRequestedPromptHandled,
  onBusyChange,
}: RoleplayCoachSidebarProps) {
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<CoachConversationMessage[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const optimisticIdRef = useRef(0);
  const pendingPersistedCountRef = useRef<number | null>(null);
  const sendCoachMessage = useAction(api.roleplayActions.sendCoachMessage);
  const transcribeAudio = useAction(api.ai.transcribe);
  const {
    isRecording,
    startRecording,
    stopRecording,
    cancelRecording,
    audioStream,
    error: recordingError,
    duration,
  } = useAudioRecorder();
  const messageDocs = useQuery(
    api.roleplay.listCoachMessages,
    roleplaySessionId ? { roleplaySessionId } : "skip",
  );
  const messageDocsLength = messageDocs?.length;
  const persistedMessages: CoachConversationMessage[] = (messageDocs ?? []).map((doc) => {
    const message = roleplayCoachMessageFromDoc(doc);
    return {
      id: message.id,
      role: message.role,
      content: message.content,
      toolType: message.toolType as CoachToolType | undefined,
    };
  });
  const messages: CoachConversationMessage[] = [...persistedMessages, ...optimisticMessages];
  const tools = phase === "review" ? REVIEW_TOOLS : COACH_TOOLS;

  useEffect(() => {
    setPortalContainer(document.body);
  }, []);

  useEffect(() => {
    pendingPersistedCountRef.current = null;
    setOptimisticMessages([]);
  }, [roleplaySessionId]);

  useEffect(() => {
    if (messageDocsLength === undefined || optimisticMessages.length === 0) return;
    const pendingCount = pendingPersistedCountRef.current;
    if (pendingCount === null || messageDocsLength <= pendingCount) return;
    pendingPersistedCountRef.current = null;
    setOptimisticMessages([]);
  }, [messageDocsLength, optimisticMessages.length]);

  const resizeInput = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const baseHeight = 54;
    el.style.height = `${baseHeight}px`;
    const nextHeight = input.trim() ? Math.min(el.scrollHeight, 160) : baseHeight;
    el.style.height = `${Math.max(baseHeight, nextHeight)}px`;
    el.style.overflowY = el.scrollHeight > 160 ? "auto" : "hidden";
  }, [input]);

  useLayoutEffect(() => {
    resizeInput();
  }, [resizeInput]);

  const scrollToLatest = useCallback(() => {
    const viewport = scrollAreaRef.current?.querySelector<HTMLElement>("[data-slot='scroll-area-viewport']");
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(scrollToLatest);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages.length, open, scrollToLatest]);

  useEffect(() => {
    if (recordingError) {
      alert(recordingError);
    }
  }, [recordingError]);

  useEffect(() => {
    onBusyChange?.(isSending || isProcessing);
    return () => onBusyChange?.(false);
  }, [isProcessing, isSending, onBusyChange]);

  const sendCoachTurn = async (content: string, toolType?: CoachToolType) => {
    if (!content || !roleplaySessionId || isSending) return;
    setInput("");
    setIsSending(true);
    optimisticIdRef.current += 1;
    const optimisticId = optimisticIdRef.current;
    pendingPersistedCountRef.current = messageDocsLength ?? persistedMessages.length;
    setOptimisticMessages([
      {
        id: `optimistic-user-${optimisticId}`,
        role: "user",
        content,
        toolType,
      },
      {
        id: `optimistic-l2-${optimisticId}`,
        role: "coach",
        content: "",
        isLoading: true,
      },
    ]);
    try {
      await sendCoachMessage({
        roleplaySessionId,
        content,
        ...(toolType ? { toolType } : {}),
        ...(currentDraft.trim() ? { currentDraft: currentDraft.trim() } : {}),
      });
    } catch (error) {
      console.error("Failed to send L2 coach turn:", error);
      pendingPersistedCountRef.current = null;
      setOptimisticMessages([
        {
          id: `optimistic-error-${optimisticId}`,
          role: "coach",
          content: "I could not answer just now. Try again in a moment.",
        },
      ]);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const send = async () => {
    const content = input.trim();
    if (!content) return;
    await sendCoachTurn(content);
  };

  const sendTool = async (tool: (typeof COACH_TOOLS)[number] | (typeof REVIEW_TOOLS)[number] | typeof ROLEPLAY_DRAFT_ACTION) => {
    if (!roleplaySessionId || isSending || isProcessing) return;
    await sendCoachTurn(tool.prompt, tool.type);
  };

  const sendToolRef = useRef(sendTool);
  const sendCoachTurnRef = useRef(sendCoachTurn);

  useEffect(() => {
    sendToolRef.current = sendTool;
    sendCoachTurnRef.current = sendCoachTurn;
  });

  useEffect(() => {
    if (!requestedAction || phase !== "live" || !open || isSending || isProcessing) return;
    const tool = [...COACH_TOOLS, ROLEPLAY_DRAFT_ACTION].find((candidate) => candidate.type === requestedAction);
    if (!tool) return;
    onRequestedActionHandled?.();
    void sendToolRef.current(tool);
  }, [isProcessing, isSending, onRequestedActionHandled, open, phase, requestedAction]);

  useEffect(() => {
    if (!requestedPrompt || !open || isSending || isProcessing) return;
    onRequestedPromptHandled?.();
    void sendCoachTurnRef.current(requestedPrompt);
  }, [isProcessing, isSending, onRequestedPromptHandled, open, requestedPrompt]);

  const handleStartRecording = async () => {
    try {
      await startRecording();
    } catch (error) {
      console.error("Failed to start coach recording:", error);
      alert("Failed to start recording. Please check microphone permissions.");
    }
  };

  const handleStopRecording = async () => {
    setIsProcessing(true);
    try {
      const audioBlob = await stopRecording();
      if (!audioBlob) return;

      const base64Audio = await convertBlobToBase64(audioBlob);
      const transcription = await transcribeAudio({
        base64Audio,
        mimeType: audioBlob.type,
        language: languageLabel,
      });

      setInput((prev) => {
        const trimmed = prev.trim();
        if (!trimmed) return transcription;
        const needsSpace = !/[\s\.,!?;:]$/.test(trimmed);
        return trimmed + (needsSpace ? " " : "") + transcription;
      });
    } catch (error) {
      console.error("Coach transcription failed:", error);
      alert("Failed to transcribe audio. Please try again.");
    } finally {
      setIsProcessing(false);
      inputRef.current?.focus();
    }
  };

  const handleVoiceClick = async () => {
    if (isRecording) {
      await handleStopRecording();
    } else if (!isProcessing) {
      await handleStartRecording();
    }
  };

  if (!portalContainer || !roleplaySessionId) return null;

  return createPortal(
    <AnimatePresence mode="wait" initial={false}>
      {!open ? (
        <motion.button
          key="coach-handle"
          type="button"
          initial={{ opacity: 0, x: 24, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 20, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          onClick={() => onOpenChange(true)}
          aria-label="Open L2"
          className="fixed right-3 top-[calc(50%+36px)] z-[80] flex -translate-y-1/2 flex-col items-center gap-2 rounded-full border border-border/70 bg-card/95 px-2.5 py-3 text-muted-foreground shadow-xl backdrop-blur transition-colors hover:bg-background hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ShieldCheck className="size-5 text-primary" />
          <span className="h-8 w-px bg-border" />
          <span className="[writing-mode:vertical-rl] text-[10px] font-bold uppercase tracking-wide">L2</span>
        </motion.button>
      ) : (
        <motion.aside
          key="coach-panel"
          initial={{ x: "100%", opacity: 0.98 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0.98 }}
          transition={{ type: "spring", stiffness: 280, damping: 34, mass: 0.9 }}
          onAnimationComplete={scrollToLatest}
          className="fixed bottom-0 right-0 top-[72px] z-[250] flex w-[min(28rem,calc(100vw-5rem))] flex-col border-l border-border/70 bg-background shadow-2xl"
        >
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Collapse coach"
            className="absolute left-0 top-1/2 z-30 flex h-24 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border/70 bg-card text-muted-foreground shadow-xl transition-colors hover:bg-background hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <PanelRightClose className="size-4" />
          </button>

          <div className="flex h-14 items-center justify-between border-b border-border/60 bg-background/95 px-4 backdrop-blur">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" />
              <span className="text-sm font-bold">L2</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
              aria-label="Close coach"
            >
              <X className="size-4" />
            </button>
          </div>

          <ScrollArea ref={scrollAreaRef} className="min-h-0 flex-1">
            <div className="flex min-h-full flex-col justify-end gap-4 p-4">
              {messages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/70 bg-card/70 px-4 py-5 text-center">
                  <p className="text-sm font-bold">Ask from outside the scene</p>
                  <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-muted-foreground">
                    L2 can explain the turn, read the situation, or help you build your reply. It will not speak for the character or fill your reply.
                  </p>
                </div>
              ) : (
                messages.map((message) => {
                  const isUser = message.role === "user";
                  return (
                    <div key={message.id} className={cn("flex flex-col gap-1", isUser ? "items-end" : "items-start")}>
                      {isUser && message.toolType && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                          {toolLabel(message.toolType)}
                        </span>
                      )}
                      <ChatBubble
                        content={message.content}
                        role={isUser ? "user" : "ai"}
                        speakerLabel={isUser ? "You" : "L2"}
                        isLoading={message.isLoading}
                        className={cn(
                          "max-w-[86%]",
                          isUser && message.toolType && "border-primary/30 bg-primary/10",
                        )}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          <div className="border-t border-border/60 p-3">
            <div className="mb-2 grid grid-cols-2 gap-2">
              {tools.map((tool) => {
                const Icon = tool.icon;
                const disabled = isSending || isProcessing;
                return (
                  <button
                    key={tool.type}
                    type="button"
                    onClick={() => void sendTool(tool)}
                    disabled={disabled}
                    className={cn(
                      "flex h-10 items-center gap-2 rounded-2xl border border-border/70 bg-card/70 px-3 text-left text-xs font-bold text-foreground transition-colors",
                      "hover:border-primary/40 hover:bg-primary-soft/70 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      disabled && "cursor-not-allowed opacity-45 hover:border-border/70 hover:bg-card/70 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{tool.label}</span>
                  </button>
                );
              })}
            </div>
            <div className={cn(SURFACE_CARD, "relative flex min-h-[66px] items-end rounded-[28px] bg-background/95 py-1.5 backdrop-blur-2xl transition-all hover:shadow-md focus-within:ring-2 focus-within:ring-primary/20")}>
              {isRecording && audioStream ? (
                <div className="flex h-[54px] flex-1 items-center self-center px-4">
                  <LiveWaveform
                    audioStream={audioStream}
                    onStop={handleStopRecording}
                    onCancel={cancelRecording}
                    duration={duration}
                  />
                </div>
              ) : (
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  onChange={(event) => {
                    setInput(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                  placeholder="Ask L2..."
                  disabled={isProcessing}
                  className="h-[54px] min-h-[54px] max-h-40 w-full flex-1 resize-none self-center overflow-y-hidden border-0 bg-transparent px-6 py-[15px] text-[16px] shadow-none outline-none appearance-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-0"
                />
              )}
              <div className="mb-[3px] flex h-12 shrink-0 items-center gap-2 pr-2">
                <Button
                  type="button"
                  onClick={handleVoiceClick}
                  size="icon"
                  disabled={isProcessing}
                  variant={isRecording ? "default" : "ghost"}
                  className={cn(ICON_BUTTON, "h-10 w-10 transition-all duration-300 hover:scale-105", isRecording ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                >
                  {isProcessing ? (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  ) : isRecording ? (
                    <Square className="h-4 w-4 fill-current" />
                  ) : (
                    <Mic className="h-5 w-5 text-muted-foreground" />
                  )}
                  <span className="sr-only">
                    {isProcessing ? "Processing..." : isRecording ? "Stop Recording" : "Record voice"}
                  </span>
                </Button>
                <AnimatePresence>
                  {input.trim() && (
                    <motion.div
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Button
                        type="button"
                        size="icon"
                        className="h-12 w-12 rounded-full shadow-sm transition-all duration-300 hover:scale-105"
                        onClick={() => void send()}
                        disabled={isSending || isProcessing || isRecording}
                      >
                        {isSending ? <Loader2 className="size-5 animate-spin" /> : <ArrowUp className="size-6 stroke-[2.5px]" />}
                        <span className="sr-only">Send L2 message</span>
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>,
    portalContainer,
  );
}

function toolLabel(toolType: CoachToolType) {
  switch (toolType) {
    case "meaning":
      return "What did they say?";
    case "build_reply":
      return "Build reply";
    case "situation":
      return "Read the situation";
    case "draft":
      return "Improve draft";
    // Legacy labels remain for messages created before the simplified coach UI.
    case "next_move":
      return "Next move";
    case "check_draft":
      return "Check draft";
    case "repair":
      return "Repair";
    case "tone":
      return "Tone";
    case "review_summary":
      return "Explain review";
    case "retry_plan":
      return "Retry plan";
  }
}
