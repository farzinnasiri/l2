"use client";

import { useRef } from "react";
import type { MeaningSuggestion } from "@/domains/vocabulary/model";
import { Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface MagicWandPickerProps {
    suggestions: MeaningSuggestion[];
    selected: MeaningSuggestion[];
    onSelectionChange: (selected: MeaningSuggestion[]) => void;
    onClose?: () => void;
    loading?: boolean;
}

export function MagicWandPicker({
    suggestions,
    selected,
    onSelectionChange,
    onClose,
    loading = false
}: MagicWandPickerProps) {
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const isSelected = (suggestion: MeaningSuggestion) => {
        return selected.some(s =>
            s.translation === suggestion.translation &&
            s.grammaticalContext === suggestion.grammaticalContext
        );
    };

    const toggleSelection = (suggestion: MeaningSuggestion) => {
        if (isSelected(suggestion)) {
            onSelectionChange(selected.filter(s =>
                !(s.translation === suggestion.translation &&
                    s.grammaticalContext === suggestion.grammaticalContext)
            ));
        } else {
            onSelectionChange([...selected, suggestion]);
        }
    };

    const scroll = (direction: "left" | "right") => {
        if (!scrollContainerRef.current) return;
        const scrollAmount = 280; // Card width + gap
        scrollContainerRef.current.scrollBy({
            left: direction === "left" ? -scrollAmount : scrollAmount,
            behavior: "smooth"
        });
    };

    if (loading) {
        return (
            <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Sparkles className="h-4 w-4" />
                    <span>AI-Suggested Meanings & Contexts</span>
                </div>
                <div className="flex gap-3 overflow-hidden">
                    {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-32 w-64 rounded-xl flex-shrink-0" />
                    ))}
                </div>
            </div>
        );
    }

    if (suggestions.length === 0) return null;

    return (
        <div className="space-y-3 overflow-hidden">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Sparkles className="h-4 w-4" />
                    <span>AI-Suggested Meanings & Contexts</span>
                </div>
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        onClick={() => scroll("left")}
                        aria-label="Scroll suggestions left"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        onClick={() => scroll("right")}
                        aria-label="Scroll suggestions right"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    {onClose && (
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 ml-1"
                            onClick={onClose}
                        >
                            <span className="sr-only">Close</span>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                        </Button>
                    )}
                </div>
            </div>

            <div
                ref={scrollContainerRef}
                className="flex gap-3 overflow-x-auto py-2 px-1 -mx-1 scrollbar-hide scroll-smooth"
                style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
                {suggestions.map((suggestion, index) => {
                    const isActive = isSelected(suggestion);
                    return (
                        <button
                            key={index}
                            type="button"
                            onClick={() => toggleSelection(suggestion)}
                            className={cn(
                                "relative flex-shrink-0 w-64 p-4 rounded-xl border-2 text-left transition-[border-color,background-color] duration-[var(--duration-fast)]",
                                "hover:shadow-md hover:z-10",
                                isActive
                                    ? "border-primary bg-primary/5 shadow-sm"
                                    : "border-border bg-card hover:border-primary/50"
                            )}
                        >
                            {/* Selection indicator */}
                            {isActive && (
                                <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                                    <Check className="h-3 w-3 text-primary-foreground" />
                                </div>
                            )}

                            {/* Grammatical context label */}
                            <div className="font-semibold text-sm mb-2 pr-6">
                                {suggestion.grammaticalContext}
                            </div>

                            {/* Translation */}
                            <div className="text-xs text-muted-foreground mb-2">
                                <span className="font-medium">Translation:</span>{" "}
                                {suggestion.translation}
                            </div>

                            {/* Context phrase */}
                            <div className="text-xs text-muted-foreground line-clamp-2">
                                <span className="font-medium">Context:</span>{" "}
                                {suggestion.examples[0]?.text}
                            </div>
                        </button>
                    );
                })}
            </div>

            {selected.length > 0 && (
                <p className="text-xs text-muted-foreground">
                    {selected.length} meaning{selected.length !== 1 ? "s" : ""} selected
                </p>
            )}
        </div>
    );
}
