"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONTROL_PILL } from "@/constants/ui";
import { cn } from "@/lib/utils";

export const SESSION_SETUP_STAGE_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    transform: direction === 0 ? "translateX(0px)" : `translateX(${direction > 0 ? 16 : -16}px)`,
    filter: direction === 0 ? "blur(0px)" : "blur(2px)",
  }),
  center: { opacity: 1, transform: "translateX(0px)", filter: "blur(0px)" },
  exit: (direction: number) => ({
    opacity: 0,
    transform: direction === 0 ? "translateX(0px)" : `translateX(${direction > 0 ? -12 : 12}px)`,
    filter: direction === 0 ? "blur(0px)" : "blur(1.5px)",
  }),
};

export const SESSION_SETUP_STAGE_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
};

export function useSessionSetupDirection<T extends string>(stage: T, stages: readonly T[]) {
  const reduceMotion = useReducedMotion();
  const [motionState, setMotionState] = useState({ stage, direction: 1 });
  if (motionState.stage === stage) return reduceMotion ? 0 : motionState.direction;

  const previousIndex = Math.max(0, stages.indexOf(motionState.stage));
  const currentIndex = Math.max(0, stages.indexOf(stage));
  const direction = currentIndex >= previousIndex ? 1 : -1;
  setMotionState({ stage, direction });
  return reduceMotion ? 0 : direction;
}

export function SessionSetupShell({
  children,
  onBack,
  backDisabled = false,
  className,
}: {
  children: ReactNode;
  onBack: () => void;
  backDisabled?: boolean;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      layout="position"
      transition={{ layout: { duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] } }}
      className={cn("mx-auto flex w-full max-w-2xl flex-col gap-5", className)}
    >
      <div className="flex min-h-11 items-center px-1">
        <button
          type="button"
          onClick={onBack}
          disabled={backDisabled}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
      </div>
      {children}
    </motion.div>
  );
}

export function SessionSetupProgress({
  steps,
  activeStep,
}: {
  steps: readonly string[];
  activeStep: number;
}) {
  return (
    <div className="grid gap-1.5 px-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((step, index) => (
        <div key={step} className="min-w-0">
          <div className={cn("h-1 rounded-full transition-colors", index <= activeStep ? "bg-primary" : "bg-muted")} />
          <span className={cn(
            "mt-1.5 hidden truncate text-[10px] font-medium sm:block",
            index === activeStep ? "text-foreground" : index < activeStep ? "text-primary" : "text-muted-foreground/55",
          )}>
            {step}
          </span>
        </div>
      ))}
    </div>
  );
}

export function SessionSetupActions({
  onBack,
  onContinue,
  continueLabel = "Continue",
  continueDisabled = false,
  busy = false,
}: {
  onBack: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  busy?: boolean;
}) {
  return (
    <div className="mt-6 flex gap-2 border-t border-border/60 pt-4">
      <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={onBack} disabled={busy}>
        Back
      </Button>
      <Button type="button" className="h-11 flex-1 rounded-full" onClick={onContinue} disabled={busy || continueDisabled}>
        {continueLabel}
      </Button>
    </div>
  );
}

export function SessionSetupSegmentedControl<T extends string>({
  layoutId,
  options,
  value,
  onChange,
}: {
  layoutId: string;
  options: ReadonlyArray<{ id: T; label: string; detail: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className={cn(CONTROL_PILL, "grid w-full", options.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3")}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className="relative rounded-full px-2 py-2.5 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98] motion-reduce:active:scale-100"
          >
            {selected && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-primary shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span className={cn("relative z-10 block text-sm font-medium", selected ? "text-primary-foreground" : "text-muted-foreground")}>
              {option.label}
            </span>
            <span className={cn(
              "relative z-10 mt-0.5 block text-[10px] font-medium uppercase tracking-wide",
              selected ? "text-primary-foreground/70" : "text-muted-foreground/70",
            )}>
              {option.detail}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function SessionSetupChoice({
  icon,
  title,
  description,
  emphasis = "neutral",
  onClick,
  disabled = false,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  emphasis?: "primary" | "neutral";
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "group flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60",
        emphasis === "primary"
          ? "border-primary/20 bg-primary-soft/50 hover:border-primary/30 hover:bg-primary-soft"
          : "border-border/70 bg-background hover:border-border hover:bg-muted/30",
      )}
    >
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          emphasis === "primary"
            ? "bg-primary text-primary-foreground"
            : "border border-border/70 bg-card text-foreground",
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <span className="font-semibold">{title}</span>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      <ChevronRight
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5",
          emphasis === "primary" && "group-hover:text-primary",
        )}
      />
    </button>
  );
}
