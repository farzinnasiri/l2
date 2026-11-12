"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    BookOpen,
    CalendarCheck,
    Check,
    Languages,
    MessagesSquare,
    type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PreparedTerm } from "@/domains/vocabulary/preparation";
import type {
    GettingReadyPlan,
    StarterTerm,
} from "./getting-ready-content";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const EASE_OUT = MOTION_EASE_OUT;

export type TermPreparationState =
    | { status: "loading"; terms: PreparedTerm[]; error: null }
    | { status: "success"; terms: PreparedTerm[]; error: null }
    | { status: "error"; terms: PreparedTerm[]; error: string };

export function ListenEcho({
    plan,
    reduceMotion,
    playSound,
}: {
    plan: GettingReadyPlan;
    reduceMotion: boolean;
    playSound: (role: "interaction.subtle") => void;
}) {
    const chips = plan.echoChips;
    const chipDelay = Math.min(0.65, 4.5 / Math.max(1, chips.length));
    const outroDelay = reduceMotion ? 0 : 0.5 + chips.length * chipDelay;
    return (
        <span className="leading-loose">
            Let me play it back:{" "}
            {chips.map((chip, index) => (
                <motion.span
                    key={`${chip.emoji}-${chip.label}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: reduceMotion ? 0 : 0.5 + index * chipDelay, duration: 0.3, ease: EASE_OUT }}
                    onAnimationStart={() => {
                        if (!reduceMotion) playSound("interaction.subtle");
                    }}
                    className="mx-0.5 inline-flex -translate-y-px items-center gap-1 whitespace-nowrap rounded-full border border-border/70 bg-background px-2 py-0.5 align-baseline text-[0.75em] font-medium text-foreground shadow-sm sm:text-[0.8em]"
                >
                    <span aria-hidden="true">{chip.emoji}</span>
                    {chip.label}
                </motion.span>
            ))}{" "}
            <motion.span
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: outroDelay, duration: 0.4, ease: EASE_OUT }}
            >
                {plan.beats[0].narrative}
            </motion.span>
        </span>
    );
}

export function StatusLine({
    lines,
    reduceMotion,
}: {
    lines: string[];
    reduceMotion: boolean;
}) {
    const [index, setIndex] = useState(0);
    useEffect(() => {
        if (lines.length < 2) return;
        const timer = window.setInterval(
            () => setIndex((current) => (current + 1) % lines.length),
            2500,
        );
        return () => window.clearInterval(timer);
    }, [lines]);
    if (lines.length === 0) return null;
    return (
        <div className="mt-2.5 flex h-5 items-center justify-center gap-2 lg:mt-3.5 lg:justify-start" aria-hidden="true">
            <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary/60" />
            <AnimatePresence mode="wait">
                <motion.span
                    key={index}
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
                    transition={{ duration: 0.3, ease: EASE_OUT }}
                    className="text-xs text-muted-foreground/80 sm:text-sm"
                >
                    {lines[index]}…
                </motion.span>
            </AnimatePresence>
        </div>
    );
}

export function GettingReadyPreparationPanel({
    plan,
    beatIndex,
    termsFound,
    typedChars,
    reduceMotion,
    termPreparation,
    onRetryPreparation,
}: {
    plan: GettingReadyPlan;
    beatIndex: number;
    termsFound: number;
    typedChars: number;
    reduceMotion: boolean;
    termPreparation: TermPreparationState;
    onRetryPreparation: () => void;
}) {
    const beats = plan.beats;
    return (
        <aside className="min-h-0 min-w-0 flex-1 lg:flex-none">
            <div className="flex h-full min-h-0 flex-col rounded-[1.25rem] border border-border/70 bg-card/90 shadow-sm lg:sticky lg:top-8 lg:h-auto">
                <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-5 py-3 lg:py-3.5">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Coming to life
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                        {[beatIndex > 1, beatIndex > 2, beatIndex > 3, beatIndex > 4].filter(Boolean).length} of 4
                    </p>
                </div>
                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 lg:flex-none lg:space-y-5 lg:overflow-visible lg:py-5">
                    {beatIndex === 0 && (
                        <PanelPlaceholder reduceMotion={reduceMotion} hints={beats[0].statusLines} />
                    )}
                    <AnimatePresence initial={false}>
                        {beatIndex >= 1 && (
                            <TermsSection
                                key="terms"
                                plan={plan}
                                found={termsFound}
                                choosing={beatIndex === 1}
                                collapsedOnMobile={beatIndex > 1}
                                reduceMotion={reduceMotion}
                                preparation={termPreparation}
                                onRetry={onRetryPreparation}
                            />
                        )}
                        {beatIndex >= 2 && (
                            <ReadingSection
                                key="reading"
                                plan={plan}
                                typedChars={typedChars}
                                typing={beatIndex === 2 && typedChars < plan.reading.title.length}
                                collapsedOnMobile={beatIndex > 2}
                                reduceMotion={reduceMotion}
                            />
                        )}
                        {beatIndex >= 3 && (
                            <PlanSection
                                key="plan"
                                plan={plan}
                                collapsedOnMobile={beatIndex > 3}
                                reduceMotion={reduceMotion}
                            />
                        )}
                        {beatIndex >= 4 && (
                            <CoachSection key="coach" plan={plan} reduceMotion={reduceMotion} />
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </aside>
    );
}

function PanelPlaceholder({ reduceMotion, hints }: { reduceMotion: boolean; hints: string[] }) {
    const [index, setIndex] = useState(0);
    useEffect(() => {
        if (hints.length < 2) return;
        const timer = window.setInterval(
            () => setIndex((current) => (current + 1) % hints.length),
            2300,
        );
        return () => window.clearInterval(timer);
    }, [hints.length]);
    return (
        <div className="space-y-3 py-1" aria-hidden="true">
            {[0.7, 0.9, 0.5].map((width, itemIndex) => (
                <motion.div
                    key={itemIndex}
                    initial={reduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: itemIndex * 0.1 }}
                    className="h-3.5 animate-pulse rounded-full bg-muted/70"
                    style={{ width: `${width * 100}%` }}
                />
            ))}
            <div className="h-4 pt-2">
                <AnimatePresence mode="wait">
                    <motion.p
                        key={index}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={{ duration: 0.28, ease: EASE_OUT }}
                        className="text-xs text-muted-foreground/75"
                    >
                        {hints[index] ?? "Give me a second. Things will show up here as I make them."}…
                    </motion.p>
                </AnimatePresence>
            </div>
        </div>
    );
}

function CollapsedRow({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
    return (
        <div className="flex items-center gap-2.5 lg:hidden">
            <Icon className="size-4 text-primary" />
            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{label}</span>
            <Check className="size-4 shrink-0 text-success" />
        </div>
    );
}

function SectionShell({
    icon: Icon,
    title,
    trailing,
    collapsedOnMobile,
    collapsedLabel,
    children,
    reduceMotion,
}: {
    icon: LucideIcon;
    title: string;
    trailing?: React.ReactNode;
    collapsedOnMobile?: boolean;
    collapsedLabel?: string;
    children: React.ReactNode;
    reduceMotion: boolean;
}) {
    if (collapsedOnMobile && collapsedLabel) {
        return (
            <>
                <CollapsedRow icon={Icon} label={collapsedLabel} />
                <div className="max-lg:hidden">
                    <SectionBody icon={Icon} title={title} trailing={trailing} reduceMotion={reduceMotion}>
                        {children}
                    </SectionBody>
                </div>
            </>
        );
    }
    return (
        <SectionBody icon={Icon} title={title} trailing={trailing} reduceMotion={reduceMotion}>
            {children}
        </SectionBody>
    );
}

function SectionBody({
    icon: Icon,
    title,
    trailing,
    children,
    reduceMotion,
}: {
    icon: LucideIcon;
    title: string;
    trailing?: React.ReactNode;
    children: React.ReactNode;
    reduceMotion: boolean;
}) {
    return (
        <motion.section
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
            className="overflow-hidden"
        >
            <header className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Icon className="size-4 text-primary" />
                    <h3 className="text-sm font-semibold">{title}</h3>
                </div>
                {trailing}
            </header>
            <div className="mt-3">{children}</div>
        </motion.section>
    );
}

function TermsSection({
    plan,
    found,
    choosing,
    collapsedOnMobile,
    reduceMotion,
    preparation,
    onRetry,
}: {
    plan: GettingReadyPlan;
    found: number;
    choosing: boolean;
    collapsedOnMobile: boolean;
    reduceMotion: boolean;
    preparation: TermPreparationState;
    onRetry: () => void;
}) {
    const visibleCount = choosing
        ? Math.max(1, Math.floor((found / plan.termCount) * plan.starterTerms.length))
        : plan.starterTerms.length;
    const visibleTerms: StarterTerm[] = plan.starterTerms.slice(0, visibleCount);
    return (
        <SectionShell
            icon={Languages}
            title="Your first words"
            reduceMotion={reduceMotion}
            collapsedOnMobile={collapsedOnMobile}
            collapsedLabel={`${plan.termCount} first words, chosen`}
            trailing={
                <span className="text-xs tabular-nums text-muted-foreground">
                    {found} of {plan.termCount}
                </span>
            }
        >
            <div className="max-h-64 overflow-y-auto pr-1">
                <div className="flex flex-wrap gap-1.5">
                    {visibleTerms.map((item) => (
                        <motion.span
                            key={item.term}
                            title={item.contextPhrase
                                ? `${item.contextPhrase} — ${item.contextTranslation}`
                                : undefined}
                            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.24, ease: EASE_OUT }}
                            className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs leading-5"
                        >
                            <span className="font-medium">{item.term}</span>
                            <span className="text-muted-foreground max-lg:hidden"> · {item.meaning}</span>
                        </motion.span>
                    ))}
                </div>
            </div>
            {preparation.status === "loading" && (
                <p className="mt-2.5 text-xs text-muted-foreground">still thinking…</p>
            )}
            {preparation.status === "error" && (
                <div className="mt-3">
                    <p className="text-xs text-destructive">
                        I couldn&apos;t finish choosing your Terms.
                    </p>
                    <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
                        Try again
                    </Button>
                </div>
            )}
            {preparation.status === "success" && choosing && found < plan.termCount && (
                <p className="mt-2.5 text-xs text-muted-foreground">bringing them into view…</p>
            )}
        </SectionShell>
    );
}

function ReadingSection({
    plan,
    typedChars,
    typing,
    collapsedOnMobile,
    reduceMotion,
}: {
    plan: GettingReadyPlan;
    typedChars: number;
    typing: boolean;
    collapsedOnMobile: boolean;
    reduceMotion: boolean;
}) {
    const typedTitle = plan.reading.title.slice(0, typedChars);
    return (
        <SectionShell
            icon={BookOpen}
            title={plan.reading.count === 1 ? "Your first reading" : "Your first readings"}
            reduceMotion={reduceMotion}
            collapsedOnMobile={collapsedOnMobile}
            collapsedLabel={plan.reading.count === 1
                ? `“${plan.reading.title}”, written`
                : `${plan.reading.count} personalized readings, written`}
        >
            <div className="rounded-xl bg-muted/40 px-4 py-3">
                <div className="space-y-1">
                    {plan.reading.titles.map((title, index) => (
                        <p key={`${index}-${title}`} className="text-sm font-semibold leading-6">
                            “{index === 0 ? typedTitle || "…" : title}
                            {index === 0 && typing && (
                                <motion.span
                                    aria-hidden="true"
                                    animate={reduceMotion ? undefined : { opacity: [1, 0, 1] }}
                                    transition={{ repeat: Infinity, duration: 0.9 }}
                                    className="ml-0.5 inline-block h-4 w-px bg-primary align-[-0.15em]"
                                />
                            )}
                            {(index > 0 || !typing) && "”"}
                        </p>
                    ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                    {plan.reading.count > 1 && `${plan.reading.count} readings · `}
                    {plan.reading.minutes} min · {plan.levelLabel} · about {plan.reading.topicLabel}
                </p>
                <div className="mt-2.5 space-y-1.5" aria-hidden="true">
                    {[0.9, 0.72, 0.55].map((width, index) => (
                        <motion.div
                            key={index}
                            initial={reduceMotion ? false : { scaleX: 0, opacity: 0 }}
                            animate={{ scaleX: 1, opacity: 0.55 }}
                            transition={{ delay: reduceMotion ? 0 : 0.5 + index * 0.6, duration: 0.8, ease: EASE_OUT }}
                            className="h-1.5 origin-left rounded-full bg-muted"
                            style={{ width: `${width * 100}%` }}
                        />
                    ))}
                </div>
            </div>
        </SectionShell>
    );
}

function PlanSection({
    plan,
    collapsedOnMobile,
    reduceMotion,
}: {
    plan: GettingReadyPlan;
    collapsedOnMobile: boolean;
    reduceMotion: boolean;
}) {
    const icons: Record<GettingReadyPlan["activities"][number]["icon"], LucideIcon> = {
        terms: Languages,
        reading: BookOpen,
        coach: MessagesSquare,
    };
    return (
        <SectionShell
            icon={CalendarCheck}
            title="Today’s Activities"
            reduceMotion={reduceMotion}
            collapsedOnMobile={collapsedOnMobile}
            collapsedLabel="Today, planned"
        >
            <ul className="space-y-2.5">
                {plan.activities.map((activity, index) => {
                    const Icon = icons[activity.icon];
                    return (
                        <motion.li
                            key={activity.title}
                            initial={reduceMotion ? false : { opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: reduceMotion ? 0 : 0.3 + index * 0.55, duration: 0.4, ease: EASE_OUT }}
                            className="flex items-start gap-3"
                        >
                            <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                            <div className="min-w-0">
                                <p className="text-sm font-medium leading-5">{activity.title}</p>
                                <p className="text-xs text-muted-foreground">{activity.detail}</p>
                            </div>
                        </motion.li>
                    );
                })}
            </ul>
        </SectionShell>
    );
}

function CoachSection({ plan, reduceMotion }: { plan: GettingReadyPlan; reduceMotion: boolean }) {
    const greeting = plan.dressing.greeting;
    const [chars, setChars] = useState(reduceMotion ? greeting.text.length : 0);
    const typing = chars < greeting.text.length;

    useEffect(() => {
        if (reduceMotion) {
            setChars(greeting.text.length);
            return;
        }
        const start = performance.now();
        const duration = Math.min(2600, greeting.text.length * 85);
        const interval = window.setInterval(() => {
            const progress = Math.min(1, (performance.now() - start) / duration);
            setChars(Math.round(progress * greeting.text.length));
            if (progress >= 1) window.clearInterval(interval);
        }, 50);
        return () => window.clearInterval(interval);
    }, [greeting.text, reduceMotion]);

    return (
        <SectionShell icon={MessagesSquare} title="Your coach" reduceMotion={reduceMotion}>
            <div className="flex items-center gap-3">
                <span
                    aria-hidden="true"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg leading-none"
                >
                    {plan.coachEmoji}
                </span>
                <div className="min-w-0">
                    <p className="text-sm">
                        <span className="font-medium">{plan.coachStyleTitle}</span>
                        <span className="text-muted-foreground"> · {plan.coachDaysLabel}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{plan.coachTone}</p>
                </div>
            </div>
            <div className="mt-2.5 rounded-xl bg-primary/[0.05] px-4 py-2.5">
                <p className="text-sm font-medium leading-6">
                    “{greeting.text.slice(0, chars)}
                    {typing && (
                        <motion.span
                            aria-hidden="true"
                            animate={reduceMotion ? undefined : { opacity: [1, 0, 1] }}
                            transition={{ repeat: Infinity, duration: 0.9 }}
                            className="ml-0.5 inline-block h-4 w-px bg-primary align-[-0.15em]"
                        />
                    )}
                    {!typing && "”"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{greeting.gloss}</p>
            </div>
        </SectionShell>
    );
}
