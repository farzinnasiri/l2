"use client";

import { useCallback, useEffect, useRef } from "react";
import { isSettled, repulsionOffset, springStep, type Point, type SpringState } from "./glyph-drift";

type MarginGlyph = {
    character: string;
    side: "left" | "right";
    x: number;
    y: number;
    size: number;
    rotation: number;
    weight?: number;
};

const GLYPHS: MarginGlyph[] = [
    // Italian
    { character: "à", side: "left", x: 18, y: 8, size: 34, rotation: -8 },
    { character: "è", side: "right", x: 25, y: 14, size: 22, rotation: 7 },
    { character: "ì", side: "left", x: 48, y: 29, size: 19, rotation: 5 },
    { character: "ò", side: "right", x: 57, y: 37, size: 40, rotation: -5 },
    { character: "ù", side: "left", x: 12, y: 63, size: 26, rotation: -4 },
    { character: "ó", side: "right", x: 30, y: 62, size: 33, rotation: -6 },

    // German
    { character: "Ä", side: "right", x: 12, y: 6, size: 28, rotation: 6, weight: 600 },
    { character: "ö", side: "left", x: 64, y: 17, size: 43, rotation: 4 },
    { character: "ü", side: "right", x: 46, y: 55, size: 25, rotation: -7 },
    { character: "ß", side: "left", x: 31, y: 81, size: 38, rotation: 8 },
    { character: "ä", side: "right", x: 62, y: 78, size: 24, rotation: 7 },

    // French
    { character: "ç", side: "left", x: 8, y: 39, size: 29, rotation: -6 },
    { character: "é", side: "right", x: 68, y: 26, size: 31, rotation: 5 },
    { character: "ê", side: "left", x: 58, y: 51, size: 23, rotation: 8 },
    { character: "œ", side: "right", x: 14, y: 72, size: 44, rotation: -4 },
    { character: "ï", side: "left", x: 73, y: 93, size: 20, rotation: -7 },
    { character: "ô", side: "left", x: 38, y: 47, size: 27, rotation: 6 },

    // Spanish
    { character: "¿", side: "right", x: 66, y: 5, size: 38, rotation: 8, weight: 500 },
    { character: "ñ", side: "left", x: 24, y: 24, size: 31, rotation: -5 },
    { character: "á", side: "right", x: 7, y: 45, size: 21, rotation: -8 },
    { character: "í", side: "left", x: 78, y: 68, size: 18, rotation: 6 },
    { character: "¡", side: "right", x: 51, y: 87, size: 34, rotation: -5, weight: 500 },
    { character: "ú", side: "left", x: 15, y: 90, size: 22, rotation: -5 },

    // English typography and shared Latin punctuation
    { character: "&", side: "left", x: 65, y: 4, size: 26, rotation: 5 },
    { character: "’", side: "right", x: 34, y: 32, size: 45, rotation: -6 },
    { character: "W", side: "left", x: 4, y: 73, size: 24, rotation: -7, weight: 600 },
    { character: "R", side: "right", x: 76, y: 65, size: 20, rotation: 8, weight: 600 },
    { character: "th", side: "right", x: 22, y: 95, size: 18, rotation: 4 },
    { character: "»", side: "left", x: 55, y: 36, size: 30, rotation: -4, weight: 500 },
];

const DESKTOP_QUERY = "(min-width: 1024px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
/** How close the pointer has to get before a glyph reacts at all. */
const REPULSION_RADIUS = 210;
/** Maximum displacement, in px, at the very centre of the radius. */
const REPULSION_STRENGTH = 42;
const STIFFNESS = 0.14;
const DAMPING = 0.75;
const REST_EPSILON = 0.05;
/** Degrees of lean per px of horizontal displacement. */
const TILT_PER_PX = 0.1;

function restingTransform(glyph: MarginGlyph) {
    return `rotate(${glyph.rotation}deg)`;
}

/**
 * Makes the glyph field notice the pointer: glyphs lean away from the cursor
 * and spring back once it leaves.
 *
 * Desktop only — the gutters this draws into are `lg:` and up, so below that
 * breakpoint there is nothing to see and we never start the loop. The loop also
 * parks itself whenever every glyph has settled, so an idle dashboard costs
 * nothing.
 */
