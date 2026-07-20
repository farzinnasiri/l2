"use client";

import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import {
    INTEREST_CATEGORIES,
    interestById,
    MAX_READING_INTERESTS,
} from "@/domains/learning-profile/interests";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type InterestPickerProps = {
    value: string[];
    onChange: (value: string[]) => void;
    compact?: boolean;
    className?: string;
};

export function InterestPicker({ value, onChange, compact = false, className }: InterestPickerProps) {
    const [categoryId, setCategoryId] = useState<string>(INTEREST_CATEGORIES[0].id);
    const [query, setQuery] = useState("");
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const atLimit = value.length >= MAX_READING_INTERESTS;

    const visibleItems = useMemo(() => {
        if (normalizedQuery) {
            return INTEREST_CATEGORIES
                .flatMap((category) => category.items)
                .filter((item) => item.label.toLocaleLowerCase().includes(normalizedQuery));
        }
        return INTEREST_CATEGORIES.find((category) => category.id === categoryId)?.items ?? [];
    }, [categoryId, normalizedQuery]);

    const toggleInterest = (id: string) => {
        if (value.includes(id)) {
            onChange(value.filter((interestId) => interestId !== id));
            return;
        }
        if (!atLimit) onChange([...value, id]);
    };

    return (
        <div className={cn("space-y-5", className)}>
            <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">
                    {value.length === 0 ? "Choose what you want L2 to find for you." : `${value.length} selected`}
                </p>
                <span className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums",
                    atLimit ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground",
                )}>
                    {value.length}/{MAX_READING_INTERESTS}
                </span>
            </div>

            {value.length > 0 && (
                <div className="flex flex-wrap gap-2" aria-label="Selected interests">
                    {value.map((id) => {
                        const interest = interestById(id);
                        if (!interest) return null;
                        return (
                            <Button
                                key={id}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => toggleInterest(id)}
                                className="min-h-9 rounded-full border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary/40 hover:bg-primary/10"
                                aria-label={`Remove ${interest.label}`}
                            >
                                <span aria-hidden="true">{interest.emoji}</span>
                                {interest.label}
                                <X className="size-3.5 text-muted-foreground" aria-hidden="true" />
                            </Button>
                        );
                    })}
                </div>
            )}

            <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search physics, Formula One, cinema…"
                    className="pl-9"
                    aria-label="Search interests"
                />
            </div>

            {!normalizedQuery && (
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Interest categories">
                    {INTEREST_CATEGORIES.map((category) => {
                        const isActive = category.id === categoryId;
                        return (
                            <Button
                                key={category.id}
                                type="button"
                                variant={isActive ? "default" : "outline"}
                                onClick={() => setCategoryId(category.id)}
                                className={cn(
                                    "min-h-10 shrink-0 rounded-full px-3.5 py-2 text-sm font-medium",
                                    isActive
                                        ? "border border-primary"
                                        : "hover:border-primary/40 hover:bg-background",
                                )}
                                aria-pressed={isActive}
                            >
                                <span className="text-base" aria-hidden="true">{category.emoji}</span>
                                {category.label}
                            </Button>
                        );
                    })}
                </div>
            )}

            <div className={cn("grid grid-cols-2 gap-2", !compact && "sm:grid-cols-3")}>
                {visibleItems.map((item) => {
                    const isSelected = value.includes(item.id);
                    const isDisabled = atLimit && !isSelected;
                    return (
                        <Button
                            key={item.id}
                            type="button"
                            variant="outline"
                            onClick={() => toggleInterest(item.id)}
                            disabled={isDisabled}
                            aria-pressed={isSelected}
                            className={cn(
                                "relative min-h-20 justify-start gap-3 whitespace-normal rounded-xl p-3 text-left",
                                isSelected
                                    ? "border-primary bg-primary/10 hover:bg-primary/10"
                                    : "hover:border-primary/40 hover:bg-background",
                                isDisabled && "cursor-not-allowed opacity-35",
                            )}
                        >
                            <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                            <span className="text-sm font-semibold leading-tight">{item.label}</span>
                            {isSelected && (
                                <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                                </span>
                            )}
                        </Button>
                    );
                })}
            </div>

            {normalizedQuery && visibleItems.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                    No matching interest yet. Try a broader word.
                </p>
            )}
        </div>
    );
}
