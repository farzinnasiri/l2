"use client";

import React, { useState, useCallback, useLayoutEffect, useRef, type ReactNode } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Volume2, VolumeX, Languages, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { TTSPlayButton } from "@/platform/audio/tts-play-button";
import type { ReadingSelection } from "@/domains/reading/model";
import { MessageMarkdown } from "@/components/ui/message-markdown";
import { showSelectionHighlight } from "@/domains/reading/ui/selection-highlight";
import type { CoachMessageImage } from "@/domains/coaching/model";
import { ConversationImageGrid } from "@/domains/coaching/ui/conversation-images";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const MAX_SELECTION_CONTEXT_CHARACTERS = 1600;

function boundedSelectionContext(context: string, selectedText: string) {
    const value = context.trim();
    if (value.length <= MAX_SELECTION_CONTEXT_CHARACTERS) return value;

    const selectedIndex = value.lastIndexOf(selectedText);
    if (selectedIndex < 0) return value.slice(0, MAX_SELECTION_CONTEXT_CHARACTERS);
    const excerptLength = MAX_SELECTION_CONTEXT_CHARACTERS - 2;
    const start = Math.max(0, Math.min(
        selectedIndex - Math.floor((excerptLength - selectedText.length) / 2),
        value.length - excerptLength,
    ));
    return `…${value.slice(start, start + excerptLength)}…`;
}

// =============================================================================
// Types
// =============================================================================

export interface CoachMessageBubbleProps {
    /** Message content */
    content: string;
    images?: CoachMessageImage[];
    /** Message role */
    role: "user" | "ai";
    /** Optional timestamp */
    timestamp?: Date;
    /** Loading state (typing indicator) */
    isLoading?: boolean;
    /** Error state */
    isError?: boolean;
    /** Callback for TTS playback - plays if not playing, ignored if playing */
    onSpeak?: (text: string) => void;
    /** Callback to stop TTS playback */
    onStopSpeak?: () => void;
    /** Callback for translation - returns translated text */
    onTranslate?: (text: string) => Promise<string>;
    /** Precomputed translation, used when a backend already generated it */
    translation?: string;
    /** Opens L2 with this message as the teaching focus */
    onExplainWithCoach?: (text: string) => void;
    /** Optional compact label rendered above the message body */
    speakerLabel?: string;
    /** Whether speaking is currently active for this message */
    isSpeaking?: boolean;
    /** Uses the shared reading playback speed selector. */
    ttsSpeedControls?: boolean;
    /** Called when text inside this bubble is selected */
    onTextSelection?: (selection: ReadingSelection) => void;
    /** Bounded conversational material used to interpret a selected span. */
    selectionContext?: string;
    /** Custom className */
    className?: string;
}

type ExpandedPanel = "translate" | null;

// =============================================================================
// Action Button Component
// =============================================================================

interface ActionButtonProps {
    icon: React.ReactNode;
    label: string;
    isActive?: boolean;
    isLoading?: boolean;
    onClick: () => void;
}

function ActionButton({ icon, label, isActive, isLoading, onClick }: ActionButtonProps) {
    return (
        <button
            onClick={onClick}
            aria-label={label}
            title={label}
            className={cn(
                // 32px visual button; the ::after keeps a 44px touch target without adding height.
                "relative flex size-8 items-center justify-center rounded-full outline-none",
                "after:absolute after:-inset-1.5 after:content-['']",
                "focus-visible:ring-2 focus-visible:ring-ring/60",
                "transition-colors duration-200",
                // Icon color states
                isActive || isLoading
                    ? "text-primary"
                    : "text-muted-foreground hover:text-primary"
            )}
        >
            {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
                icon
            )}
        </button>
    );
}

// =============================================================================
// Translation
// =============================================================================

/**
 * The English sits directly under the original as one language block, in quieter type. It wraps to
 * the width the original already gave the bubble (width 0, min-width 100%), so it never widens it.
 */
