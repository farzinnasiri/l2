"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

const BOOT_SEQUENCE = [
    "INITIALIZING SYSTEM...",
    "CONNECTING TO HOST...",
    "LOADING LANGUAGE MODULES...",
    "DECRYPTING ASSETS...",
    "ACCESS GRANTED.",
    "",
    "WELCOME TO TEXT ADVENTURE v1.0",
    "TYPE 'START' TO BEGIN.",
];

export default function GamePage() {
    const [lines, setLines] = useState<string[]>([]);
    const [input, setInput] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    const initialized = useRef(false);

    useEffect(() => {
        if (initialized.current) return;
        initialized.current = true;

        let delay = 0;
        BOOT_SEQUENCE.forEach((line, index) => {
            delay += Math.random() * 500 + 200; // Increased delays
            setTimeout(() => {
                setLines((prev) => [...prev, line]);
            }, delay);
        });
    }, []);

    useEffect(() => {
        scrollRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [lines]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            const command = input.trim().toUpperCase();
            setLines((prev) => [...prev, `> ${input}`, ""]);

            if (command === "START") {
                setTimeout(() => setLines(prev => [...prev, "GAME STARTED. (Placeholder Logic)"]), 500);
            } else if (command === "HELP") {
                setTimeout(() => setLines(prev => [...prev, "AVAILABLE COMMANDS: START, HELP, CLEAR"]), 500);
            } else if (command === "CLEAR") {
                setLines([]);
            } else if (command) {
                setTimeout(() => setLines(prev => [...prev, `UNKNOWN COMMAND: ${command}`]), 500);
            }

            setInput("");
        }
    };

    const focusInput = () => {
        inputRef.current?.focus();
    };

    return (
        <div
            className="min-h-screen bg-black text-green-400 font-mono p-6 pb-32 text-xs md:text-sm overflow-hidden"
            onClick={focusInput}
        >
            <div className="max-w-3xl mx-auto flex flex-col">
                <div className="space-y-1">
                    {lines.map((line, i) => (
                        <div key={i} className="break-words min-h-[1.5em] leading-relaxed">{line}</div>
                    ))}
                    <div ref={scrollRef} />
                </div>

                <div className="flex items-center mt-2 relative">
                    <span className="mr-2 text-green-400 shrink-0">{">"}</span>

                    {/* Visual Text and Cursor */}
                    <div className="flex items-center">
                        <span className="uppercase whitespace-pre-wrap">{input}</span>
                        <motion.span
                            animate={{ opacity: [1, 0] }}
                            transition={{ duration: 0.8, repeat: Infinity }}
                            className="w-2.5 h-4 bg-green-400 inline-block ml-[1px] shrink-0"
                        />
                    </div>

                    {/* Hidden Input for Logic */}
                    <input
                        ref={inputRef}
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="absolute inset-0 opacity-0 cursor-text"
                        autoFocus
                        spellCheck={false}
                    />
                </div>
            </div>
        </div>
    );
}
