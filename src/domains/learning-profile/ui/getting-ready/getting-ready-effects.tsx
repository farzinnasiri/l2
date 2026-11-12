"use client";

import { AnimatePresence, motion, type TargetAndTransition } from "framer-motion";
import { cn } from "@/lib/utils";
import { L2Face, type L2Expression } from "@/platform/sensory/l2-face/l2-face";
import type { L2FaceColors } from "@/platform/sensory/l2-face/l2-face";
import type { LanguageDressing } from "./getting-ready-content";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const EASE_OUT = MOTION_EASE_OUT;

/**
 * Ambient background for the getting-ready experience: three slow-drifting
 * fields in the language's flag colors. They gather and brighten as the
 * pipeline completes, so the room itself reacts to the system's state.
 */
export function LanguageAura({
    flag,
    progress,
    revealed,
    reduceMotion,
}: {
    flag: [string, string, string];
    /** 0..1 pipeline progress; the aura slowly gathers as work completes. */
    progress: number;
    revealed: boolean;
    reduceMotion: boolean;
}) {
    const gather = revealed ? 1 : Math.min(0.55, progress * 0.55);
    const opacity = revealed ? 0.26 : 0.13 + progress * 0.05;
    const blobs: {
        color: string;
        className: string;
        drift: { x: number[]; y: number[] };
        duration: number;
    }[] = [
        {
            color: flag[0],
            className: "-left-[18%] -top-[22%] h-[85vmin] w-[85vmin]",
            drift: { x: [0, 48, -24, 0], y: [0, 30, 52, 0] },
            duration: 26,
        },
        {
            color: flag[2],
            className: "-bottom-[24%] -right-[16%] h-[80vmin] w-[80vmin]",
            drift: { x: [0, -56, 28, 0], y: [0, -34, -52, 0] },
            duration: 31,
        },
        {
            color: flag[1],
            className: "left-[28%] top-[30%] h-[70vmin] w-[70vmin]",
            drift: { x: [0, 36, -40, 0], y: [0, -44, 24, 0] },
            duration: 36,
        },
    ];
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {blobs.map((blob, index) => (
                <motion.div
                    key={index}
                    className={cn("absolute rounded-full", blob.className)}
                    style={{
                        background: `radial-gradient(closest-side, ${blob.color}, transparent)`,
                        filter: "blur(70px)",
                    }}
                    initial={false}
                    animate={{
                        x: reduceMotion ? 0 : blob.drift.x,
                        y: reduceMotion ? 0 : blob.drift.y,
                        scale: 1.15 - gather * 0.15,
                        opacity,
                    }}
                    transition={{
                        x: { repeat: Infinity, duration: blob.duration, ease: "easeInOut" },
                        y: { repeat: Infinity, duration: blob.duration, ease: "easeInOut" },
                        scale: { duration: 1.6, ease: EASE_OUT },
                        opacity: { duration: 1.2, ease: EASE_OUT },
                    }}
                />
            ))}
        </div>
    );
}

/**
 * L2's face plus the language's landing-page accessory. The accessory is
 * presence-animated: it arrives, leaves while L2 is heads-down working, and
 * returns for the celebration.
 */
export function FaceWithAccessory({
    expression,
    colors,
    showAccessory,
    accessory,
    faceClassName,
    className,
    reduceMotion,
}: {
    expression: L2Expression;
    colors?: L2FaceColors;
    showAccessory: boolean;
    accessory: LanguageDressing["accessory"];
    faceClassName?: string;
    className?: string;
    reduceMotion: boolean;
}) {
    return (
        <div className={cn("relative w-fit", className)}>
            <L2Face expression={expression} colors={colors} size="card" className={faceClassName} />
            <AnimatePresence>
                {showAccessory && <LanguageAccessory key={accessory} accessory={accessory} reduceMotion={reduceMotion} />}
            </AnimatePresence>
        </div>
    );
}

function LanguageAccessory({
    accessory,
    reduceMotion,
}: {
    accessory: LanguageDressing["accessory"];
    reduceMotion: boolean;
}) {
    const presence = reduceMotion
        ? REDUCED_ACCESSORY_MOTION
        : ACCESSORY_MOTION[accessory];
    return (
        <motion.span
            aria-hidden="true"
            className={cn("pointer-events-none absolute z-10 block", ACCESSORY_POSITION[accessory])}
            initial={presence.initial}
            animate={presence.animate}
            exit={presence.exit}
            transition={{ duration: 0.45, ease: EASE_OUT }}
        >
            {ACCESSORY_ART[accessory]}
        </motion.span>
    );
}

const REDUCED_ACCESSORY_MOTION = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
} satisfies { initial: TargetAndTransition; animate: TargetAndTransition; exit: TargetAndTransition };

