"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import styles from "./rolling-number.module.css";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * Renders a number whose digits roll to their new value instead of snapping.
 * Slots are keyed from the right so the ones place stays put when the number
 * gains or loses a digit.
 */
export function RollingNumber({
  value,
  suffix,
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const text = String(value);
  const characters = text.split("");

  return (
    <span className={cn(styles.root, className)}>
      <span className="sr-only">{text}{suffix}</span>
      <span aria-hidden="true">
        {characters.map((character, index) => {
          const key = characters.length - index;
          if (!/\d/.test(character)) return <span key={key}>{character}</span>;
          return (
            <span key={key} className={styles.slot}>
              <span className={styles.ghost}>{character}</span>
              <span className={styles.clip}>
                <span
                  className={styles.column}
                  style={{ "--rolling-digit": character } as CSSProperties}
                >
                  {DIGITS.map((digit) => (
                    <span key={digit} className={styles.digit}>{digit}</span>
                  ))}
                </span>
              </span>
            </span>
          );
        })}
        {suffix}
      </span>
    </span>
  );
}
