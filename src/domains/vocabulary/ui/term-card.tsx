"use client";

import Link from "next/link";
import type { Term } from "@/domains/vocabulary/model";
import { Button } from "@/components/ui/button";
import { LevelProgressRing } from "@/domains/vocabulary/ui/level-progress-ring";
import { formatReviewCount, termStatusDisplay } from "@/domains/vocabulary/ui/term-status";
import { AnimatePresence, motion, PanInfo, useAnimation, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { MessageCircle, Trash2, Star } from "lucide-react";
import { useState, useRef } from "react";
import { TTSPlayButton } from "@/platform/audio/tts-play-button";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { everydayBand } from "@/domains/vocabulary/everyday-journey";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

interface TermCardProps {
    term: Term;
    onDelete?: (id: string) => void;
    onFavorite?: (id: string, favorite: boolean) => void;
    onLabels?: (id: string, labels: string[]) => void;
    onTalk?: (id: string) => void;
}

const SWIPE_DISTANCE = 80;
const SWIPE_COMMIT = 60;

/**
 * A Term row. The Term title is the only navigation target; its stretched
 * hit area covers the card while sibling actions (pronunciation, labels,
 * Talk, swipe actions) sit above it. This keeps every nested control's
 * keyboard activation independent of card navigation.
 */
export function TermCard({ term, onDelete, onFavorite, onLabels, onTalk }: TermCardProps) {
    const controls = useAnimation();
    const reduceMotion = useReducedMotion();
    const { playSound } = useSoundEffects();
    const { language } = useLanguage();
    const [swiped, setSwiped] = useState<"left" | "right" | null>(null);
    const [labelDraft, setLabelDraft] = useState("");
    const isDragging = useRef(false);
    const status = termStatusDisplay(term.status);

    const x = useMotionValue(0);
    const deleteWidth = useTransform(x, [0, -100], [0, SWIPE_DISTANCE], { clamp: true });
    const deleteOpacity = useTransform(x, [0, -40, -60], [0, 0, 1], { clamp: true });
    const favoriteWidth = useTransform(x, [0, 100], [0, SWIPE_DISTANCE], { clamp: true });
    const favoriteOpacity = useTransform(x, [0, 40, 60], [0, 0, 1], { clamp: true });

    const settle = () => {
        void controls.start({ x: 0 });
        setSwiped(null);
    };

    const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        window.setTimeout(() => {
            isDragging.current = false;
        }, 50);

        if (info.offset.x < -SWIPE_COMMIT && onDelete) {
            playSound("interaction.subtle");
            void controls.start({ x: -SWIPE_DISTANCE });
            setSwiped("left");
        } else if (info.offset.x > SWIPE_COMMIT && onFavorite) {
            playSound("interaction.subtle");
            void controls.start({ x: SWIPE_DISTANCE });
            setSwiped("right");
        } else {
            settle();
        }
    };

    const handleFavorite = () => {
        if (isDragging.current) return;
        onFavorite?.(term.id, !term.favorite);
        settle();
    };

    const handleDelete = () => {
        if (isDragging.current) return;
        // The owner confirms the deletion; the row returns to rest either way.
        onDelete?.(term.id);
        settle();
    };

    return (
        <div className="relative rounded-xl">
            {onDelete && (
                <motion.div
                    className="absolute inset-y-0 right-0 z-0 flex items-center justify-center rounded-xl bg-destructive"
                    style={{ width: deleteWidth, opacity: deleteOpacity }}
                >
                    <button
                        type="button"
                        aria-label={`Delete ${term.term}`}
                        onClick={handleDelete}
                        className="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                        tabIndex={swiped === "left" ? 0 : -1}
                    >
                        <Trash2 className="size-5" />
                    </button>
                </motion.div>
            )}

            {onFavorite && (
                <motion.div
                    className="absolute inset-y-0 left-0 z-0 flex items-center justify-center rounded-xl bg-learning-warning"
                    style={{ width: favoriteWidth, opacity: favoriteOpacity }}
                >
                    <button
                        type="button"
                        aria-label={term.favorite ? `Remove ${term.term} from favorites` : `Add ${term.term} to favorites`}
                        onClick={handleFavorite}
                        className="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                        tabIndex={swiped === "right" ? 0 : -1}
                    >
                        <Star className={cn("size-5", term.favorite && "fill-current")} />
                    </button>
                </motion.div>
            )}

            <motion.div
                drag={onDelete || onFavorite ? "x" : false}
                dragConstraints={{ left: onDelete ? -SWIPE_DISTANCE : 0, right: onFavorite ? SWIPE_DISTANCE : 0 }}
                dragElastic={0.05}
                dragMomentum={false}
                onDragStart={() => {
                    isDragging.current = true;
                }}
                onDragEnd={handleDragEnd}
                animate={controls}
                style={{ x, touchAction: "pan-y" }}
                onClickCapture={(event) => {
                    if (isDragging.current) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }
                    if (swiped) {
                        // A tap on an open row closes it instead of navigating.
                        const target = event.target as HTMLElement;
                        if (target.closest("a")) {
                            event.preventDefault();
                            event.stopPropagation();
                            settle();
                        }
                    }
                }}
                className="group relative z-10 select-none rounded-xl border bg-card shadow-xs transition-[box-shadow,border-color] duration-[var(--duration-fast)] hover:border-foreground/15"
            >
                <div className="flex items-center justify-between gap-3 px-3 py-3 sm:px-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <TTSPlayButton text={term.term} className="relative z-20 shrink-0" />
                        <div className="min-w-0">
                            <h3 className="flex items-center gap-1.5 break-words text-base font-medium sm:text-lg">
                                <AnimatePresence initial={false}>
                                    {term.favorite && (
                                        <motion.span
                                            initial={reduceMotion ? { opacity: 0 } : { scale: 0.8, rotate: -12, opacity: 0 }}
                                            animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                            exit={reduceMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
                                            transition={{ duration: 0.18, ease: MOTION_EASE_OUT }}
                                            className="shrink-0"
                                        >
                                            <Star className="size-3.5 fill-learning-warning text-learning-warning" aria-label="Favorite" />
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                                <Link
                                    href={`/term/${term.id}`}
                                    draggable={false}
                                    lang={language}
                                    onClick={() => playSound("navigation.forward")}
                                    className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"
                                >
                                    {term.term}
                                </Link>
                            </h3>
                            <p className="break-words text-sm text-muted-foreground sm:text-base">
                                {term.meanings?.[0]?.translation || "No translation"}
                                {term.meanings && term.meanings.length > 1 && (
                                    <span className="ml-1.5 whitespace-nowrap text-xs text-primary">
                                        +{term.meanings.length - 1} more
                                    </span>
                                )}
                            </p>
                            {(term.catalogTrack === "everyday_1000" || (term.labels ?? []).length > 0 || onLabels) && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                    {term.catalogTrack === "everyday_1000" && term.catalogPriority && (
                                        <span className="inline-flex rounded-full border border-primary/20 bg-primary/8 px-2 py-0.5 text-[11px] font-semibold text-primary">
                                            Everyday 1000 · {everydayBand(term.catalogPriority).label}
                                        </span>
                                    )}
                                    {(term.labels ?? []).map((label) => (
                                        <span key={label} className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                                            {label}
                                        </span>
                                    ))}
                                    {onLabels && (
                                        <form
                                            className="relative z-20 inline-flex"
                                            onSubmit={(event) => {
                                                event.preventDefault();
                                                const next = labelDraft.trim();
                                                if (!next) return;
                                                onLabels(term.id, [...(term.labels ?? []), next]);
                                                setLabelDraft("");
                                            }}
                                        >
                                            <input
                                                value={labelDraft}
                                                onChange={(event) => setLabelDraft(event.target.value)}
                                                onPointerDown={(event) => event.stopPropagation()}
                                                placeholder="+ Label"
                                                aria-label={`Add a label to ${term.term}`}
                                                enterKeyHint="done"
                                                className="h-6 w-20 rounded-full border border-transparent bg-transparent px-2 text-[11px] text-muted-foreground outline-none transition-colors placeholder:text-muted-foreground/80 hover:border-border focus-visible:border-ring focus-visible:bg-background"
                                            />
                                        </form>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                        {onTalk && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="relative z-20 size-10 rounded-full"
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={() => onTalk(term.id)}
                                aria-label={`Talk with L2 about ${term.term}`}
                            >
                                <MessageCircle className="size-4" />
                            </Button>
                        )}
                        <div className="hidden flex-col items-end leading-tight sm:flex">
                            <span className={cn("text-xs font-semibold", status.textClassName)}>{status.label}</span>
                            <span className="text-[11px] text-muted-foreground">{formatReviewCount(term.reviewCount)}</span>
                        </div>
                        <LevelProgressRing status={term.status} size={40} />
                    </div>
                </div>
            </motion.div>
        </div>
    );
}