const ACCESSORY_POSITION: Record<LanguageDressing["accessory"], string> = {
    mustache: "left-1/2 top-[58%] w-[49%] -translate-x-1/2",
    glasses: "left-1/2 top-[31%] w-[70%] -translate-x-1/2",
    carnation: "-right-[6%] -top-[1%] w-[32%] rotate-[11deg]",
    scarf: "left-1/2 top-[76%] w-[82%] -translate-x-1/2 -rotate-2",
};

const ACCESSORY_MOTION: Record<
    LanguageDressing["accessory"],
    { initial: TargetAndTransition; animate: TargetAndTransition; exit: TargetAndTransition }
> = {
    mustache: {
        initial: { opacity: 0, y: 10, rotate: -7, scale: 0.72 },
        animate: { opacity: 1, y: 0, rotate: 0, scale: 1 },
        exit: { opacity: 0, y: 8, rotate: 5, scale: 0.82 },
    },
    glasses: {
        initial: { opacity: 0, y: -12, scale: 0.9 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -10, scale: 0.94 },
    },
    carnation: {
        initial: { opacity: 0, scale: 0.5, rotate: 24 },
        animate: { opacity: 1, scale: 1, rotate: 11 },
        exit: { opacity: 0, scale: 0.7, rotate: 20 },
    },
    scarf: {
        initial: { opacity: 0, y: 14, scale: 0.9 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 10, scale: 0.94 },
    },
};

/**
 * The same accessory artwork L2 wears on the landing page, kept as plain SVG
 * so it can travel with the face here.
 */
const ACCESSORY_ART: Record<LanguageDressing["accessory"], React.ReactNode> = {
    mustache: (
        <svg viewBox="0 0 160 64" focusable="false" className="block h-auto w-full overflow-visible" style={{ filter: "drop-shadow(0 0.08rem 0 rgba(0,0,0,0.18))" }}>
            <path
                d="M80 29C68 10 52 12 40 24 29 35 17 34 5 20c0 22 19 36 38 28 15-6 25-16 37-19 12 3 22 13 37 19 19 8 38-6 38-28-12 14-24 15-35 4-12-12-28-14-40 5Z"
                fill="oklch(0.2 0.02 55)"
            />
            <path d="M71 28c3-6 15-6 18 0-3 7-15 7-18 0Z" fill="oklch(0.25 0.025 55)" />
        </svg>
    ),
    glasses: (
        <svg
            viewBox="0 0 180 64"
            focusable="false"
            className="block h-auto w-full overflow-visible"
            fill="color-mix(in oklch, oklch(0.18 0.01 72) 5%, transparent)"
            stroke="oklch(0.18 0.01 72)"
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M10 18 3 12M170 18l7-6" />
            <rect x="12" y="14" width="62" height="38" rx="15" />
            <rect x="106" y="14" width="62" height="38" rx="15" />
            <path d="M74 27c10-8 22-8 32 0" />
        </svg>
    ),
    carnation: (
        <svg viewBox="0 0 100 120" focusable="false" className="block h-auto w-full overflow-visible" style={{ filter: "drop-shadow(0 0.3rem 0.3rem rgba(0,0,0,0.16))" }}>
            <path d="M50 55c1 26 10 39 25 57M58 82c10-1 18-7 22-15" fill="none" stroke="oklch(0.42 0.13 148)" strokeWidth={7} strokeLinecap="round" />
            <path d="M59 84c13-2 22-9 25-20-13 1-22 8-25 20Z" fill="oklch(0.52 0.15 148)" />
            <g fill="oklch(0.56 0.22 25)" stroke="oklch(0.44 0.2 24)" strokeWidth={2}>
                <circle cx="50" cy="34" r="19" />
                <circle cx="31" cy="39" r="17" />
                <circle cx="69" cy="39" r="17" />
                <circle cx="39" cy="21" r="16" />
                <circle cx="61" cy="21" r="16" />
                <circle cx="50" cy="42" r="17" />
            </g>
            <circle cx="50" cy="34" r="12" fill="oklch(0.68 0.2 29)" />
        </svg>
    ),
    scarf: (
        <svg viewBox="0 0 220 105" focusable="false" className="block h-auto w-full overflow-visible" style={{ filter: "drop-shadow(0 0.35rem 0.25rem rgba(0,0,0,0.15))" }}>
            <path d="M27 18c39 27 127 29 166 0l-9 37c-42 22-106 22-148 0L27 18Z" fill="oklch(0.96 0.015 92)" stroke="oklch(0.78 0.035 92)" strokeWidth={2} />
            <path d="M47 35c38 17 88 20 126 7-36 27-92 31-137 13l11-20Z" fill="oklch(0.49 0.16 151)" />
            <path d="m143 56 38-4-11 48-24-19Z" fill="oklch(0.49 0.16 151)" />
            <path d="m171 53 23-4 7 43-31 8Z" fill="oklch(0.55 0.2 27)" />
            <path d="M140 49c13-6 30-3 38 7-5 13-22 19-37 11-5-7-5-12-1-18Z" fill="oklch(0.96 0.015 92)" stroke="oklch(0.72 0.04 92)" strokeWidth={2} />
        </svg>
    ),
};
