"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { INTEREST_AREAS } from "@/domains/learning-profile/profile-options";
import { Compass, Check, Sparkles } from "lucide-react";

interface InterestAreaStepProps {
    name: string;
    value: string[];
    onChange: (value: string[]) => void;
}

export function InterestAreaStep({ name, value, onChange }: InterestAreaStepProps) {
    const [showMore, setShowMore] = useState(false);
    const [isSurprising, setIsSurprising] = useState(false);

    const toggleInterestArea = (id: string) => {
        if (value.includes(id)) {
            onChange(value.filter((i) => i !== id));
        } else if (value.length < 5) {
            onChange([...value, id]);
        }
    };

    const handleSurpriseMe = () => {
        setIsSurprising(true);
        // Select 3-5 random interest areas from entire list
        const shuffled = [...INTEREST_AREAS].sort(() => 0.5 - Math.random());
        const count = 3 + Math.floor(Math.random() * 3); // 3 to 5
        const selected = shuffled.slice(0, count).map(d => d.id);

        setTimeout(() => {
            onChange(selected);
            setIsSurprising(false);
        }, 300);
    };

    const coreInterestAreas = INTEREST_AREAS.filter(d => d.category === 'core');
    const moreInterestAreas = INTEREST_AREAS.filter(d => d.category === 'more');

    return (
        <div className="flex flex-col gap-6 w-full max-w-lg mx-auto px-4 pb-32">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold leading-tight">
                    Let&apos;s tailor this to you, {name}
                </h2>
                <p className="text-muted-foreground leading-relaxed">
                    Pick the situations you want the language to show up in.
                </p>
            </div>

            <div className="flex justify-center">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-muted w-fit">
                    <Compass className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">
                        Pick up to <span className="font-bold">5</span> • <span className={cn(value.length > 0 ? "text-primary font-bold" : "text-muted-foreground")}>{value.length}</span> selected
                    </span>
                </div>
            </div>

            <div className="space-y-8">
                {/* CORE SECTION */}
                <div className="space-y-4">
                    <h4 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground ml-1">
                        Core
                    </h4>
                    <div className="grid gap-3">
                        {coreInterestAreas.map((interestArea) => (
                            <InterestAreaCard
                                key={interestArea.id}
                                interestArea={interestArea}
                                isSelected={value.includes(interestArea.id)}
                                onClick={() => toggleInterestArea(interestArea.id)}
                                isSurprising={isSurprising && value.includes(interestArea.id)}
                            />
                        ))}
                    </div>
                </div>

                {/* MORE SECTION */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h4 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground ml-1">
                            More
                        </h4>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowMore(!showMore)}
                            className="rounded-full h-8 px-4 text-xs font-bold"
                        >
                            {showMore ? "Show less" : "Show more"}
                        </Button>
                    </div>

                    <AnimatePresence>
                        {showMore && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden"
                            >
                                <div className="grid gap-3 pt-1">
                                    {moreInterestAreas.map((interestArea) => (
                                        <InterestAreaCard
                                            key={interestArea.id}
                                            interestArea={interestArea}
                                            isSelected={value.includes(interestArea.id)}
                                            onClick={() => toggleInterestArea(interestArea.id)}
                                            isSurprising={isSurprising && value.includes(interestArea.id)}
                                        />
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* SURPRISE ME BUTTON - Centered above footer */}
            <div className="flex justify-center mt-4">
                <Button
                    variant="outline"
                    onClick={handleSurpriseMe}
                    disabled={isSurprising}
                    className={cn(
                        "rounded-full h-14 px-10 text-lg font-bold border-2 transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-surface)] ease-[var(--ease-out-quint)] hover:border-primary/50",
                        isSurprising && "animate-pulse border-primary"
                    )}
                >
                    <Sparkles className={cn("w-5 h-5 mr-2 text-primary", isSurprising && "animate-spin")} />
                    Surprise me
                </Button>
            </div>
        </div>
    );
}

function InterestAreaCard({ interestArea, isSelected, onClick, isSurprising }: {
    interestArea: typeof INTEREST_AREAS[0],
    isSelected: boolean,
    onClick: () => void,
    isSurprising?: boolean
}) {
    return (
        <motion.button
            whileHover={{ x: 8 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className={cn(
                "flex items-center gap-4 p-4 rounded-2xl border text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                isSelected
                    ? "border-transparent bg-primary/10 shadow-sm"
                    : "border-muted bg-card hover:border-primary/50",
                isSurprising && "ring-2 ring-primary animate-pulse"
            )}
        >
            <div className="text-3xl grayscale-[0.2] group-hover:grayscale-0 transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)]">
                {interestArea.icon}
            </div>

            <div className="flex-1 space-y-0.5">
                <p className="font-bold text-lg leading-tight">
                    {interestArea.label}
                </p>
                <p className="text-muted-foreground text-sm leading-tight">
                    {interestArea.desc}
                </p>
            </div>

            <div className={cn(
                "w-7 h-7 rounded-full border-2 flex items-center justify-center transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-surface)] ease-[var(--ease-out-quint)]",
                isSelected ? "bg-primary border-primary" : "border-muted"
            )}>
                {isSelected && <Check className="w-4 h-4 text-primary-foreground stroke-[3]" />}
            </div>
        </motion.button >
    );
}
