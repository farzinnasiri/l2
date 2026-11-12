"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { INTEREST_AREAS } from "@/domains/learning-profile/profile-options";
import { ChevronDown, Sparkles } from "lucide-react";
import { ChoiceCard, ChoiceGroup, SelectionCount } from "@/domains/learning-profile/ui/onboarding/onboarding-choice";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const MAX_INTEREST_AREAS = 5;

interface InterestAreaStepProps {
    name: string;
    value: string[];
    onChange: (value: string[]) => void;
}

export function InterestAreaStep({ name, value, onChange }: InterestAreaStepProps) {
    const moreInterestAreas = INTEREST_AREAS.filter(d => d.category === 'more');
    const [showMore, setShowMore] = useState(() => moreInterestAreas.some((area) => value.includes(area.id)));

    const toggleInterestArea = (id: string) => {
        if (value.includes(id)) {
            onChange(value.filter((i) => i !== id));
        } else if (value.length < MAX_INTEREST_AREAS) {
            onChange([...value, id]);
        }
    };

    const handleSurpriseMe = () => {
        const shuffled = [...INTEREST_AREAS].sort(() => 0.5 - Math.random());
        const count = 3 + Math.floor(Math.random() * 3);
        const selected = shuffled.slice(0, count).map(d => d.id);
        if (selected.some((id) => moreInterestAreas.some((area) => area.id === id))) setShowMore(true);
        onChange(selected);
    };

    const coreInterestAreas = INTEREST_AREAS.filter(d => d.category === 'core');
    const atLimit = value.length >= MAX_INTEREST_AREAS;

    const renderCard = (interestArea: (typeof INTEREST_AREAS)[number]) => {
        const selected = value.includes(interestArea.id);
        return (
            <ChoiceCard
                key={interestArea.id}
                mode="multiple"
                selected={selected}
                disabled={!selected && atLimit}
                onSelect={() => toggleInterestArea(interestArea.id)}
            >
                <span className="text-3xl" aria-hidden="true">{interestArea.icon}</span>
                <span className="flex-1 space-y-0.5">
                    <span className="block font-bold text-lg leading-tight">{interestArea.label}</span>
                    <span className="block text-muted-foreground text-sm leading-tight">{interestArea.desc}</span>
                </span>
            </ChoiceCard>
        );
    };

    return (
        <div className="flex flex-col gap-6 w-full max-w-lg mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 id="interest-areas-heading" className="text-3xl font-bold leading-tight">
                    Let&apos;s tailor this to you, {name}
                </h2>
                <p className="text-muted-foreground leading-relaxed">
                    Pick up to {MAX_INTEREST_AREAS} situations you want the language to show up in.
                </p>
            </div>

            <div className="flex items-center justify-between gap-3">
                <SelectionCount count={value.length} max={MAX_INTEREST_AREAS} />
                <Button variant="ghost" size="sm" onClick={handleSurpriseMe} className="h-10 rounded-full text-muted-foreground hover:text-foreground">
                    <Sparkles className="size-4 text-primary" />
                    Surprise me
                </Button>
            </div>

            <ChoiceGroup mode="multiple" labelledBy="interest-areas-heading" className="space-y-6">
                <div className="grid gap-3">
                    {coreInterestAreas.map(renderCard)}
                </div>

                <div className="space-y-3">
                    <Button
                        variant="ghost"
                        onClick={() => setShowMore(!showMore)}
                        aria-expanded={showMore}
                        className="h-11 w-full justify-between rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
                    >
                        {showMore ? "Fewer situations" : `More situations (${moreInterestAreas.length})`}
                        <ChevronDown className={cn("size-4 transition-transform duration-[var(--duration-fast)]", showMore && "rotate-180")} />
                    </Button>

                    <AnimatePresence initial={false}>
                        {showMore && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                                className="overflow-hidden"
                            >
                                <div className="grid gap-3 pt-1">
                                    {moreInterestAreas.map(renderCard)}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </ChoiceGroup>
        </div>
    );
}
