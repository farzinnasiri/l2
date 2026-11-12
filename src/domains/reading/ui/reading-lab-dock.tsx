"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Compass, Quote, X } from "lucide-react";
import { useState } from "react";
import { useMutation } from "convex/react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { api } from "../../../../convex/_generated/api";
import { AdaptiveProductionDock } from "@/domains/coaching/ui/adaptive-production-dock";
import { CoachMessageBubble } from "@/domains/coaching/ui/coach-message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import type { ProductionDraftTemplate } from "@/domains/coaching/production-assistance";
import type { ReadingSelection, SelectedReadingPassage } from "@/domains/reading/model";
import type { L2Expression } from "@/platform/sensory/model";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { ReadingLabSession } from "@/domains/reading/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { captureReadingLabInteraction } from "@/domains/reading/client/reading-lab-observability";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

type ReadingLabConversationMessage = {
  id: string;
  renderKey?: string;
  role: "user" | "ai";
  content: string;
  isLoading?: boolean;
  isError?: boolean;
};

type DraftSelection = { start: number; end: number };

export function ReadingLabDock({
  learningProfileId,
  session,
  messages,
  selectedPassage,
  currentDraft,
  disabled,
  expression,
  activeTemplate,
  speakingText,
  isSpeaking,
  onSpeak,
  onStopSpeak,
  onTranslate,
  onTextSelection,
  onClearSelectedPassage,
  onReplaceDraft,
  onQuickAction,
  onActiveTemplateChange,
  onSendBlockedChange,
}: {
  learningProfileId: Id<"learningProfiles">;
  session: ReadingLabSession;
  messages: ReadingLabConversationMessage[];
  selectedPassage: SelectedReadingPassage | null;
  currentDraft: string;
  disabled: boolean;
  expression: L2Expression;
  activeTemplate: ProductionDraftTemplate | null;
  speakingText: string | null;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
  onTranslate: (text: string) => Promise<string>;
  onTextSelection: (selection: ReadingSelection) => void;
  onClearSelectedPassage: () => void;
  onReplaceDraft: (text: string, selection?: DraftSelection) => void;
  onQuickAction: (prompt: string) => void;
  onActiveTemplateChange: (template: ProductionDraftTemplate | null) => void;
  onSendBlockedChange: (blocked: boolean) => void;
}) {
  const { playSound } = useSoundEffects();
  const startReading = useMutation(api.domains.reading.lab_interface.startReading);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [closeOrientationKey, setCloseOrientationKey] = useState<string | null>(null);
  const readingTitle = session.title ?? "Reading";
  const loadingMessage = [...messages].reverse().find((message) => message.isLoading);
  const conversationContext = selectedPassage?.context
    ? `Reading: ${readingTitle}\nSelected passage: ${selectedPassage.context}`
    : `Reading: ${readingTitle}`;

  return (
    <AdaptiveProductionDock
      learningProfileId={learningProfileId}
      surface="reading_lab"
      expression={expression}
      conversationContext={conversationContext}
      draft={currentDraft}
      isWaiting={false}
      disabled={disabled}
      activeTemplate={activeTemplate}
      onReplaceDraft={onReplaceDraft}
      onActiveTemplateChange={onActiveTemplateChange}
      onSendBlockedChange={onSendBlockedChange}
      conversationCue={messages.length > 0 ? "Continue with L2" : "Ask L2 about this reading"}
      showNextStepAction={false}
      showCheckAction={Boolean(currentDraft.trim())}
      panelClassName="max-h-[min(40dvh,20rem)] overflow-hidden p-0 sm:p-0"
      conversationAction={{
        openRequestKey: selectedPassage
          ? `${session._id}:${selectedPassage.text}:${selectedPassage.context}`
          : loadingMessage?.renderKey ?? loadingMessage?.id ?? null,
        panel: (
          <ReadingLabConversation
            messages={messages}
            selectedPassage={selectedPassage}
            onClearSelectedPassage={onClearSelectedPassage}
            speakingText={speakingText}
            isSpeaking={isSpeaking}
            onSpeak={onSpeak}
            onStopSpeak={onStopSpeak}
            onTranslate={onTranslate}
            onTextSelection={onTextSelection}
            suggestionsDisabled={disabled}
            onChooseSuggestion={(suggestion) => {
              captureReadingLabInteraction(session._id, "quick_action", {
                "quick_action.prompt": suggestion,
              });
              onQuickAction(suggestion);
            }}
          />
        ),
      }}
      additionalAction={session.orientation ? {
        label: "Before you read",
        icon: Compass,
        loading: false,
        openRequestKey: !session.startedReadingAt ? String(session._id) : null,
        closeRequestKey: closeOrientationKey,
        onOpen: () => captureReadingLabInteraction(session._id, "orientation_open"),
        panel: (
          <div className="px-4 py-5 sm:px-6 sm:py-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-primary">
              <BookOpen className="size-4" /> Before you read
            </div>
            <p className="mt-3 text-lg font-semibold leading-7 text-foreground">
              {session.orientation.targetLanguage}
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {session.orientation.english}
            </p>
            {!session.startedReadingAt && (
              <div className="mt-5">
                <Button
                  type="button"
                  className="rounded-full px-6"
                  disabled={starting}
                  onClick={async () => {
                    if (starting) return;
                    setStarting(true);
                    setStartError(null);
                    try {
                      await startReading({ id: session._id });
                      playSound("navigation.forward");
                      setCloseOrientationKey(`${session._id}:${Date.now()}`);
                    } catch (error) {
                      playSound("notification.warning");
                      setStartError(error instanceof Error ? error.message : "Could not start this reading.");
                    } finally {
                      setStarting(false);
                    }
                  }}
                >
                  Start reading
                </Button>
                {startError && <p className="mt-2 text-sm text-destructive">{startError}</p>}
              </div>
            )}
          </div>
        ),
      } : undefined}
    />
  );
}

