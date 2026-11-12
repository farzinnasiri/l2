"use client";

import { useEffect, useRef } from "react";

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
        <div className="flex flex-col items-center gap-12 w-full max-w-md mx-auto px-4">
            <h2 className="text-3xl font-bold text-center">
                <label htmlFor="display-name">What should I call you?</label>
            </h2>

            <div className="relative w-full">
                <input
                    id="display-name"
                    ref={inputRef}
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="First name or nickname"
                    autoComplete="given-name"
                    enterKeyHint="next"
                    maxLength={60}
                    className="peer w-full bg-transparent border-none outline-none text-4xl py-4 text-center placeholder:text-muted-foreground/50"
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && value.trim().length >= 1) {
                            onNext();
                        }
                    }}
                />
                <div className="absolute bottom-0 left-0 h-0.5 w-full bg-border" aria-hidden="true" />
                <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 h-0.5 w-full origin-center scale-x-0 bg-primary transition-transform duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] peer-focus-visible:scale-x-100 peer-[:not(:placeholder-shown)]:scale-x-100"
                />
            </div>
        </div>
    );
}