function InlineTranslation({ content, failed }: { content: string; failed: boolean }) {
    const reduceMotion = useReducedMotion();
    return (
        <motion.p
            lang={failed ? undefined : "en"}
            aria-live="polite"
            initial={{ opacity: 0, y: reduceMotion ? 0 : -2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: MOTION_EASE_OUT }}
            style={{ width: 0, minWidth: "100%" }}
            className="mt-1.5 text-[14px] leading-snug text-muted-foreground"
        >
            {content}
        </motion.p>
    );
}

// =============================================================================
// Main Component
// =============================================================================

export function CoachMessageBubble({
    content,
    images = [],
    role,
    timestamp,
    isLoading: isMessageLoading,
    isError,
    onSpeak,
    onStopSpeak,
    onTranslate,
    translation,
    onExplainWithCoach,
    speakerLabel,
    isSpeaking,
    ttsSpeedControls = false,
    onTextSelection,
    selectionContext,
    className,
}: CoachMessageBubbleProps) {
    // Expansion state
    const [expandedPanel, setExpandedPanel] = useState<ExpandedPanel>(null);
    const [translationResult, setTranslationResult] = useState<string>("");
    const [translationFailed, setTranslationFailed] = useState(false);
    const [isTranslating, setIsTranslating] = useState(false);
    const contentRef = useRef<HTMLDivElement>(null);

    // Format timestamp
    const formattedTime = timestamp
        ? timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : null;

    // Handlers
    const handleSpeak = useCallback(() => {
        // If currently speaking, stop; otherwise play
        if (isSpeaking) {
            onStopSpeak?.();
        } else {
            onSpeak?.(content);
        }
    }, [content, onSpeak, onStopSpeak, isSpeaking]);

    const handleTranslate = useCallback(async () => {
        if (expandedPanel === "translate") {
            setExpandedPanel(null);
            return;
        }

        setExpandedPanel("translate");

        // Only fetch if we don't have cached result
        if (!translationResult && translation) {
            setTranslationResult(translation);
            return;
        }

        if (!translationResult && onTranslate) {
            setIsTranslating(true);
            try {
                setTranslationFailed(false);
                setTranslationResult(await onTranslate(content));
            } catch {
                // Not cached, so the next tap retries.
                setTranslationFailed(true);
            } finally {
                setIsTranslating(false);
            }
        }
    }, [expandedPanel, translationResult, translation, onTranslate, content]);

    const handleTextSelection = useCallback(() => {
        if (!onTextSelection) return;

        window.setTimeout(() => {
            const browserSelection = window.getSelection();
            if (!browserSelection || browserSelection.isCollapsed || !contentRef.current) return;
            const selectedText = browserSelection.toString().trim().replace(/\s+/g, " ");
            if (!selectedText || selectedText.length > 300 || selectedText.split(/\s+/).filter(Boolean).length > 24) return;

            const range = browserSelection.getRangeAt(0);
            if (!contentRef.current.contains(range.commonAncestorContainer)) return;
            const rect = range.getBoundingClientRect();
            showSelectionHighlight(range);
            onTextSelection({
                text: selectedText,
                context: boundedSelectionContext(selectionContext || content, selectedText),
                position: {
                    x: rect.left + rect.width / 2,
                    top: rect.top,
                    bottom: rect.bottom,
                },
            });
        }, 0);
    }, [content, onTextSelection, selectionContext]);

    // Determine bubble styling based on role and state
    const bubbleStyles = cn(
        "flex flex-col px-5 py-4 shadow-sm",
        role === "user"
            ? "bg-white/90 dark:bg-card/90 backdrop-blur-md text-foreground rounded-[24px] rounded-br-[4px] border border-white/50 dark:border-white/10"
            : isError
                ? "bg-destructive/8 text-destructive rounded-[24px] rounded-tl-[4px] border border-destructive/25"
                : "bg-white dark:bg-card text-foreground rounded-[24px] rounded-tl-[4px] border border-black/5 dark:border-white/10",
        className
    );

    // Show footer only for AI messages that aren't loading/error
    const showFooter = role === "ai" && !isMessageLoading && !isError;

    return (
        <motion.div
            layout="position"
            transition={{ layout: { duration: 0.22, ease: MOTION_EASE_OUT } }}
            className={bubbleStyles}
        >
          {/* The bubble's height follows its content: typing dots grow into the reply instead of jumping in one frame. */}
          <MeasuredHeight>
            {/* Message Content */}
            {/* Typing dots and the reply share one grid cell and cross-fade in place. (popLayout pinned the
                exiting dots with an offset measured against the whole list, briefly growing it by a screen.) */}
            <div className="grid [&>*]:[grid-area:1/1]">
            <AnimatePresence initial={false}>
              {isMessageLoading ? (
                <motion.div
                    key="typing"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    className="flex min-h-8 items-center gap-1 pr-2 text-muted-foreground"
                    role="status"
                >
                    <span className="sr-only">L2 is replying</span>
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-foreground/40 animate-bounce [animation-delay:-0.3s]" />
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-foreground/40 animate-bounce [animation-delay:-0.15s]" />
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-foreground/40 animate-bounce" />
                </motion.div>
              ) : (
                <motion.div
                    key="message"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
                >
                    <ConversationImageGrid images={images} />
                    {speakerLabel && (
                        <div className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            {speakerLabel}
                        </div>
                    )}
                    <div
                        ref={contentRef}
                        onPointerUp={handleTextSelection}
                        className="text-[15px] leading-relaxed"
                    >
                        {role === "ai" ? (
                            <MessageMarkdown>{content}</MessageMarkdown>
                        ) : (
                            <span className="whitespace-pre-wrap">{content}</span>
                        )}
                    </div>
                    <AnimatePresence initial={false}>
                        {expandedPanel === "translate" && !isTranslating && (translationResult || translationFailed) && (
                            <InlineTranslation
                                key="translation"
                                failed={!translationResult}
                                content={translationResult || "Couldn't translate this. Tap translate to try again."}
                            />
                        )}
                    </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
            </div>

            {/* Utility Footer */}
            {showFooter && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: 0.08 }} className="-mb-1.5 flex items-center justify-between gap-3 pt-1.5">
                    {/* Action Icons (Left) */}
                    <div className="-ml-1.5 flex items-center gap-1">
                        {onSpeak && (ttsSpeedControls ? (
                            <TTSPlayButton
                                text={content}
                                speedControls
                                className="size-8 bg-transparent hover:bg-transparent"
                            />
                        ) : (
                            <ActionButton
                                icon={isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                                label={isSpeaking ? "Stop" : "Listen"}
                                isActive={isSpeaking}
                                onClick={handleSpeak}
                            />
                        ))}
                        {onTranslate && (
                            <ActionButton
                                icon={<Languages className="h-4 w-4" />}
                                label="Translate"
                                isActive={expandedPanel === "translate"}
                                isLoading={isTranslating}
                                onClick={handleTranslate}
                            />
                        )}
                    </div>

                    <div className="flex items-center">
                        {formattedTime && (
                            <span className="pr-1 text-[11px] text-muted-foreground">
                                {formattedTime}
                            </span>
                        )}
                        {onExplainWithCoach && (
                            <ActionButton
                                icon={<Sparkles className="h-4 w-4" />}
                                label="Explain with L2"
                                onClick={() => onExplainWithCoach(content)}
                            />
                        )}
                    </div>
                </motion.div>
            )}

          </MeasuredHeight>
        </motion.div>
    );
}

/**
 * Animates its own height to match its content. Without it, a bubble swaps from the typing pill to
 * full text plus footer in one frame, and every message below and the scroll position jump with it.
 */
function MeasuredHeight({ children }: { children: ReactNode }) {
    const reduceMotion = useReducedMotion();
    const innerRef = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState<number | "auto">("auto");
    useLayoutEffect(() => {
        const inner = innerRef.current;
        if (!inner || typeof ResizeObserver === "undefined") return;
        const measure = () => setHeight(inner.offsetHeight);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(inner);
        return () => observer.disconnect();
    }, []);
    return (
        <motion.div
            initial={false}
            animate={{ height }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: MOTION_EASE_OUT }}
            style={{ overflowX: "visible", overflowY: "clip" }}
        >
            <div ref={innerRef} className="flex flex-col">{children}</div>
        </motion.div>
    );
}
