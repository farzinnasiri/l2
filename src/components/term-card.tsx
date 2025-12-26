"use client";

import { Term } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { motion, PanInfo, useAnimation } from "framer-motion";
import { Trash2 } from "lucide-react";
import { useState, useRef } from "react";

export function TermCard({ term, onDelete }: { term: Term, onDelete?: (id: string) => void }) {
    const router = useRouter();
    const controls = useAnimation();
    const [swiped, setSwiped] = useState(false);
    // Track if a drag is occurring to prevent click
    const isDragging = useRef(false);

    const handleDragStart = () => {
        isDragging.current = true;
    };

    const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        // Small timeout to ensure onClick sees the 'true' state, then reset
        setTimeout(() => {
            isDragging.current = false;
        }, 50);

        // If dragged significantly to left, snap open
        if (info.offset.x < -100) {
            controls.start({ x: -100 });
            setSwiped(true);
        } else {
            // Otherwise snap back
            controls.start({ x: 0 });
            setSwiped(false);
        }
    };

    return (
        <div className="relative mb-3 overflow-hidden rounded-lg">
            {/* Background Action Layer */}
            <div className="absolute inset-y-0 right-0 bg-red-500 w-full flex justify-end items-center pr-6 rounded-lg">
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        // Add small delay to prevent event propagation from immediately closing the dialog
                        // caused by React Portal event bubbling quirks
                        setTimeout(() => {
                            if (onDelete) onDelete(term.id);
                        }, 10);
                    }}
                    className="flex items-center text-white font-medium"
                >
                    <Trash2 className="h-5 w-5 mr-1" />
                    Delete
                </button>
            </div>

            {/* Swipeable Foreground */}
            <motion.div
                drag="x"
                dragConstraints={{ left: -100, right: 0 }}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                animate={controls}
                className="relative bg-card z-10 rounded-lg border shadow-sm hover:shadow-md transition-shadow"
                style={{ touchAction: "none" }}
            >
                <Card
                    className="cursor-pointer rounded-lg border-none shadow-none"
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
                        <div>
                            <h3 className="font-medium text-lg">{term.term}</h3>
                            <p className="text-muted-foreground">{term.termTranslation}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                            <Badge variant={term.status >= 4 ? "default" : "secondary"} className="w-fit">
                                Level {term.status}
                            </Badge>
                            <div className="text-xs text-muted-foreground">
                                {term.reviewCount} reviews
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    )
}
