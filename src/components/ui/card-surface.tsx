"use client";

import type { PointerEvent } from "react";
import styles from "./card-surface.module.css";

export const cardSurface = styles.surface;

/** Opt a card into the time-of-day cast shadow. Replaces a static `shadow-*`. */
export const daylightShadow = styles.daylightShadow;

/**
 * The pointer-tracked highlight layer. Render it as the first child of an
 * element carrying `cardSurface`, alongside the handlers from `usePointerSheen`.
 */
export function CardSheen() {
  return <span aria-hidden="true" className={styles.sheen} />;
}

export function usePointerSheen() {
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    // Touch would leave the sheen stranded wherever the finger lifted.
    if (event.pointerType !== "mouse") return;
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    element.style.setProperty("--sheen-x", `${event.clientX - rect.left}px`);
    element.style.setProperty("--sheen-y", `${event.clientY - rect.top}px`);
    element.dataset.sheen = "true";
  };

  const onPointerLeave = (event: PointerEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.sheen;
  };

  return { onPointerMove, onPointerLeave };
}
