"use client";

import type { CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Circle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./semantic-reflection-slider.module.css";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export type SemanticReflectionOption<T extends string | number> = {
  value: T;
  label: string;
  shortLabel: string;
  detail: string;
  color: string;
  icon?: LucideIcon;
  meta?: string;
};

export function emptySliderSelectionForKey(key: string, optionCount: number) {
  if (key === "ArrowRight" || key === "ArrowUp" || key === "Home") return 0;
  if (key === "ArrowLeft" || key === "ArrowDown" || key === "End") return Math.max(optionCount - 1, 0);
  return null;
}

export function SemanticReflectionSlider<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  emptyLabel = "Choose the point that feels closest",
  emptyDetail = "There is no default answer.",
}: {
  value: T | null;
  options: readonly SemanticReflectionOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  emptyLabel?: string;
  emptyDetail?: string;
}) {
  const reduceMotion = useReducedMotion();
  const selectedIndex = value === null ? 0 : Math.max(0, options.findIndex((option) => option.value === value));
  const selectedOption = value === null ? null : options[selectedIndex] ?? null;
  const SelectedIcon = selectedOption?.icon;
  const semanticColor = selectedOption?.color ?? "var(--muted-foreground)";
  const gradient = `linear-gradient(to right, ${options.map((option, index) => `${option.color} ${(index / Math.max(options.length - 1, 1)) * 100}%`).join(", ")})`;
  const componentStyle = {
    "--semantic-color": semanticColor,
    "--semantic-range-gradient": gradient,
  } as CSSProperties;

  return (
    <div style={componentStyle}>
      <div className={styles.resultCard} aria-live="polite">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={selectedOption ? String(selectedOption.value) : "empty"}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, filter: "blur(2px)" }}
            transition={{ duration: reduceMotion ? 0.08 : 0.2, ease: MOTION_EASE_OUT }}
            className="flex items-start gap-3"
          >
            <span className={styles.resultIcon}>
              {SelectedIcon
                ? <SelectedIcon className="size-4.5" aria-hidden="true" />
                : <Circle className="size-4" aria-hidden="true" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-3">
                <strong className="text-sm sm:text-base">{selectedOption?.label ?? emptyLabel}</strong>
                {selectedOption?.meta && <span className={styles.resultValue}>{selectedOption.meta}</span>}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {selectedOption?.detail ?? emptyDetail}
              </span>
            </span>
          </motion.div>
        </AnimatePresence>
      </div>

      <input
        type="range"
        min={0}
        max={Math.max(options.length - 1, 0)}
        step={1}
        value={selectedIndex}
        onChange={(event) => onChange(options[Number(event.target.value)]!.value)}
        onKeyDown={(event) => {
          if (value !== null) return;
          const initialIndex = emptySliderSelectionForKey(event.key, options.length);
          if (initialIndex === null || !options[initialIndex]) return;
          event.preventDefault();
          onChange(options[initialIndex].value);
        }}
        aria-label={ariaLabel}
        aria-valuetext={selectedOption ? `${selectedOption.label}. ${selectedOption.detail}` : "No answer selected"}
        className={cn(styles.range, value === null && styles.rangeEmpty)}
      />

      <div className={styles.labels}>
        {options.map((option, index) => {
          const Icon = option.icon;
          const active = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(styles.label, active && styles.labelActive)}
              style={{
                "--tick-position": `${(index / Math.max(options.length - 1, 1)) * 100}%`,
                "--option-color": option.color,
              } as CSSProperties}
            >
              {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
              <span>{option.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