function ReadingLabConversation({
  messages,
  selectedPassage,
  onClearSelectedPassage,
  speakingText,
  isSpeaking,
  onSpeak,
  onStopSpeak,
  onTranslate,
  onTextSelection,
  onChooseSuggestion,
  suggestionsDisabled,
}: {
  messages: ReadingLabConversationMessage[];
  selectedPassage: SelectedReadingPassage | null;
  onClearSelectedPassage: () => void;
  speakingText: string | null;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
  onTranslate: (text: string) => Promise<string>;
  onTextSelection: (selection: ReadingSelection) => void;
  onChooseSuggestion: (suggestion: string) => void;
  suggestionsDisabled: boolean;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="flex h-[min(40dvh,20rem)] min-h-0 flex-col" aria-live="polite">
      <div className="shrink-0 border-b border-border/55 bg-muted/20">
        <AnimatePresence initial={false}>
          {selectedPassage && (
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(-4px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(-3px)" }}
            transition={{ duration: reduceMotion ? 0.08 : 0.18, ease: MOTION_EASE_OUT }}
            className="flex items-center gap-2 border-b border-border/45 bg-muted/30 px-3 py-2.5 sm:px-4"
          >
            <Quote className="size-3.5 shrink-0 text-primary/70" aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground">
              {selectedPassage.text}
            </p>
            <button
              type="button"
              onClick={onClearSelectedPassage}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-[color,background-color,transform] duration-[160ms] ease-[var(--ease-out-quint)] hover:bg-muted hover:text-foreground active:scale-[0.96]"
              aria-label="Clear selected passage"
            >
              <X className="size-3.5" />
            </button>
          </motion.div>
          )}
        </AnimatePresence>
        <div className="flex gap-2 overflow-x-auto px-3 py-2.5 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden">
          {[
            "Explain this",
            "Say it more simply",
            "What happened here?",
          ].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={suggestionsDisabled}
              onClick={() => onChooseSuggestion(suggestion)}
              className="shrink-0 rounded-full border border-border/65 bg-background/75 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-45"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {messages.length === 0 ? (
          <div className="grid h-full place-items-center px-5 text-center">
            <div className="max-w-sm">
              <p className="text-sm font-semibold text-foreground">Talk through the reading</p>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Ask about a phrase, an idea, or tell L2 what you think.
              </p>
            </div>
          </div>
        ) : (
          <MessageScrollerProvider autoScroll defaultScrollPosition="end" scrollEdgeThreshold={24}>
            <MessageScroller>
              <MessageScrollerViewport className="px-3 py-3 [scrollbar-gutter:stable] sm:px-4 sm:py-4">
                <MessageScrollerContent className="gap-3 before:block before:min-h-0 before:flex-1 before:content-['']">
                  <AnimatePresence initial={false}>
                    {messages.map((message, index) => {
                      const isUser = message.role === "user";
                      return (
                        <MessageScrollerItem
                          key={message.renderKey ?? message.id}
                          messageId={message.id}
                          scrollAnchor={index === messages.length - 1}
                        >
                          <motion.div
                            layout="position"
                            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(5px) scale(0.98)" }}
                            animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: reduceMotion ? 0.08 : 0.2, ease: MOTION_EASE_OUT }}
                            className={cn("flex", isUser ? "justify-end" : "justify-start")}
                          >
                            <div className="max-w-[85%]">
                              <CoachMessageBubble
                                content={message.content}
                                role={message.role}
                                isLoading={message.isLoading}
                                isError={message.isError}
                                onSpeak={!isUser && !message.isLoading && !message.isError ? onSpeak : undefined}
                                onStopSpeak={!isUser && !message.isLoading && !message.isError ? onStopSpeak : undefined}
                                onTranslate={!isUser && !message.isLoading && !message.isError ? onTranslate : undefined}
                                isSpeaking={!isUser && isSpeaking && speakingText === message.content}
                                onTextSelection={!message.isLoading && !message.isError ? onTextSelection : undefined}
                              />
                            </div>
                          </motion.div>
                        </MessageScrollerItem>
                      );
                    })}
                  </AnimatePresence>
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton
                variant="ghost"
                size="icon-xs"
                style={{ bottom: 4 }}
                className="opacity-55 shadow-none hover:opacity-100"
              />
            </MessageScroller>
          </MessageScrollerProvider>
        )}
      </div>
    </div>
  );
}
