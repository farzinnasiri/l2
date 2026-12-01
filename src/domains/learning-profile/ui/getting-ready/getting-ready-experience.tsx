"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import type { FunctionReturnType } from "convex/server";
import { toast } from "sonner";
import {
    CalendarCheck,
    Check,
    Ear,
    Languages,
    MessagesSquare,
    PenLine,
    type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { L2Expression } from "@/platform/sensory/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { createWideEvent } from "@/platform/observability/wide-events";
import { api } from "../../../../../convex/_generated/api";
import {
    type GettingReadyBeatId,
    type GettingReadyPlan,
} from "./getting-ready-content";
import { FaceWithAccessory, LanguageAura } from "./getting-ready-effects";
import {
    GettingReadyPreparationPanel,
    ListenEcho,
    StatusLine,
    type TermPreparationState,
} from "./getting-ready-progress";
import { GettingReadyReveal } from "./getting-ready-reveal";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

import { preparationFailureMessage } from "./preparation-error";

const EASE_OUT = MOTION_EASE_OUT;
type PreparationStatus = NonNullable<
    FunctionReturnType<typeof api.domains.learning_profile.preparation_interface.get>
>["status"];

const BEAT_ICONS: Record<GettingReadyBeatId, LucideIcon> = {
    listen: Ear,
    terms: Languages,
    reading: PenLine,
    plan: CalendarCheck,
    coach: MessagesSquare,
};

const BEAT_EXPRESSIONS: Record<GettingReadyBeatId, L2Expression> = {
    listen: "thinking",
    terms: "thinking",
    reading: "playful",
    plan: "happy",
    coach: "winking",
};

function firstName(name?: string | null) {
    if (!name || name.includes("@")) return "";
    return name.trim().split(/[\s._-]+/).filter(Boolean)[0] ?? "";
}

function pad(value: number) {
    return String(value).padStart(2, "0");
}

export function GettingReadyExperience({
    plan,
    termPreparation,
    preparationStatus,
    preparationError,
    onRetryPreparation,
    onCompleteWelcome,
}: {
    plan: GettingReadyPlan;
    termPreparation: TermPreparationState;
    preparationStatus: PreparationStatus | null;
    preparationError: string | null;
    onRetryPreparation: () => Promise<unknown>;
    onCompleteWelcome: (startEverydayJourney: boolean) => Promise<void>;
}) {
    const router = useRouter();
    const reduceMotion = useReducedMotion() === true;
    const { playSound } = useSoundEffects();
    const [finishing, setFinishing] = useState(false);
    const [retrying, setRetrying] = useState(false);
    const [retryFailed, setRetryFailed] = useState(false);

    useEffect(() => {
        if (preparationError) console.error("Learning Profile preparation failed:", preparationError);
    }, [preparationError]);

    async function retryPreparation() {
        if (retrying) return;
        setRetrying(true);
        setRetryFailed(false);
        try { await onRetryPreparation(); }
        catch (error) {
            console.error("Learning Profile preparation retry failed:", error);
            setRetryFailed(true);
        } finally { setRetrying(false); }
    }

    const beats = plan.beats;
    const [beatIndex, setBeatIndex] = useState(0);
    const [revealed, setRevealed] = useState(false);
    const [termsFound, setTermsFound] = useState(0);
    const [typedChars, setTypedChars] = useState(0);
    const revealSoundPlayed = useRef(false);
    const termsTicked = useRef(1);
    const activeBeat = beats[Math.min(beatIndex, beats.length - 1)];
    const name = firstName(plan.learnerName);

    useEffect(() => {
        createWideEvent("getting_ready_view")
            .set("getting_ready.language", plan.languageCode)
            .success()
            .emit();
    }, [plan.languageCode]);

    // Beat advancement: each beat mirrors one real pipeline stage.
    useEffect(() => {
        if (revealed) return;
        if (activeBeat.id === "terms" && termPreparation.status !== "success") return;
        if (activeBeat.id === "reading"
            && preparationStatus !== "preparing_plan"
            && preparationStatus !== "ready") return;
        if ((activeBeat.id === "plan" || activeBeat.id === "coach")
            && preparationStatus !== "ready") return;
        const timer = window.setTimeout(() => {
            if (beatIndex >= beats.length - 1) {
                setRevealed(true);
                return;
            }
            playSound("overlay.expand");
            setBeatIndex((index) => index + 1);
        }, activeBeat.durationMs);
        return () => window.clearTimeout(timer);
    }, [
        activeBeat.durationMs,
        activeBeat.id,
        beatIndex,
        beats.length,
        playSound,
        preparationStatus,
        revealed,
        termPreparation.status,
    ]);

    // Terms accumulate organically during the terms beat.
    useEffect(() => {
        if (beatIndex < 1) return;
        if (termPreparation.status !== "success") {
            setTermsFound(0);
            return;
        }
        if (beatIndex > 1 || reduceMotion) {
            setTermsFound(plan.termCount);
            return;
        }
        const start = performance.now();
        const duration = beats[1].durationMs - 800;
        const interval = window.setInterval(() => {
            const progress = Math.min(1, (performance.now() - start) / duration);
            const eased = 1 - Math.pow(1 - progress, 2);
            setTermsFound(Math.round(eased * plan.termCount));
            if (progress >= 1) window.clearInterval(interval);
        }, 110);
        return () => window.clearInterval(interval);
    }, [beatIndex, beats, plan.termCount, reduceMotion, termPreparation.status]);

    // A quiet tick each time another chosen term lands in the panel.
    useEffect(() => {
        if (beatIndex !== 1 || reduceMotion) return;
        const visible = Math.max(1, Math.floor((termsFound / plan.termCount) * plan.starterTerms.length));
        if (visible > termsTicked.current) {
            termsTicked.current = visible;
            playSound("interaction.subtle");
        }
    }, [beatIndex, termsFound, plan.termCount, plan.starterTerms.length, playSound, reduceMotion]);

    // The reading title types out during the reading beat.
    useEffect(() => {
        if (beatIndex < 2) return;
        const title = plan.reading.title;
        if (beatIndex > 2 || reduceMotion) {
            setTypedChars(title.length);
            return;
        }
        const start = performance.now();
        const duration = Math.min(3400, beats[2].durationMs - 900);
        const interval = window.setInterval(() => {
            const progress = Math.min(1, (performance.now() - start) / duration);
            setTypedChars(Math.round(progress * title.length));
            if (progress >= 1) window.clearInterval(interval);
        }, 60);
        return () => window.clearInterval(interval);
    }, [beatIndex, beats, plan.reading.title, reduceMotion]);

    // Reveal: the peak moment earns the hero sound.
    useEffect(() => {
        if (!revealed || revealSoundPlayed.current) return;
        revealSoundPlayed.current = true;
        playSound("hero.milestone");
        createWideEvent("getting_ready_reveal")
            .set("getting_ready.language", plan.languageCode)
            .set("getting_ready.terms", plan.termCount)
            .success()
            .emit();
    }, [plan.languageCode, plan.termCount, playSound, revealed]);

    const progressTarget = revealed ? 100 : ((beatIndex + 0.85) / beats.length) * 100;
    const faceExpression: L2Expression = revealed ? "excited" : BEAT_EXPRESSIONS[activeBeat.id];
    const headline = revealed
        ? name
            ? `${name}, your ${plan.languageLabel} is ready.`
            : `Your ${plan.languageLabel} is ready.`
        : name
            ? `Give me a minute, ${name}.`
            : "Give me a minute.";

    const finishWelcome = async (startEverydayJourney: boolean) => {
        if (finishing) return;
        setFinishing(true);
        try {
            await onCompleteWelcome(startEverydayJourney);
            createWideEvent("getting_ready_first_action")
                .set("getting_ready.destination", "home")
                .set("getting_ready.everyday_1000", startEverydayJourney)
                .success()
                .emit();
            playSound("navigation.forward");
            router.push("/home");
        } catch (error) {
            setFinishing(false);
            if (startEverydayJourney) playSound("notification.error");
            console.error("Learning Profile welcome could not finish:", error);
            toast.error("Could not finish your personalized setup. Please try again.");
        }
    };

    return (
        <main className="relative h-dvh overflow-hidden bg-background text-foreground lg:h-auto lg:min-h-dvh lg:overflow-x-hidden">
            <LanguageAura
                flag={plan.dressing.flag}
                progress={revealed ? 1 : (beatIndex + 1) / beats.length}
                revealed={revealed}
                reduceMotion={reduceMotion}
            />

            <div className="relative mx-auto flex h-full w-full max-w-6xl flex-col px-5 sm:px-8 lg:min-h-dvh lg:px-10">
                <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border/70 py-3.5 sm:py-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Setting up your {plan.languageLabel}
                    </p>
                    <p className="text-xs font-semibold tabular-nums text-muted-foreground">
                        {revealed ? plan.languageFlag : `${pad(beatIndex + 1)} / ${pad(beats.length)}`}
                    </p>
                </header>
                <div
                    className="h-0.5 w-full shrink-0 overflow-hidden bg-muted/60"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progressTarget)}
                >
                    <motion.div
                        className="h-full"
                        style={{
                            width: `${progressTarget}%`,
                            backgroundImage: `linear-gradient(90deg, ${plan.dressing.flag[0]}, ${plan.dressing.flag[1]}, ${plan.dressing.flag[2]}, ${plan.dressing.flag[0]})`,
                            backgroundSize: "200% 100%",
                            backgroundPositionX: "0%",
                            transition: `width ${revealed ? 320 : activeBeat.durationMs}ms linear`,
                        }}
                        animate={reduceMotion ? undefined : { backgroundPositionX: ["0%", "200%"] }}
                        transition={{ backgroundPositionX: { repeat: Infinity, duration: 3.2, ease: "linear" } }}
                    />
                </div>

                <AnimatePresence mode="wait">
                    {!revealed ? (
                        <motion.div
                            key="working"
                            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
                            transition={{ duration: 0.28, ease: EASE_OUT }}
                            className="flex min-h-0 flex-1 flex-col gap-4 py-4 lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-14 lg:py-12"
                        >
                            <section className="flex min-w-0 shrink-0 flex-col items-center text-center lg:items-start lg:text-left">
                                <motion.div
                                    key={faceExpression}
                                    initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.4, ease: EASE_OUT }}
                                >
                                    <FaceWithAccessory
                                        expression={faceExpression}
                                        accessory={plan.dressing.accessory}
                                        showAccessory={activeBeat.id === "listen" || activeBeat.id === "coach"}
                                        reduceMotion={reduceMotion}
                                        faceClassName="!w-16 sm:!w-20 lg:!w-[clamp(8.5rem,14vw,11rem)]"
                                    />
                                </motion.div>
                                <h1 className="mt-3 text-balance text-2xl font-bold tracking-[-0.045em] sm:text-3xl lg:mt-7 lg:text-4xl xl:text-5xl">
                                    {headline}
                                </h1>
                                {/* Fixed-height narrative area: beats swap 1–4 line texts (plus the listen
                                    echo chips), and a stable box keeps everything below from shifting. */}
                                <div className="min-h-[9rem] sm:min-h-[8rem] lg:min-h-[9rem]">
                                    <AnimatePresence mode="wait">
                                        <motion.p
                                            key={activeBeat.id}
                                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                                            transition={{ duration: 0.24, ease: EASE_OUT }}
                                            className="mt-2 max-w-md text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7 lg:mt-4 lg:text-lg lg:leading-8"
                                            aria-live="polite"
                                        >
                                            {activeBeat.id === "listen" ? (
                                                <ListenEcho plan={plan} reduceMotion={reduceMotion} playSound={playSound} />
                                            ) : (
                                                activeBeat.narrative
                                            )}
                                        </motion.p>
                                    </AnimatePresence>
                                </div>

                                {activeBeat.id === "listen" ? (
                                    <div className="mt-2.5 h-5 lg:mt-3.5" aria-hidden="true" />
                                ) : (
                                    <StatusLine key={activeBeat.id} lines={activeBeat.statusLines} reduceMotion={reduceMotion} />
                                )}
                                {(preparationStatus === "failed" || retryFailed) && (
                                    <div className="mt-2.5">
                                        <p className="text-xs text-destructive">
                                            {preparationFailureMessage(plan.languageLabel)}
                                        </p>
                                        <Button variant="outline" size="sm" className="mt-2" disabled={retrying} onClick={() => void retryPreparation()}>
                                            {retrying ? "Retrying…" : "Try again"}
                                        </Button>
                                    </div>
                                )}

                                <div className="hidden w-full lg:block">
                                    <ol className="mt-8 w-full max-w-md space-y-1">
                                        {beats.map((beat, index) => {
                                            const Icon = BEAT_ICONS[beat.id];
                                            const status = index < beatIndex ? "done" : index === beatIndex ? "active" : "pending";
                                            return (
                                                <li
                                                    key={beat.id}
                                                    className={cn(
                                                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-[var(--duration-ui)]",
                                                        status === "active" && "bg-primary/[0.06] font-medium text-foreground",
                                                        status === "done" && "text-muted-foreground",
                                                        status === "pending" && "text-muted-foreground/55",
                                                    )}
                                                >
                                                    <span className="flex size-6 shrink-0 items-center justify-center">
                                                        {status === "done" ? (
                                                            <Check className="size-4 text-success" />
                                                        ) : status === "active" ? (
                                                            <span className="size-3.5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
                                                        ) : (
                                                            <Icon className="size-4" />
                                                        )}
                                                    </span>
                                                    {beat.label}
                                                </li>
                                            );
                                        })}
                                    </ol>
                                    <p className="mt-5 max-w-md text-xs leading-5 text-muted-foreground/75">
                                        {termPreparation.status === "success"
                                            ? "Your generated Terms are saved in your library."
                                            : "Your generated Terms will be saved to your library."}
                                    </p>
                                </div>
                            </section>

                            <GettingReadyPreparationPanel
                                plan={plan}
                                beatIndex={beatIndex}
                                termsFound={termsFound}
                                typedChars={typedChars}
                                reduceMotion={reduceMotion}
                                termPreparation={termPreparation}
                                onRetryPreparation={onRetryPreparation}
                            />

                            <div className="flex shrink-0 items-center justify-center gap-2 pb-1 lg:hidden">
                                {beats.map((beat, index) => (
                                    <span
                                        key={beat.id}
                                        className={cn(
                                            "h-1.5 rounded-full transition-[width,background-color] duration-[var(--duration-surface)] ease-[var(--ease-out-quint)]",
                                            index < beatIndex && "w-1.5 bg-primary/50",
                                            index === beatIndex && "w-6 bg-primary",
                                            index > beatIndex && "w-1.5 bg-muted-foreground/25",
                                        )}
                                    />
                                ))}
                                <span className="ml-2 text-xs font-medium text-muted-foreground">
                                    {activeBeat.shortLabel}
                                </span>
                            </div>
                        </motion.div>
                    ) : (
                        <GettingReadyReveal
                            key="reveal"
                            plan={plan}
                            headline={headline}
                            reduceMotion={reduceMotion}
                            onChoose={finishWelcome}
                            finishing={finishing}
                            termsReady={termPreparation.status === "success"}
                        />
                    )}
                </AnimatePresence>
            </div>

        </main>
    );
}
