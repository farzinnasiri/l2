"use client";

import React, { useState, useRef, useEffect } from "react";
import { Send, Mic, Volume2, ArrowUp, Loader2, Square } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { LiveWaveform } from "@/components/LiveWaveform";
import { convertBlobToBase64 } from "@/lib/audio-utils";
import { transcribeAudioAction } from "@/app/transcribe-actions";

interface Message {
    id: string;
    role: "user" | "ai";
    content: React.ReactNode;
    type?: "text" | "pronunciation";
}

export default function ChatPage() {
    const { language } = useLanguage();
    const langConfig = LANGUAGES[language];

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

    // Initial mock state
    const [messages, setMessages] = useState<Message[]>([
        {
            id: "1",
            role: "ai",
            content: "Buongiorno! Ready to continue our lesson? Today let's focus on greetings.",
        }
    ]);
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    const handleSend = () => {
        if (!input.trim()) return;

        const userMsg: Message = {
            id: Date.now().toString(),
            role: "user",
            content: input,
        };

        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setIsTyping(true);

        // Simulate AI response logic
        setTimeout(() => {
            // Simple mock logic for demonstration
            let responseContent: React.ReactNode = "This is a placeholder response.";

            if (input.toLowerCase().includes("hello") || input.toLowerCase().includes("ciao")) {
                responseContent = (
                    <div className="flex flex-col gap-2">
                        <p>To say "Hello" informally, you simply say:</p>
                        <div className="flex items-center gap-3 mt-1">
                            <button className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                <Volume2 className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                            </button>
                            <div>
                                <p className="text-xl font-serif">Ciao</p>
                                <p className="text-[10px] tracking-widest uppercase text-muted-foreground font-medium">
                                    {langConfig.label} • INFORMAL
                                </p>
                            </div>
                        </div>
                        <p className="text-sm italic text-muted-foreground mt-1">Try using it in a sentence!</p>
                    </div>
                );
            }

            const aiMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: "ai",
                content: responseContent,
            };
            setMessages((prev) => [...prev, aiMsg]);
            setIsTyping(false);
        }, 1500);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            handleSend();
        }
    };

    // Voice recording handlers
    const handleVoiceClick = async () => {
        if (isRecording) {
            // Stop recording and process
            await handleStopRecording();
        } else if (!isProcessing) {
            // Start recording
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

            // Convert to base64
            const base64Audio = await convertBlobToBase64(audioBlob);
            const mimeType = audioBlob.type;

            // Transcribe via Gemini
            const transcription = await transcribeAudioAction(
                base64Audio,
                mimeType,
                langConfig.label
            );

            // Append transcription with smart spacing
            setInput(prev => {
                const trimmed = prev.trim();
                if (!trimmed) return transcription;
                // Add space if previous text doesn't end with whitespace or punctuation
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

    // Show error alert if recording error occurs
    useEffect(() => {
        if (recordingError) {
            alert(recordingError);
        }
    }, [recordingError]);

    // Auto-scroll
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);

    return (
        <div className={`flex flex-col h-screen overflow-hidden bg-gradient-to-b ${langConfig.gradient}`}>
            {/* Header - Fixed to top with high z-index and blur */}
            <header className="fixed top-0 left-0 right-0 px-6 py-4 flex items-center gap-4 bg-white/60 dark:bg-black/60 backdrop-blur-xl border-b border-white/20 dark:border-white/5 z-[100] transition-all duration-300">
                <div className="relative">
                    <div className="h-10 w-10 rounded-full bg-white dark:bg-black shadow-sm flex items-center justify-center border border-black/5 dark:border-white/10">
                        {/* Logo / Better Font */}
                        <span className="font-serif font-black text-xl tracking-tighter text-foreground">L<span className="text-xs align-top">2</span></span>
                    </div>
                    <div className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-black bg-green-500"></div>
                </div>
                <div className="flex flex-col">
                    <h1 className="text-base font-bold leading-none text-foreground">L2</h1>
                    <span className={`text-[10px] font-bold tracking-widest uppercase mt-0.5 ${langConfig.voiceColor}`}>
                        {langConfig.label}
                    </span>
                </div>
            </header>

            {/* Chat Area - Full height with padding for header and footer */}
            <ScrollArea
                className="flex-1 w-full h-full relative z-0"
                style={{
                    WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 120px, black calc(100% - 250px), transparent calc(100% - 140px))',
                    maskImage: 'linear-gradient(to bottom, transparent, black 120px, black calc(100% - 250px), transparent calc(100% - 140px))'
                }}
            >
                <div className="flex flex-col gap-6 px-4 sm:px-6 min-h-0 max-w-2xl mx-auto pt-28 pb-64"> {/* pt-28 (Header) pb-64 ensures last message clears the mask */}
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
                                    <div
                                        className={`px-5 py-4 shadow-sm ${msg.role === "user"
                                            ? "bg-white/90 dark:bg-card/90 backdrop-blur-md text-foreground rounded-[24px] rounded-br-[4px] border border-white/50 dark:border-white/10"
                                            : "bg-white dark:bg-card text-foreground rounded-[24px] rounded-tl-[4px] border border-black/5 dark:border-white/10"
                                            }`}
                                    >
                                        <div className="text-[15px] leading-relaxed">
                                            {msg.content}
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>

                    {/* Typing Indicator */}
                    {isTyping && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex justify-start"
                        >
                            <div className="flex gap-3">
                                {/* Fixed AI Avatar in typing indicator */}
                                <div className="shrink-0 mt-1">
                                    <div className="h-8 w-8 rounded-full bg-white dark:bg-black shadow-sm border border-black/5 dark:border-white/10 flex items-center justify-center">
                                        <span className="font-serif font-black text-base tracking-tighter text-foreground">L<span className="text-[8px] align-top">2</span></span>
                                    </div>
                                </div>
                                <div className="bg-white/50 dark:bg-white/5 backdrop-blur-sm px-4 py-3 rounded-[20px] rounded-tl-[4px] flex items-center gap-1 h-12 border border-black/5 dark:border-white/5">
                                    <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                                    <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                                    <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce"></span>
                                </div>
                            </div>
                        </motion.div>
                    )}
                    <div ref={bottomRef} className="h-4" />
                </div>
            </ScrollArea>

            {/* Input Area - Fixed Position above bottom dock */}
            <div className="fixed bottom-32 left-0 right-0 px-4 z-[60] pointer-events-none">
                <div className="max-w-2xl mx-auto relative pointer-events-auto">
                    {/* Improved Glow Effect - Purely external layering */}


                    <div className="relative flex items-end bg-white/90 dark:bg-black/90 backdrop-blur-2xl border border-black/10 dark:border-white/20 shadow-2xl rounded-[33px] min-h-[66px] py-1.5 transition-all hover:shadow-xl focus-within:shadow-xl focus-within:ring-2 ring-black/[0.02] dark:ring-white/[0.02]">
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
                            <Textarea
                                placeholder={`Type in ${langConfig.label}...`}
                                value={input}
                                onChange={(e) => {
                                    setInput(e.target.value);
                                    // Auto-resize is handled by useEffect or inline logic if preferred
                                    e.target.style.height = 'auto';
                                    e.target.style.height = `${e.target.scrollHeight}px`;
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSend();
                                    }
                                    // Allow Shift+Enter for new line
                                }}
                                disabled={isProcessing}
                                className="flex-1 bg-transparent dark:bg-transparent border-none shadow-none focus-visible:ring-0 min-h-[54px] max-h-[200px] py-[15px] px-6 text-[16px] placeholder:text-muted-foreground/60 resize-none overflow-y-auto w-full self-center"
                            />
                        )}

                        {/* Actions Group - anchored to bottom right */}
                        <div className="flex items-center gap-2 h-12 mb-[3px] pr-2 shrink-0">
                            {/* Mic button */}
                            <Button
                                onClick={handleVoiceClick}
                                size="icon"
                                disabled={isProcessing}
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

                            {/* Send button - appears when there's text */}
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
                                            disabled={isProcessing || isRecording}
                                            className={`rounded-full h-12 w-12 shadow-sm transition-all duration-300 hover:scale-105 ${langConfig.primaryColor}`}
                                        >
                                            <ArrowUp className="h-6 w-6 stroke-[2.5px]" />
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
