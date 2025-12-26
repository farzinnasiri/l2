"use client";

import { Term } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { LevelProgressRing, levelConfig } from "@/components/level-progress-ring";
import { useRouter } from "next/navigation";
import { motion, PanInfo, useAnimation, useMotionValue, useTransform } from "framer-motion";
import { Trash2 } from "lucide-react";
import { useState, useRef } from "react";
import { TTSPlayButton } from "@/components/tts-play-button";

export function TermCard({ term, onDelete }: { term: Term, onDelete?: (id: string) => void }) {
    const router = useRouter();
    const controls = useAnimation();
    const [swiped, setSwiped] = useState(false);
    // Track if a drag is occurring to prevent click
    const isDragging = useRef(false);

    // Motion values for smooth reveal
    const x = useMotionValue(0);
    // Transform x position to background width (0 to 120px as card moves from 0 to -100)
    const deleteWidth = useTransform(x, [0, -100], [0, 120], { clamp: true });
    // Transform x position to opacity (0 to 1 as card moves from -30 to -60)
    // Delayed start (-30) ensures no red peek at rest or during small jiggles
    const deleteOpacity = useTransform(x, [0, -40, -60], [0, 0, 1], { clamp: true });

    const handleDragStart = () => {
        isDragging.current = true;
    };

    const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        // Small timeout to ensure onClick sees the 'true' state, then reset
        setTimeout(() => {
            isDragging.current = false;
        }, 50);

        // If dragged significantly to left, snap open
        if (info.offset.x < -60) {
            controls.start({ x: -100 });
            setSwiped(true);
        } else {
            // Otherwise snap back
            controls.start({ x: 0 });
            setSwiped(false);
        }
    };

    return (
        <div className="relative mb-3 rounded-lg group">
            {/* Background Action Layer - revealed dynamically as user swipes */}
            <motion.div
                className="absolute inset-y-0 right-0 bg-[#7a0115] flex justify-end items-center pr-4 rounded-lg z-0"
                style={{
                    width: deleteWidth,
                    opacity: deleteOpacity
                }}
            >
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        // Prevent multi-clicks
                        if (isDragging.current) return;

                        setTimeout(() => {
                            if (onDelete) onDelete(term.id);
                        }, 10);
                    }}
                    className="flex items-center text-white font-medium whitespace-nowrap"
                    tabIndex={swiped ? 0 : -1}
                >
                    <Trash2 className="h-5 w-5 mr-1" />
                    Delete
                </button>
            </motion.div>

            {/* Swipeable Foreground */}
            <motion.div
                drag="x"
                dragConstraints={{ left: -100, right: 0 }}
                dragElastic={0.05}
                dragMomentum={false}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                animate={controls}
                style={{ x, touchAction: "pan-y" }}
                className="relative bg-card z-10 rounded-lg border shadow-sm hover:shadow-md transition-shadow select-none"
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
                    onClick={() => {
                        // Double check state
                        if (isDragging.current) return;

                        // If swiped open, close it on click instead of navigating
                        if (swiped) {
                            controls.start({ x: 0 });
                            setSwiped(false);
                        } else {
                            router.push(`/term/${term.id}`);
                        }
                    }}
                >
                    <CardContent className="p-4 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <TTSPlayButton text={term.term} />
                            <div>
                                <h3 className="font-medium text-lg">{term.term}</h3>
                                <p className="text-muted-foreground">
                                    {term.meanings?.[0]?.translation || "No translation"}
                                    {term.meanings && term.meanings.length > 1 && (
                                        <span className="ml-1.5 text-xs text-primary">
                                            +{term.meanings.length - 1} more
                                        </span>
                                    )}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="flex flex-col items-end leading-tight">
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
