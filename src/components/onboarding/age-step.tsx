"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AgeStepProps {
    name: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}

export function AgeStep({ name, value, onChange, onNext }: AgeStepProps) {
    const years = Array.from({ length: 2026 - 1950 }, (_, i) => 1950 + i).reverse();
    const scrollRef = useRef<HTMLDivElement>(null);
    const [isScrolling, setIsScrolling] = useState(false);
    const itemHeight = 60;

    // Auto-scroll to current value or default
    useEffect(() => {
        if (scrollRef.current) {
            const index = years.indexOf(value);
            if (index !== -1) {
                scrollRef.current.scrollTop = index * itemHeight;
            }
        }
    }, []);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const container = e.currentTarget;
        const scrollTop = container.scrollTop;

        // Match: i = scrollTop / itemHeight
        const centerIndex = Math.round(scrollTop / itemHeight);
        const selectedYear = years[centerIndex];

        if (selectedYear && selectedYear !== value) {
            onChange(selectedYear);
            setIsScrolling(true);
        }
    };

    const handleScrollEnd = () => {
        setIsScrolling(false);
    };

    return (
        <div className="flex flex-col items-center gap-12 w-full max-w-md mx-auto">
            <div className="text-center space-y-2">
                <h3 className="text-xl text-muted-foreground">Hi {name}, nice to meet you.</h3>
                <h2 className="text-3xl font-bold">When were you born?</h2>
            </div>

            <div className="relative h-[300px] w-64 flex items-center justify-center overflow-hidden">
                {/* Visual Guidelines */}
                <div className="absolute inset-x-0 h-16 border-y border-primary/20 z-10 pointer-events-none" />

                {/* Fade Trimming */}
                <div className="absolute inset-0 z-15 pointer-events-none bg-gradient-to-b from-background via-transparent to-background" />

                <div
                    ref={scrollRef}
                    onScroll={handleScroll}
                    onScrollEnd={handleScrollEnd}
                    className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar py-[120px] z-20"
                >
                    {years.map((year, i) => {
                        const isActive = value === year;
                        return (
                            <div
                                key={year}
                                className="h-[60px] flex items-center justify-center snap-center"
                            >
                                <motion.span
                                    animate={{
                                        scale: isActive ? 1.25 : 0.8,
                                        opacity: isActive ? 1 : 0.3,
                                        fontWeight: isActive ? 800 : 400
                                    }}
                                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                    className={cn(
                                        "text-4xl text-center transition-colors",
                                        isActive ? "text-primary" : "text-foreground"
                                    )}
                                >
                                    {year}
                                </motion.span>
                            </div>
                        );
                    })}
                </div>

                {/* Pulse Aspect */}
                <motion.div
                    className="absolute inset-x-0 h-16 bg-primary/5 rounded-full blur-xl z-0 pointer-events-none"
                    animate={{
                        opacity: isScrolling ? 0.2 : 0.6,
                        scale: isScrolling ? 0.9 : 1.1
                    }}
                    transition={{ duration: 0.8, repeat: Infinity, repeatType: "reverse" }}
                />
            </div>

        </div>
    );
}
