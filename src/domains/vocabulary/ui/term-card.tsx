"use client";

import type { Term } from "@/domains/vocabulary/model";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LevelProgressRing, levelConfig } from "@/domains/vocabulary/ui/level-progress-ring";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, PanInfo, useAnimation, useMotionValue, useTransform } from "framer-motion";
import { MessageCircle, Trash2, Star } from "lucide-react";
import { useState, useRef } from "react";
import { TTSPlayButton } from "@/platform/audio/tts-play-button";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { everydayBand } from "@/domains/vocabulary/everyday-journey";


interface TermCardProps {
    term: Term;
    onDelete?: (id: string) => void;
    onFavorite?: (id: string, favorite: boolean) => void;
    onLabels?: (id: string, labels: string[]) => void;
    onTalk?: (id: string) => void;
}

export function TermCard({ term, onDelete, onFavorite, onLabels, onTalk }: TermCardProps) {
    const router = useRouter();
    const controls = useAnimation();
    const { playSound } = useSoundEffects();
    const [swiped, setSwiped] = useState<"left" | "right" | null>(null);
    const [labelDraft, setLabelDraft] = useState("");
    // Track if a drag is occurring to prevent click
    const isDragging = useRef(false);

    // Motion values for smooth reveal
    const x = useMotionValue(0);

    // Delete action (swipe left - negative x)
    const deleteWidth = useTransform(x, [0, -100], [0, 80], { clamp: true });
    const deleteOpacity = useTransform(x, [0, -40, -60], [0, 0, 1], { clamp: true });

    // Favorite action (swipe right - positive x)
    const favoriteWidth = useTransform(x, [0, 100], [0, 80], { clamp: true });
    const favoriteOpacity = useTransform(x, [0, 40, 60], [0, 0, 1], { clamp: true });

    const handleDragStart = () => {
        isDragging.current = true;
    };

    const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        // Small timeout to ensure onClick sees the 'true' state, then reset
        setTimeout(() => {
            isDragging.current = false;
        }, 50);

        // Swipe left (delete)
        if (info.offset.x < -60) {
            playSound("interaction.subtle");
            controls.start({ x: -80 });
            setSwiped("left");
        }
        // Swipe right (favorite)
        else if (info.offset.x > 60) {
            playSound("interaction.subtle");
            controls.start({ x: 80 });
            setSwiped("right");
        }
        // Otherwise snap back
        else {
            controls.start({ x: 0 });
            setSwiped(null);
        }
    };

    const handleFavorite = () => {
        if (isDragging.current) return;
        setTimeout(() => {
            if (onFavorite) onFavorite(term.id, !term.favorite);
            controls.start({ x: 0 });
            setSwiped(null);
        }, 10);
    };

    const handleDelete = () => {
        if (isDragging.current) return;
        setTimeout(() => {
            if (onDelete) onDelete(term.id);
        }, 10);
    };

    const openTerm = () => {
        if (isDragging.current) return;

        if (swiped) {
            controls.start({ x: 0 });
            setSwiped(null);
            return;
        }

        router.push(`/term/${term.id}`);
    };

    return (
        <div className="relative mb-3 rounded-lg group">
            {/* Background Action Layer - DELETE (right side, revealed on swipe left) */}
            <motion.div
                className="absolute inset-y-0 right-0 bg-[#7a0115] flex justify-center items-center rounded-lg z-0"
                style={{
                    width: deleteWidth,
                    opacity: deleteOpacity
                }}
            >
	                <button
	                    type="button"
                        aria-label={`Delete ${term.term}`}
	                    onClick={(e) => {
	                        e.stopPropagation();
	                        handleDelete();
	                    }}
	                    className="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
	                    tabIndex={swiped === "left" ? 0 : -1}
	                >
	                    <Trash2 className="h-5 w-5" />
                </button>
            </motion.div>

            {/* Background Action Layer - FAVORITE (left side, revealed on swipe right) */}
            <motion.div
                className="absolute inset-y-0 left-0 bg-[#b8860b] flex justify-center items-center rounded-lg z-0"
                style={{
                    width: favoriteWidth,
                    opacity: favoriteOpacity
                }}
            >
	                <button
	                    type="button"
                        aria-label={term.favorite ? `Remove ${term.term} from favorites` : `Add ${term.term} to favorites`}
	                    onClick={(e) => {
	                        e.stopPropagation();
	                        handleFavorite();
	                    }}
	                    className="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
	                    tabIndex={swiped === "right" ? 0 : -1}
	                >
	                    <Star className={`h-5 w-5 ${term.favorite ? "fill-current" : ""}`} />
                </button>
            </motion.div>

            {/* Swipeable Foreground */}
            <motion.div
                drag="x"
                dragConstraints={{ left: -80, right: 80 }}
                dragElastic={0.05}
                dragMomentum={false}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
	                animate={controls}
	                style={{ x, touchAction: "pan-y" }}
                    role="link"
                    tabIndex={0}
                    aria-label={`Open ${term.term}`}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openTerm();
                        }
                    }}
	                className="relative bg-card z-10 rounded-lg border shadow-sm transition-shadow select-none hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
	            >
                <Card
                    className="cursor-pointer rounded-lg border-none shadow-none bg-transparent"
                    onClickCapture={(e) => {
                        // Check if drag just happened
                        if (isDragging.current) {
                            e.stopPropagation();
                            e.preventDefault();
                            return;
                        }
                    }}
	                    onClick={openTerm}
                >
                    <CardContent className="p-4 flex justify-between items-center gap-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                            <TTSPlayButton text={term.term} className="shrink-0" />
                            <div className="min-w-0">
                                <h3 className="font-medium text-lg flex items-center gap-1.5 break-words">
                                    <AnimatePresence initial={false}>
                                        {term.favorite && (
                                            <motion.span
                                                initial={{ transform: "scale(0.8) rotate(-12deg)", opacity: 0 }}
                                                animate={{ transform: "scale(1) rotate(0deg)", opacity: 1 }}
                                                exit={{ transform: "scale(0.9) rotate(8deg)", opacity: 0 }}
                                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                                className="shrink-0"
                                            >
                                                <Star className="h-3.5 w-3.5 fill-learning-warning text-learning-warning" />
                                            </motion.span>
                                        )}
                                    </AnimatePresence>
                                    {term.term}
                                </h3>
                                <p className="text-muted-foreground break-words">
                                    {term.meanings?.[0]?.translation || "No translation"}
                                    {term.meanings && term.meanings.length > 1 && (
                                        <span className="ml-1.5 text-xs text-primary whitespace-nowrap">
                                            +{term.meanings.length - 1} more
                                        </span>
                                    )}
                                </p>
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                    {term.catalogTrack === "everyday_1000" && term.catalogPriority && (
                                        <span className="inline-flex rounded-full border border-primary/20 bg-primary/8 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
                                            Everyday 1000 · {everydayBand(term.catalogPriority).label}
                                        </span>
                                    )}
                                    {(term.labels ?? []).map((label) => (
                                        <span key={label} className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                            {label}
                                        </span>
                                    ))}
                                    {onLabels && (
                                        <form
                                            className="inline-flex"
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
                                                placeholder="Add label"
                                                className="h-5 w-20 rounded-full border-0 bg-transparent px-2 text-[10px] text-muted-foreground outline-none placeholder:text-muted-foreground/70"
                                            />
                                        </form>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                            {onTalk && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-9 rounded-full"
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onClick={(event) => { event.stopPropagation(); onTalk(term.id); }}
                                    aria-label={`Talk with L2 about ${term.term}`}
                                >
                                    <MessageCircle className="size-4" />
                                </Button>
                            )}
                            <div className="hidden flex-col items-end leading-tight sm:flex">
                                <span
                                    className="text-xs font-semibold"
                                    style={{ color: levelConfig[term.status]?.color || levelConfig[0].color }}
                                >
                                    {levelConfig[term.status]?.text || "New"}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    {term.reviewCount} reviews
                                </span>
                            </div>
                            <LevelProgressRing status={term.status} size={44} />
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    )
}