function useGlyphDrift(elements: React.RefObject<(HTMLSpanElement | null)[]>) {
    useEffect(() => {
        const desktop = window.matchMedia(DESKTOP_QUERY);
        const reduced = window.matchMedia(REDUCED_MOTION_QUERY);

        const springs: { x: SpringState; y: SpringState }[] = GLYPHS.map(() => ({
            x: { value: 0, velocity: 0 },
            y: { value: 0, velocity: 0 },
        }));
        let homes: (Point | null)[] = [];
        const pointer: Point & { active: boolean } = { x: 0, y: 0, active: false };
        let frame = 0;
        let running = false;
        let enabled = false;

        // Layout is only ever read here, never inside the animation loop.
        // Subtracting the live offset keeps the resting position correct even if
        // a glyph happens to be displaced while we re-measure.
        const measure = () => {
            homes = GLYPHS.map((_, index) => {
                const element = elements.current?.[index];
                if (!element) return null;
                const rect = element.getBoundingClientRect();
                return {
                    x: rect.left + rect.width / 2 - springs[index].x.value,
                    y: rect.top + rect.height / 2 - springs[index].y.value,
                };
            });
        };

        const step = () => {
            let awake = false;
            for (let index = 0; index < GLYPHS.length; index += 1) {
                const element = elements.current?.[index];
                const home = homes[index];
                if (!element || !home) continue;

                const target = pointer.active
                    ? repulsionOffset(home, pointer, REPULSION_RADIUS, REPULSION_STRENGTH)
                    : { x: 0, y: 0 };

                const spring = springs[index];
                const settled = isSettled(spring.x, target.x, REST_EPSILON)
                    && isSettled(spring.y, target.y, REST_EPSILON);
                if (settled) continue;

                spring.x = springStep(spring.x, target.x, STIFFNESS, DAMPING);
                spring.y = springStep(spring.y, target.y, STIFFNESS, DAMPING);
                awake = true;

                const tilt = GLYPHS[index].rotation + spring.x.value * TILT_PER_PX;
                element.style.transform =
                    `translate3d(${spring.x.value.toFixed(2)}px, ${spring.y.value.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
            }

            if (awake) {
                frame = requestAnimationFrame(step);
                return;
            }
            running = false;
        };

        const wake = () => {
            if (running || !enabled) return;
            running = true;
            frame = requestAnimationFrame(step);
        };

        const stop = () => {
            if (!running) return;
            cancelAnimationFrame(frame);
            running = false;
        };

        const rest = () => {
            stop();
            pointer.active = false;
            GLYPHS.forEach((glyph, index) => {
                springs[index] = { x: { value: 0, velocity: 0 }, y: { value: 0, velocity: 0 } };
                const element = elements.current?.[index];
                if (element) element.style.transform = restingTransform(glyph);
            });
        };

        const onPointerMove = (event: PointerEvent) => {
            // Coarse pointers get no benefit here and the gutters are hidden anyway.
            if (event.pointerType !== "mouse") return;
            pointer.x = event.clientX;
            pointer.y = event.clientY;
            pointer.active = true;
            wake();
        };

        const onPointerOut = (event: PointerEvent) => {
            if (event.relatedTarget !== null) return;
            pointer.active = false;
            wake();
        };

        const onResize = () => {
            measure();
            wake();
        };

        const onVisibilityChange = () => {
            if (document.hidden) {
                stop();
                return;
            }
            pointer.active = false;
            wake();
        };

        const enable = () => {
            if (enabled) return;
            enabled = true;
            measure();
            window.addEventListener("pointermove", onPointerMove, { passive: true });
            window.addEventListener("pointerout", onPointerOut, { passive: true });
            window.addEventListener("resize", onResize, { passive: true });
            document.addEventListener("visibilitychange", onVisibilityChange);
        };

        const disable = () => {
            if (!enabled) return;
            enabled = false;
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerout", onPointerOut);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("visibilitychange", onVisibilityChange);
            rest();
        };

        // A media query alone cannot stop a rAF loop, so reduced motion is gated
        // here rather than in CSS — and re-checked live if the preference flips.
        const sync = () => {
            if (desktop.matches && !reduced.matches) enable();
            else disable();
        };

        // Measure a frame after mount so the glyphs have been laid out.
        const initial = requestAnimationFrame(sync);
        desktop.addEventListener("change", sync);
        reduced.addEventListener("change", sync);

        return () => {
            cancelAnimationFrame(initial);
            desktop.removeEventListener("change", sync);
            reduced.removeEventListener("change", sync);
            disable();
            stop();
        };
    }, [elements]);
}

function MarginColumn({
    side,
    register,
}: {
    side: "left" | "right";
    register: (index: number, element: HTMLSpanElement | null) => void;
}) {
    return (
        <div
            className={`fixed inset-y-0 ${side}-0 hidden w-[max(4rem,calc((100vw-48rem)/2))] overflow-hidden lg:block`}
        >
            <div
                className="absolute inset-0"
                style={{
                    maskImage: side === "left"
                        ? "linear-gradient(90deg, black 0%, black 55%, transparent 100%)"
                        : "linear-gradient(90deg, transparent 0%, black 45%, black 100%)",
                    WebkitMaskImage: side === "left"
                        ? "linear-gradient(90deg, black 0%, black 55%, transparent 100%)"
                        : "linear-gradient(90deg, transparent 0%, black 45%, black 100%)",
                }}
            >
                {GLYPHS.map((glyph, index) => glyph.side !== side ? null : (
                    <span
                        key={`${side}-${glyph.character}-${index}`}
                        ref={(element) => { register(index, element); }}
                        className="absolute select-none text-foreground opacity-[0.12] will-change-transform dark:opacity-[0.09]"
                        style={{
                            left: `${glyph.x}%`,
                            top: `${glyph.y}%`,
                            fontFamily: "Iowan Old Style, Baskerville, Times New Roman, serif",
                            fontSize: `${glyph.size}px`,
                            fontWeight: glyph.weight ?? 400,
                            lineHeight: 1,
                            transform: restingTransform(glyph),
                        }}
                    >
                        {glyph.character}
                    </span>
                ))}
            </div>
        </div>
    );
}

export function LanguageGlyphBackground() {
    const elements = useRef<(HTMLSpanElement | null)[]>([]);
    const register = useCallback((index: number, element: HTMLSpanElement | null) => {
        elements.current[index] = element;
    }, []);

    useGlyphDrift(elements);

    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
            <MarginColumn side="left" register={register} />
            <MarginColumn side="right" register={register} />
        </div>
    );
}
