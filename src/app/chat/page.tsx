"use client";

import React, { useState, useRef, useEffect } from "react";
import { Send, User, Bot } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface Message {
    id: string;
    role: "user" | "ai";
    content: string;
}

const INITIAL_MESSAGE: Message = {
    id: "1",
    role: "ai",
    content: "Hello! I'm your language learning assistant. How can I help you today?",
};

export default function ChatPage() {
    const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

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

        // Simulate AI response
        setTimeout(() => {
            const aiMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: "ai",
                content: "This is a placeholder for the future AI chat integration. In the future, I will help you practice your target language!",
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

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            // The scroll area component creates a viewport div we might need to target, 
            // or just scroll the referenced div if it wraps the content.
            // For Shadcn ScrollArea, we usually want to scroll the viewport.
            // However, strictly dealing with the ref to the end of list is easier.
        }
    }, [messages]);

    // Actually simpler to just use a dummy div at the bottom
    const bottomRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);


    return (
        <div className="flex flex-col h-screen max-w-2xl mx-auto pb-24 pt-4 px-4 overflow-hidden">
            <header className="mb-4 flex items-center gap-3">
                <Avatar className="h-10 w-10 border border-primary/20">
                    <AvatarImage src="/ai-avatar.png" />
                    <AvatarFallback className="bg-primary/10 text-primary">
                        <Bot className="h-6 w-6" />
                    </AvatarFallback>
                </Avatar>
                <div>
                    <h1 className="text-xl font-bold">AI Tutor</h1>
                    <p className="text-xs text-muted-foreground">Always here to help</p>
                </div>
            </header>

            <ScrollArea className="flex-1 rounded-2xl border bg-card/50 backdrop-blur-sm p-4 shadow-sm">
                <div className="flex flex-col gap-4 min-h-0">
                    <AnimatePresence initial={false}>
                        {messages.map((msg) => (
                            <motion.div
                                key={msg.id}
                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                transition={{ duration: 0.2 }}
                                className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"
                                    }`}
                            >
                                {msg.role === "ai" && (
                                    <Avatar className="h-8 w-8 mt-1">
                                        <AvatarFallback className="bg-primary/10 text-xs">
                                            <Bot className="h-4 w-4" />
                                        </AvatarFallback>
                                    </Avatar>
                                )}
                                {msg.role === "user" && (
                                    <Avatar className="h-8 w-8 mt-1">
                                        <AvatarFallback className="bg-muted text-xs">
                                            <User className="h-4 w-4" />
                                        </AvatarFallback>
                                    </Avatar>
                                )}

                                <div
                                    className={`p-3 rounded-2xl text-sm max-w-[80%] leading-relaxed ${msg.role === "user"
                                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                                        : "bg-muted/50 text-foreground border rounded-tl-sm backdrop-blur-md"
                                        }`}
                                >
                                    {msg.content}
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>

                    {isTyping && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex gap-3"
                        >
                            <Avatar className="h-8 w-8 mt-1">
                                <AvatarFallback className="bg-primary/10">
                                    <Bot className="h-4 w-4" />
                                </AvatarFallback>
                            </Avatar>
                            <div className="bg-muted/50 p-3 rounded-2xl rounded-tl-sm border flex items-center gap-1 h-10 w-16 justify-center">
                                <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                                <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                                <span className="w-1.5 h-1.5 bg-foreground/40 rounded-full animate-bounce"></span>
                            </div>
                        </motion.div>
                    )}
                    <div ref={bottomRef} className="h-1" />
                </div>
            </ScrollArea>

            <div className="mt-4 flex gap-2">
                <Input
                    placeholder="Type a message..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="flex-1 bg-card/50 backdrop-blur-sm border-white/10"
                />
                <Button onClick={handleSend} size="icon" className="shrink-0 rounded-full h-10 w-10">
                    <Send className="h-4 w-4" />
                    <span className="sr-only">Send</span>
                </Button>
            </div>
        </div>
    );
}
