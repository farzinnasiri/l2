"use client";

import { type CSSProperties, type KeyboardEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { formatExposureDuration } from "@backend/domains/learning_plan/exposure";
import {
  DURATION_OPTIONS,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  durationIndexForMinutes,
  durationMinutesAtIndex,
} from "./duration-options";
import styles from "./duration-dial.module.css";

export {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
} from "./duration-options";

const DURATION_MARKS = [5, 30, 60, 240] as const;

type DurationDialProps = {
  value: number;
  suggestedMinutes: number;
  goalComplete: boolean;
  onChange: (minutes: number) => void;
  onCommit: () => void;
};

export function DurationDial({
  value,
  suggestedMinutes,
  goalComplete,
  onChange,
  onCommit,
}: DurationDialProps) {
  const selectedIndex = durationIndexForMinutes(value);
  const progress = selectedIndex / (DURATION_OPTIONS.length - 1);
  const componentStyle = {
    "--duration-progress": `${progress * 100}%`,
  } as CSSProperties;

  const setIndex = (index: number) => {
    const nextValue = durationMinutesAtIndex(index);
    if (nextValue !== value) onChange(nextValue);
  };

  const adjust = (direction: -1 | 1) => {
    const nextIndex = Math.min(
      DURATION_OPTIONS.length - 1,
      Math.max(0, selectedIndex + direction),
    );
    if (nextIndex === selectedIndex) return;
    setIndex(nextIndex);
    onCommit();
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      [
        "ArrowLeft",
        "ArrowRight",
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End",
        "PageDown",
        "PageUp",
      ].includes(event.key)
    ) {
      onCommit();
    }
  };

  return (
    <div className={styles.root} style={componentStyle}>
      <div className={styles.readoutRow}>
        <button
          type="button"
          className={styles.stepButton}
          onClick={() => adjust(-1)}
          disabled={value <= MIN_DURATION_MINUTES}
          aria-label="Use the previous duration"
        >
          <Minus />
        </button>
        <output className={styles.readout} aria-live="polite">
          <strong>{formatExposureDuration(value)}</strong>
          <span>
            {goalComplete
              ? "Today is already covered"
              : `Suggested today: ${formatExposureDuration(suggestedMinutes)}`}
          </span>
        </output>
        <button
          type="button"
          className={styles.stepButton}
          onClick={() => adjust(1)}
          disabled={value >= MAX_DURATION_MINUTES}
          aria-label="Use the next duration"
        >
          <Plus />
        </button>
      </div>

      <input
        type="range"
        min={0}
        max={DURATION_OPTIONS.length - 1}
        step={1}
        value={selectedIndex}
        onChange={(event) => setIndex(Number(event.target.value))}
        onPointerUp={onCommit}
        onKeyUp={handleKeyUp}
        aria-label="Time spent with the language"
        aria-valuetext={formatExposureDuration(value)}
        className={styles.range}
      />

      <div className={styles.marks} aria-label="Duration reference points">
        {DURATION_MARKS.map((minutes, markIndex) => {
          const optionIndex = durationIndexForMinutes(minutes);
          const position = optionIndex / (DURATION_OPTIONS.length - 1);
          return (
            <button
              key={minutes}
              type="button"
              aria-pressed={value === minutes}
              className={styles.mark}
              data-active={value === minutes ? "true" : undefined}
              data-edge={
                markIndex === 0
                  ? "start"
                  : markIndex === DURATION_MARKS.length - 1
                    ? "end"
                    : undefined
              }
              style={
                { "--mark-position": `${position * 100}%` } as CSSProperties
              }
              onClick={() => {
                if (minutes === value) return;
                onChange(minutes);
                onCommit();
              }}
            >
              {formatExposureDuration(minutes)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
