"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";

/**
 * App-wide motion baseline: when the learner asks the OS for reduced motion,
 * Motion skips transform and layout animation while keeping opacity and
 * color changes. Components with raw transform strings, layout effects or
 * repeating loops still branch on `useReducedMotion()` explicitly.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
