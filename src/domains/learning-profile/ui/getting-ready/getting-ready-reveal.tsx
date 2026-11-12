"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
    ArrowRight,
    BookOpen,
    CalendarCheck,
    Languages,
    MessagesSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { FEATURES } from "@/constants/features";
import type { GettingReadyPlan } from "./getting-ready-content";
import { FaceWithAccessory } from "./getting-ready-effects";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const EASE_OUT = MOTION_EASE_OUT;

export function GettingReadyReveal({
    plan,
    headline,
    reduceMotion,
    onChoose,
    finishing,
    termsReady,
}: {
    plan: GettingReadyPlan;
    headline: string;
    reduceMotion: boolean;
    onChoose: (startEverydayJourney: boolean) => Promise<void>;
    finishing: boolean;
    termsReady: boolean;
}) {
    const [flagged, setFlagged] = useState(false);
    const [startEverydayJourney, setStartEverydayJourney] = useState(false);
    useEffect(() => {
        const timer = window.setTimeout(() => setFlagged(true), reduceMotion ? 0 : 550);
        return () => window.clearTimeout(timer);
    }, [reduceMotion]);

    const rows = [
        {
            icon: Languages,
            emoji: null as string | null,
            title: `${plan.termCount} starter words`,
            detail: "saved in your library",
        },
        {
            icon: BookOpen,
            emoji: null,
            title: plan.reading.count === 1
                ? `“${plan.reading.title}”`
                : `${plan.reading.count} personalized readings`,
            detail: `${plan.reading.minutes}-minute reads at ${plan.levelLabel}`,
        },
        {
            icon: CalendarCheck,
            emoji: null,
            title: "Today’s Activities",
            detail: plan.rhythmLabel,
        },
        {
            icon: MessagesSquare,
            emoji: plan.coachEmoji,
            title: plan.coachStyleTitle,
            detail: `${plan.coachDaysLabel}, ${plan.coachTone}`,
        },
    ];
    const identityChips = [
        { emoji: plan.desiredSelfIcon, label: plan.desiredSelfLabel },
        { emoji: plan.levelIcon, label: plan.levelLabel },
        { emoji: plan.coachEmoji, label: plan.coachStyleTitle },
    ];
    const container = {
        hidden: {},
        show: { transition: { staggerChildren: reduceMotion ? 0 : 0.07 } },
    };
    const item = {
        hidden: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 },
        show: { opacity: 1, y: 0, transition: { duration: 0.36, ease: EASE_OUT } },
    };

    return (
        <motion.section
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
            className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto py-5 text-center lg:justify-center lg:py-14"
        >
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="flex w-full flex-col items-center max-lg:my-auto"
            >
                <motion.div variants={item}>
                    <FaceWithAccessory
                        expression="excited"
                        colors={flagged ? plan.dressing.face : undefined}
                        accessory={plan.dressing.accessory}
                        showAccessory={flagged}
                        reduceMotion={reduceMotion}
                        faceClassName="!w-20 sm:!w-24 lg:!w-[clamp(7.5rem,26vw,10rem)]"
                    />
                </motion.div>
                <motion.p variants={item} className="mt-4 text-sm font-semibold text-primary lg:mt-8">
                    Ready when you are
                </motion.p>
                <motion.h1
                    variants={item}
                    className="mt-2 max-w-2xl text-balance text-3xl font-bold tracking-[-0.045em] lg:mt-3 lg:text-5xl"
                >
                    {headline}
                </motion.h1>
                <motion.div
                    variants={item}
                    className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5 lg:mt-4"
                >
                    {identityChips.map((chip) => (
                        <span
                            key={chip.label}
                            className="flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5"
                        >
                            <span aria-hidden="true">{chip.emoji}</span>
                            <span className="font-medium">{chip.label}</span>
                        </span>
                    ))}
                </motion.div>

                {termsReady && (
                    <motion.details
                        variants={item}
                        className="mt-3 w-full max-w-lg rounded-xl border border-border/70 bg-card/80 px-4 py-3 text-left"
                    >
                        <summary className="cursor-pointer text-sm font-semibold">
                            Review the generated Terms
                        </summary>
                        <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-2">
                            {plan.starterTerms.map((term) => (
                                <div key={term.term} className="border-b border-border/60 pb-3 last:border-0 last:pb-0">
                                    <p className="text-sm font-semibold">
                                        {term.term}
                                        <span className="font-normal text-muted-foreground"> · {term.meaning}</span>
                                    </p>
                                    {term.contextPhrase && (
                                        <>
                                            <p className="mt-1 text-sm">{term.contextPhrase}</p>
                                            <p className="text-xs text-muted-foreground">{term.contextTranslation}</p>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    </motion.details>
                )}

                <motion.div
                    variants={item}
                    className="mt-6 w-full max-w-lg rounded-[1.25rem] border border-border/70 bg-card/90 px-5 py-1 text-left shadow-sm lg:mt-9 lg:py-1.5"
                >
                    {rows.map((row) => (
                        <div key={row.title} className="flex items-center gap-3.5 border-b border-border/60 py-3 last:border-0 lg:py-3.5">
                            <span
                                aria-hidden={row.emoji ? true : undefined}
                                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                            >
                                {row.emoji ? <span className="text-base leading-none">{row.emoji}</span> : <row.icon className="size-4" />}
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">{row.title}</p>
                                <p className="text-xs text-muted-foreground">{row.detail}</p>
                            </div>
                        </div>
                    ))}
                </motion.div>

                {FEATURES.EVERYDAY_1000_ENABLED && (
                    <motion.label
                        variants={item}
                        className="mt-3 flex w-full max-w-lg cursor-pointer items-center gap-4 rounded-[1.25rem] border border-primary/20 bg-primary/[0.05] px-5 py-4 text-left"
                    >
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">Start the Everyday 1000 Journey</span>
                            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                                Add the first 10 Essential Terms now, then continue ten at a time.
                            </span>
                        </span>
                        <Switch
                            checked={startEverydayJourney}
                            onCheckedChange={setStartEverydayJourney}
                            aria-label="Start the Everyday 1000 Journey"
                        />
                    </motion.label>
                )}

                {/* Sticky so the one next step stays visible on short viewports. */}
                <motion.div variants={item} className="sticky bottom-0 z-10 mt-2 flex w-full max-w-lg flex-col items-center gap-2.5 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 lg:mt-4">
                    <Button
                        size="lg"
                        disabled={finishing}
                        onClick={() => void onChoose(
                            FEATURES.EVERYDAY_1000_ENABLED && startEverydayJourney,
                        )}
                        className="h-12 w-full max-w-xs rounded-full text-base font-semibold shadow-lg shadow-primary/15"
                    >
                        {finishing ? "Opening Home…" : "Let’s get started"}
                        <ArrowRight className="size-5" />
                    </Button>
                </motion.div>
            </motion.div>
        </motion.section>
    );
}
