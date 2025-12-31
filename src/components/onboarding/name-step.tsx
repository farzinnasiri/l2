"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NameStepProps {
    value: string;
    onChange: (value: string) => void;
    onNext: () => void;
}

export function NameStep({ value, onChange, onNext }: NameStepProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    return (
        <div className="flex flex-col items-center gap-12 w-full max-w-md mx-auto">
            <h2 className="text-3xl font-bold text-center">What should I call you?</h2>

            <div className="relative w-full">
                <input
                    ref={inputRef}
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="First name or nickname"
                    className="w-full bg-transparent border-none border-b-2 border-muted focus:border-primary outline-none text-4xl py-4 text-center transition-colors placeholder:text-muted-foreground/50 no-scrollbar"
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && value.length >= 1) {
                            onNext();
                        }
                    }}
                />
                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-muted">
                    <motion.div
                        className="h-full bg-primary"
                        initial={{ width: 0 }}
                        animate={{ width: value.length > 0 ? "100%" : "0%" }}
                    />
                </div>
            </div>

        </div>
    );
}
