import { formatCount } from "@/lib/utils";
import { Activity, Check, GraduationCap, Sprout, Star, type LucideIcon } from "lucide-react";

/**
 * The single display map for Term review status (SRS level 0–4).
 *
 * Colors resolve through semantic tokens so light/dark themes and the learner
 * accent stay consistent. Level 1 is "Learning", not "Struggling": a Term
 * reaches it after its first successful review, so the label must not read
 * as a setback next to "Moved forward" practice feedback.
 */
export type TermStatusDisplay = {
    label: string;
    /** CSS color for strokes, fills and ticks. */
    color: string;
    /** Tailwind text class with readable contrast on card surfaces. */
    textClassName: string;
    icon: LucideIcon;
};

const mix = (from: string, to: string, toWeight: number) =>
    `color-mix(in oklch, var(${from}), var(${to}) ${toWeight}%)`;

export const TERM_STATUS_DISPLAY: readonly TermStatusDisplay[] = [
    { label: "New", color: "var(--muted-foreground)", textClassName: "text-muted-foreground", icon: Star },
    { label: "Learning", color: "var(--learning-warning)", textClassName: "text-learning-warning-foreground", icon: Sprout },
    { label: "Practicing", color: mix("--learning-warning", "--success", 45), textClassName: "text-learning-warning-foreground", icon: Activity },
    { label: "Confident", color: mix("--learning-warning", "--success", 80), textClassName: "text-success-foreground", icon: GraduationCap },
    { label: "Mastered", color: "var(--success)", textClassName: "text-success-foreground", icon: Check },
];

export const TERM_STATUS_TRACK_COLOR = "var(--border)";

export function termStatusDisplay(status: number): TermStatusDisplay {
    return TERM_STATUS_DISPLAY[status] ?? TERM_STATUS_DISPLAY[0];
}

export function formatReviewCount(count: number): string {
    return formatCount(count, "review");
}
