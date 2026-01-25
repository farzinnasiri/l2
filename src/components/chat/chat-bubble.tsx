"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, VolumeX, Languages, BookOpen, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// =============================================================================
// Types
// =============================================================================

export interface ChatBubbleProps {
    /** Message content */
    content: string;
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
    /** Callback for grammar explanation - returns grammar info */
    onGrammar?: (text: string) => Promise<string>;
    /** Whether speaking is currently active for this message */
    isSpeaking?: boolean;
    /** Custom className */
    className?: string;
}

type ExpandedPanel = "translate" | "grammar" | null;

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
            className={cn(
                // Base: 44x44px touch target with centered 16px icon
                "relative flex items-center justify-center",
                "w-11 h-11 rounded-full",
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
// Result Panel Component
// =============================================================================

interface ResultPanelProps {
    content: string;
    isLoading: boolean;
}

function ResultPanel({ content, isLoading }: ResultPanelProps) {
    return (
        <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
        >
            <div className="pt-3 mt-3 border-t border-border/50">
                <div className="px-3 py-2.5 rounded-lg bg-muted dark:bg-secondary/50 text-sm leading-relaxed">
                    {isLoading ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Loading...</span>
                        </div>
                    ) : (
                        <span className="text-foreground">{content}</span>
                    )}
                </div>
            </div>
        </motion.div>
    );
}

// =============================================================================
// Main Component
// =============================================================================

export function ChatBubble({
    content,
    role,
    timestamp,
    isLoading: isMessageLoading,
    isError,
    onSpeak,
    onStopSpeak,
    onTranslate,
    onGrammar,
    isSpeaking,
    className,
}: ChatBubbleProps) {
    // Expansion state
    const [expandedPanel, setExpandedPanel] = useState<ExpandedPanel>(null);
    const [translationResult, setTranslationResult] = useState<string>("");
    const [grammarResult, setGrammarResult] = useState<string>("");
    const [isTranslating, setIsTranslating] = useState(false);
    const [isGrammarLoading, setIsGrammarLoading] = useState(false);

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
        if (!translationResult && onTranslate) {
            setIsTranslating(true);
            try {
                const result = await onTranslate(content);
                setTranslationResult(result);
            } catch (error) {
                setTranslationResult("Translation failed. Please try again.");
            } finally {
                setIsTranslating(false);
            }
        }
    }, [expandedPanel, translationResult, onTranslate, content]);

    const handleGrammar = useCallback(async () => {
        if (expandedPanel === "grammar") {
            setExpandedPanel(null);
            return;
        }

        setExpandedPanel("grammar");

        // Only fetch if we don't have cached result
        if (!grammarResult && onGrammar) {
            setIsGrammarLoading(true);
            try {
                const result = await onGrammar(content);
                setGrammarResult(result);
            } catch (error) {
                setGrammarResult("Failed to load grammar info. Please try again.");
            } finally {
                setIsGrammarLoading(false);
            }
        }
    }, [expandedPanel, grammarResult, onGrammar, content]);

    // Determine bubble styling based on role and state
    const bubbleStyles = cn(
        "flex flex-col px-5 py-4 shadow-sm",
        role === "user"
            ? "bg-white/90 dark:bg-card/90 backdrop-blur-md text-foreground rounded-[24px] rounded-br-[4px] border border-white/50 dark:border-white/10"
            : isError
                ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 rounded-[24px] rounded-tl-[4px] border border-red-200 dark:border-red-900"
                : "bg-white dark:bg-card text-foreground rounded-[24px] rounded-tl-[4px] border border-black/5 dark:border-white/10",
        className
    );

    // Show footer only for AI messages that aren't loading/error
    const showFooter = role === "ai" && !isMessageLoading && !isError;

    return (
        <div className={bubbleStyles}>
            {/* Message Content */}
            {isMessageLoading ? (
                <div className="flex items-center gap-1 h-6">
                    <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce"></span>
                </div>
            ) : (
                <div className="text-[15px] leading-relaxed whitespace-pre-wrap">
                    {content}
                </div>
            )}

            {/* Utility Footer */}
            {showFooter && (
                <div className="flex items-center justify-between pt-3 -mx-1">
                    {/* Action Icons (Left) */}
                    <div className="flex items-center -ml-2">
                        {onSpeak && (
                            <ActionButton
                                icon={isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                                label={isSpeaking ? "Stop" : "Listen"}
                                isActive={isSpeaking}
                                onClick={handleSpeak}
                            />
                        )}
                        {onTranslate && (
                            <ActionButton
                                icon={<Languages className="h-4 w-4" />}
                                label="Translate"
                                isActive={expandedPanel === "translate"}
                                isLoading={isTranslating}
                                onClick={handleTranslate}
                            />
                        )}
                        {onGrammar && (
                            <ActionButton
                                icon={<BookOpen className="h-4 w-4" />}
                                label="Grammar"
                                isActive={expandedPanel === "grammar"}
                                isLoading={isGrammarLoading}
                                onClick={handleGrammar}
                            />
                        )}
                    </div>

                    {/* Timestamp (Right) */}
                    {formattedTime && (
                        <span className="text-[11px] text-muted-foreground pr-1">
                            {formattedTime}
                        </span>
                    )}
                </div>
            )}

            {/* Accordion Result Panel */}
            <AnimatePresence>
                {expandedPanel === "translate" && (
                    <ResultPanel
                        content={translationResult}
                        isLoading={isTranslating}
                    />
                )}
                {expandedPanel === "grammar" && (
                    <ResultPanel
                        content={grammarResult}
                        isLoading={isGrammarLoading}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
