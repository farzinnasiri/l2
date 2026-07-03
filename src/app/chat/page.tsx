"use client";

import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from "react";
import { Send, Mic, ArrowUp, Loader2, Square, Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { useAuth } from "@/components/auth-context";
import { useOnboarding } from "@/components/onboarding-provider";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { LiveWaveform } from "@/components/LiveWaveform";
import { convertBlobToBase64 } from "@/lib/audio-utils";
import { transcribeAudioAction } from "@/app/transcribe-actions";
import { sendChatMessageToAI, translateTextAction, explainGrammarAction } from "@/app/chat-actions";
import { ChatMessage as ChatMessageType, ChatSession } from "@/types/chat";
import { CHAT_CONFIG } from "@/constants/chat-config";
import { ChatBubble } from "@/components/chat/chat-bubble";
import { useTTS } from "@/components/tts-context";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { chatMessageFromDoc, chatSessionFromDoc } from "@/lib/convex-mappers";

// =============================================================================
// Types
// =============================================================================

interface DisplayMessage {
    id: string;
    role: "user" | "ai";
    content: string;
    isError?: boolean;
    isLoading?: boolean;
}

// =============================================================================
// Component
// =============================================================================

export default function ChatPage() {
    const { language } = useLanguage();
    const langConfig = LANGUAGES[language];
    const { user } = useAuth();
    const { profile } = useOnboarding();

    // Session state
    const [session, setSession] = useState<ChatSession | null>(null);
    const [isLoadingSession, setIsLoadingSession] = useState(true);
    const [turnCount, setTurnCount] = useState(0);

    // Audio recording
    const {
        isRecording,
        startRecording,
        stopRecording,
        cancelRecording,
        audioStream,
        error: recordingError,
        duration
    } = useAudioRecorder();

    const [isProcessing, setIsProcessing] = useState(false);
    const [isSending, setIsSending] = useState(false);

    // Messages
    const [messages, setMessages] = useState<DisplayMessage[]>([]);
    const [input, setInput] = useState("");
    const bottomRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // TTS
    const { play: playTTS, stop: stopTTS, isPlaying: isTTSPlaying, currentText: currentTTSText } = useTTS();
    const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

    // Abort controller for cancelling requests
    const abortControllerRef = useRef<AbortController | null>(null);
    const isMountedRef = useRef(true);
    const recentSessionDoc = useQuery(api.chat.getMostRecentSession, user ? {} : "skip");
    const messageDocs = useQuery(
        api.chat.listMessages,
        session ? { sessionId: session.id as Id<"chatSessions"> } : "skip",
    );
    const createSession = useMutation(api.chat.createSession);
    const addMessage = useMutation(api.chat.addMessage);
    const incrementTurnCount = useMutation(api.chat.incrementTurnCount);

    // ==========================================================================
    // Session Initialization
    // ==========================================================================

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            // Cancel any pending request on unmount
            abortControllerRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        const initSession = async () => {
            if (!user?.uid) return;

            setIsLoadingSession(true);
            try {
                if (recentSessionDoc === undefined) return;
                let nextSession = recentSessionDoc ? chatSessionFromDoc(recentSessionDoc) : null;
                if (!nextSession) {
                    const created = await createSession();
                    if (!created) return;
                    nextSession = chatSessionFromDoc(created);
                }
                if (!isMountedRef.current) return;

                setSession(nextSession);
                setTurnCount(nextSession.turnCount);
            } catch (error) {
                console.error('Failed to initialize session:', error);
            } finally {
                if (isMountedRef.current) {
                    setIsLoadingSession(false);
                }
            }
        };

        initSession();
    }, [user?.uid, recentSessionDoc, createSession]);

    useEffect(() => {
        if (!messageDocs) return;
        const existingMessages = messageDocs.map(chatMessageFromDoc);
        setMessages(existingMessages.map((m: ChatMessageType) => ({
            id: m.id,
            role: m.role === 'user' ? 'user' : 'ai',
            content: m.content,
        })));
    }, [messageDocs]);

    // ==========================================================================
    // New Session
    // ==========================================================================

    const handleNewChat = async () => {
        if (!user?.uid) return;

        // Cancel any pending request
        abortControllerRef.current?.abort();

        setIsLoadingSession(true);
        try {
            const created = await createSession();
            if (!created) return;
            const newSession = chatSessionFromDoc(created);
            if (!isMountedRef.current) return;

            setSession(newSession);
            setMessages([]);
            setTurnCount(0);
        } catch (error) {
            console.error('Failed to create new session:', error);
        } finally {
            if (isMountedRef.current) {
                setIsLoadingSession(false);
            }
        }
    };

    // ==========================================================================
    // ChatBubble Action Handlers
    // ==========================================================================

    const handleSpeak = useCallback((text: string) => {
        playTTS(text);
    }, [playTTS]);

    const handleStopSpeak = useCallback(() => {
        stopTTS();
    }, [stopTTS]);

    const handleTranslate = useCallback(async (text: string): Promise<string> => {
        return await translateTextAction(text, langConfig.label);
    }, [langConfig.label]);

    const handleGrammar = useCallback(async (text: string): Promise<string> => {
        return await explainGrammarAction(text, langConfig.label);
    }, [langConfig.label]);

    // ==========================================================================
    // Send Message
    // ==========================================================================

    const handleSend = useCallback(async () => {
        const hasReachedLimit = turnCount >= CHAT_CONFIG.maxTurnsPerSession;
        if (!input.trim() || !user?.uid || !session || !profile || isSending || hasReachedLimit) return;

        const messageText = input.trim();
        setInput("");
        setIsSending(true);

        // Create temporary user message
        const tempUserId = `temp-user-${Date.now()}`;
        const tempAiId = `temp-ai-${Date.now()}`;

        setMessages(prev => [
            ...prev,
            { id: tempUserId, role: 'user', content: messageText },
            { id: tempAiId, role: 'ai', content: '', isLoading: true },
        ]);

        // Create new abort controller for this request
        abortControllerRef.current = new AbortController();

        try {
            const userMessageDoc = await addMessage({
                sessionId: session.id as Id<"chatSessions">,
                role: 'user',
                content: messageText,
            });
            if (!userMessageDoc) throw new Error("Failed to save user message");
            const userMessage = chatMessageFromDoc(userMessageDoc);

            const history: ChatMessageType[] = messages
                .filter((m) => !m.isLoading && !m.isError)
                .map((m) => ({
                    id: m.id,
                    role: m.role === "user" ? "user" : "assistant",
                    content: m.content,
                    createdAt: new Date(),
                }));

            const sanitizedProfile = {
                displayName: profile.displayName,
                birthYear: profile.birthYear,
                targetLanguage: profile.targetLanguage,
                proficiency: profile.proficiency,
                domains: profile.domains,
                persona: profile.persona,
                missions: profile.missions,
                onboardingStatus: profile.onboardingStatus,
            };

            const sanitizedHistory = history
                .map(m => ({
                    id: m.id,
                    role: m.role,
                    content: m.content,
                    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
                }));

            // Call AI (server action)
            const aiResponseText = await sendChatMessageToAI(
                messageText,
                sanitizedHistory,
                sanitizedProfile,
                language
            );

            const aiMessageDoc = await addMessage({
                sessionId: session.id as Id<"chatSessions">,
                role: 'assistant',
                content: aiResponseText,
            });
            if (!aiMessageDoc) throw new Error("Failed to save AI message");
            const aiMessage = chatMessageFromDoc(aiMessageDoc);

            // Check if we should update state
            if (!isMountedRef.current) return;

            // Replace temp messages with real ones
            setMessages(prev => prev.map(m => {
                if (m.id === tempUserId) {
                    return { ...m, id: userMessage.id };
                }
                if (m.id === tempAiId) {
                    return {
                        id: aiMessage.id,
                        role: 'ai' as const,
                        content: aiMessage.content,
                        isLoading: false,
                    };
                }
                return m;
            }));

            const newTurnCount = await incrementTurnCount({ sessionId: session.id as Id<"chatSessions"> });
            setTurnCount(newTurnCount);
        } catch (error) {
            console.error('Failed to send message:', error);

            if (!isMountedRef.current) return;

            // Show error state on the AI message
            setMessages(prev => prev.map(m => {
                if (m.id === tempAiId) {
                    return {
                        ...m,
                        content: 'Failed to get response. Please try again.',
                        isLoading: false,
                        isError: true,
                    };
                }
                return m;
            }));
        } finally {
            if (isMountedRef.current) {
                setIsSending(false);
            }
        }
    }, [input, user?.uid, session, profile, language, isSending, turnCount, messages, addMessage, incrementTurnCount]);

    // ==========================================================================
    // Voice Recording
    // ==========================================================================

    const handleVoiceClick = async () => {
        if (isRecording) {
            await handleStopRecording();
        } else if (!isProcessing) {
            await handleStartRecording();
        }
    };

    const handleStartRecording = async () => {
        try {
            await startRecording();
        } catch (error) {
            console.error('Failed to start recording:', error);
            alert('Failed to start recording. Please check microphone permissions.');
        }
    };

    const handleStopRecording = async () => {
        setIsProcessing(true);
        try {
            const audioBlob = await stopRecording();

            if (!audioBlob) {
                setIsProcessing(false);
                return;
            }

            const base64Audio = await convertBlobToBase64(audioBlob);
            const mimeType = audioBlob.type;

            const transcription = await transcribeAudioAction(
                base64Audio,
                mimeType,
                langConfig.label
            );

            setInput(prev => {
                const trimmed = prev.trim();
                if (!trimmed) return transcription;
                const needsSpace = !/[\s\.,!?;:]$/.test(trimmed);
                return trimmed + (needsSpace ? ' ' : '') + transcription;
            });
        } catch (error) {
            console.error('Transcription failed:', error);
            alert('Failed to transcribe audio. Please try again.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCancelRecording = () => {
        cancelRecording();
    };

    useEffect(() => {
        if (recordingError) {
            alert(recordingError);
        }
    }, [recordingError]);

    // Auto-scroll
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    // Keep textarea height stable across input/value/layout changes
    const resizeTextarea = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;

        const maxHeight = 200;
        el.style.height = "0px";
        const nextHeight = Math.min(el.scrollHeight, maxHeight);
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    }, []);

    useLayoutEffect(() => {
        resizeTextarea();
    }, [input, resizeTextarea]);

    useEffect(() => {
        const el = textareaRef.current;
        if (!el || typeof ResizeObserver === "undefined") return;

        const observer = new ResizeObserver(() => resizeTextarea());
        observer.observe(el);
        return () => observer.disconnect();
    }, [resizeTextarea]);

    // ==========================================================================
    // Render
    // ==========================================================================

    const maxTurns = CHAT_CONFIG.maxTurnsPerSession;
    const hasReachedLimit = turnCount >= maxTurns;

    return (
        <div className={`flex flex-col h-screen overflow-hidden bg-gradient-to-b ${langConfig.gradient}`}>
            {/* Header */}
            <header className="fixed top-0 left-0 right-0 px-6 py-4 flex items-center gap-4 bg-white/60 dark:bg-black/60 backdrop-blur-xl border-b border-white/20 dark:border-white/5 z-[100] transition-all duration-300">
                <div className="relative">
                    <div className="h-10 w-10 rounded-full bg-white dark:bg-black shadow-sm flex items-center justify-center border border-black/5 dark:border-white/10">
                        <span className="font-serif font-black text-xl tracking-tighter text-foreground">L<span className="text-xs align-top">2</span></span>
                    </div>
                    <div className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-black bg-green-500"></div>
                </div>
                <div className="flex flex-col flex-1">
                    <h1 className="text-base font-bold leading-none text-foreground">L2</h1>
                    <span className={`text-[10px] font-bold tracking-widest uppercase mt-0.5 ${langConfig.voiceColor}`}>
                        {langConfig.label}
                    </span>
                </div>

                {/* Turn Counter */}
                {!isLoadingSession && session && (
                    <div className={`px-3 py-1 rounded-full text-xs font-medium ${hasReachedLimit ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300' : 'bg-muted text-muted-foreground'}`}>
                        {turnCount}/{maxTurns}
                    </div>
                )}

                {/* New Chat Button */}
                <Button
                    onClick={handleNewChat}
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-full"
                    disabled={isLoadingSession}
                >
                    <Plus className="h-5 w-5" />
                    <span className="sr-only">New Chat</span>
                </Button>
            </header>

            {/* Chat Area */}
            <ScrollArea
                className="flex-1 w-full h-full relative z-0"
                style={{
                    WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 120px, black calc(100% - 250px), transparent calc(100% - 140px))',
                    maskImage: 'linear-gradient(to bottom, transparent, black 120px, black calc(100% - 250px), transparent calc(100% - 140px))'
                }}
            >
                <div className="flex flex-col gap-6 px-4 sm:px-6 min-h-0 max-w-2xl mx-auto pt-28 pb-64">
                    {/* Loading Session */}
                    {isLoadingSession && (
                        <div className="flex justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    )}

                    {/* Empty State */}
                    {!isLoadingSession && messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-16 text-center">
                            <div className="h-16 w-16 rounded-full bg-white dark:bg-black shadow-sm border border-black/5 dark:border-white/10 flex items-center justify-center mb-4">
                                <span className="font-serif font-black text-3xl tracking-tighter text-foreground">L<span className="text-lg align-top">2</span></span>
                            </div>
                            <h2 className="text-xl font-bold mb-2">Start a conversation</h2>
                            <p className="text-muted-foreground text-sm max-w-xs">
                                Type or speak in {langConfig.label} and I&apos;ll help you practice.
                            </p>
                        </div>
                    )}

                    {/* Messages */}
                    <AnimatePresence initial={false}>
                        {messages.map((msg) => (
                            <motion.div
                                key={msg.id}
                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.3, ease: "easeOut" }}
                                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                            >
                                <div className={`flex gap-3 max-w-[85%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>

                                    {/* Avatar (AI Only) */}
                                    {msg.role === "ai" && (
                                        <div className="shrink-0 mt-1">
                                            <div className="h-8 w-8 rounded-full bg-white dark:bg-black shadow-sm border border-black/5 dark:border-white/10 flex items-center justify-center">
                                                <span className="font-serif font-black text-base tracking-tighter text-foreground">L<span className="text-[8px] align-top">2</span></span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Message Bubble */}
                                    <ChatBubble
                                        content={msg.content}
                                        role={msg.role === "user" ? "user" : "ai"}
                                        isLoading={msg.isLoading}
                                        isError={msg.isError}
                                        onSpeak={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleSpeak : undefined}
                                        onStopSpeak={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleStopSpeak : undefined}
                                        onTranslate={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleTranslate : undefined}
                                        onGrammar={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleGrammar : undefined}
                                        isSpeaking={isTTSPlaying && currentTTSText === msg.content}
                                    />
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>

                    <div ref={bottomRef} className="h-4" />
                </div>
            </ScrollArea>

            {/* Input Area */}
            <div className="fixed bottom-32 left-0 right-0 px-4 z-[60] pointer-events-none">
                <div className="max-w-2xl mx-auto relative pointer-events-auto">
                    {/* Limit Reached Notification */}
                    {hasReachedLimit && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mb-3 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm text-center"
                        >
                            <span className="font-medium">Session limit reached.</span>{" "}
                            <button
                                onClick={handleNewChat}
                                className="underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-100 transition-colors"
                            >
                                Start a new chat
                            </button>{" "}
                            to continue practicing.
                        </motion.div>
                    )}
                    <div className={`relative flex items-end bg-white/90 dark:bg-black/90 backdrop-blur-2xl border border-black/10 dark:border-white/20 shadow-2xl rounded-[33px] min-h-[66px] py-1.5 transition-all hover:shadow-xl focus-within:shadow-xl focus-within:ring-2 ring-black/[0.02] dark:ring-white/[0.02] ${hasReachedLimit ? 'opacity-50 pointer-events-none' : ''}`}>
                        {isRecording && audioStream ? (
                            <div className="flex-1 px-4 h-[54px] flex items-center self-center">
                                <LiveWaveform
                                    audioStream={audioStream}
                                    onStop={handleStopRecording}
                                    onCancel={handleCancelRecording}
                                    duration={duration}
                                />
                            </div>
                        ) : (
                            <textarea
                                ref={textareaRef}
                                placeholder={`Type in ${langConfig.label}...`}
                                value={input}
                                onChange={(e) => {
                                    setInput(e.target.value);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSend();
                                    }
                                }}
                                disabled={isProcessing || isSending || isLoadingSession}
                                className="flex-1 bg-transparent dark:bg-transparent border-0 shadow-none outline-none focus-visible:outline-none focus-visible:ring-0 appearance-none min-h-[54px] max-h-[200px] py-[15px] px-6 text-[16px] placeholder:text-muted-foreground/60 resize-none overflow-y-hidden w-full self-center"
                            />
                        )}

                        {/* Actions Group */}
                        <div className="flex items-center gap-2 h-12 mb-[3px] pr-2 shrink-0">
                            {/* Mic button */}
                            <Button
                                onClick={handleVoiceClick}
                                size="icon"
                                disabled={isProcessing || isSending}
                                variant={isRecording ? "default" : "ghost"}
                                className={`rounded-full h-10 w-10 transition-all duration-300 hover:scale-105 ${isRecording
                                    ? langConfig.primaryColor
                                    : 'hover:bg-muted'
                                    }`}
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

                            {/* Send button */}
                            <AnimatePresence>
                                {input.trim() && (
                                    <motion.div
                                        initial={{ scale: 0, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0, opacity: 0 }}
                                        transition={{ duration: 0.15 }}
                                    >
                                        <Button
                                            onClick={handleSend}
                                            size="icon"
                                            disabled={isProcessing || isRecording || isSending}
                                            className={`rounded-full h-12 w-12 shadow-sm transition-all duration-300 hover:scale-105 ${langConfig.primaryColor}`}
                                        >
                                            {isSending ? (
                                                <Loader2 className="h-5 w-5 animate-spin" />
                                            ) : (
                                                <ArrowUp className="h-6 w-6 stroke-[2.5px]" />
                                            )}
                                            <span className="sr-only">Send</span>
                                        </Button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
