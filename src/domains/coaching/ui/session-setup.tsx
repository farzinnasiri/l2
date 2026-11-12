"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, ChevronRight, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONTROL_PILL, SURFACE_CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export const SESSION_SETUP_STAGE_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    transform: direction === 0 ? "translateX(0px)" : `translateX(${direction > 0 ? 16 : -16}px)`,
  }),
  center: { opacity: 1, transform: "translateX(0px)" },
  exit: (direction: number) => ({
    opacity: 0,
    transform: direction === 0 ? "translateX(0px)" : `translateX(${direction > 0 ? -12 : 12}px)`,
  }),
};

export const SESSION_SETUP_STAGE_TRANSITION = {
  duration: 0.22,
  ease: MOTION_EASE_OUT,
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
  onExit,
  exitDisabled = false,
  progress,
  className,
  scrollKey,
}: {
  children: ReactNode;
  onExit: () => void;
  exitDisabled?: boolean;
  progress?: { steps: readonly string[]; activeStep: number } | null;
  className?: string;
  scrollKey?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scrollRegion = scrollRef.current;
    if (!scrollRegion) return;
    if (typeof scrollRegion.scrollTo === "function") {
      scrollRegion.scrollTo({ top: 0 });
    } else {
      scrollRegion.scrollTop = 0;
    }
  }, [scrollKey]);

  return (
    <div className={cn("mx-auto flex h-full min-h-0 w-full max-w-2xl flex-1 flex-col gap-4", className)}>
      <div className="flex min-h-11 shrink-0 items-center px-1">
        <button
          type="button"
          onClick={onExit}
          disabled={exitDisabled}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40"
        >
          <ArrowLeft className="size-4" />
          Back to Home
        </button>
      </div>
      {progress ? (
        <div className="shrink-0">
          <SessionSetupProgress steps={progress.steps} activeStep={progress.activeStep} />
        </div>
      ) : null}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">{children}</div>
    </div>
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
    <nav aria-label="Setup progress" className="px-1">
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, index) => {
          const isCurrent = index === activeStep;
          const isComplete = index < activeStep;
          return (
            <li key={step} className="min-w-0">
              <div
                className={cn("h-1 rounded-full transition-colors", isCurrent || isComplete ? "bg-primary" : "bg-muted")}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "mt-1.5 block truncate text-[11px] font-medium",
                  isCurrent ? "text-foreground" : isComplete ? "text-primary" : "text-muted-foreground/55",
                )}
                aria-current={isCurrent ? "step" : undefined}
              >
                {step}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export const SessionSetupStage = forwardRef<
  HTMLElement,
  Omit<ComponentPropsWithoutRef<typeof motion.section>, "custom"> & {
    direction: number;
  }
>(function SessionSetupStage({ children, className, direction, ...props }, ref) {
  return (
    <motion.section
      ref={ref}
      custom={direction}
      variants={SESSION_SETUP_STAGE_VARIANTS}
      initial="enter"
      animate="center"
      exit="exit"
      transition={SESSION_SETUP_STAGE_TRANSITION}
      tabIndex={-1}
      className={cn(SURFACE_CARD, "overflow-hidden p-5 outline-none", className)}
      {...props}
    >
      {children}
    </motion.section>
  );
});
SessionSetupStage.displayName = "SessionSetupStage";

export function SessionSetupHeading({ children }: { children: ReactNode }) {
  return (
    <h2 autoFocus tabIndex={-1} className="text-xl font-bold tracking-tight outline-none">
      {children}
    </h2>
  );
}

export function SessionSetupActions({
  onBack,
  onContinue,
  continueLabel = "Continue",
  continueDisabled = false,
  showBack = true,
  busy = false,
}: {
  onBack?: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  showBack?: boolean;
  busy?: boolean;
}) {
  return (
    <div className="mt-6 flex gap-2 border-t border-border/60 pt-4">
      {showBack && onBack ? (
        <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={onBack} disabled={busy}>
          Back
        </Button>
      ) : null}
      <Button type="button" className="h-11 flex-1 rounded-full" onClick={onContinue} disabled={busy || continueDisabled}>
        {continueLabel}
      </Button>
    </div>
  );
}

export function SessionSetupStatus({
  title,
  detail,
  error,
  steps,
  activeStep = 0,
  onBack,
  onRetry,
}: {
  title: string;
  detail?: string;
  error?: string | null;
  steps?: ReadonlyArray<{ id: string; label: string }>;
  activeStep?: number;
  onBack?: () => void;
  onRetry?: () => void;
}) {
  return (
    <section className={cn(SURFACE_CARD, "p-5")}>
      <div className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-foreground">
          {error ? <TriangleAlert className="size-5 text-destructive" /> : <Loader2 className="size-5 animate-spin" />}
        </div>
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          {detail ? <p className="mt-0.5 truncate text-sm text-muted-foreground">{detail}</p> : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {steps && !error ? (
        <ol className="mt-5 space-y-2">
          {steps.map((step, index) => {
            const isDone = index < activeStep;
            const isCurrent = index === activeStep;
            return (
              <li
                key={step.id}
                className={cn(
                  "flex items-center gap-3 text-sm transition-colors",
                  isDone || isCurrent ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="grid size-5 shrink-0 place-items-center">
                  {isDone ? (
                    <Check className="size-3.5 text-primary" strokeWidth={2.5} />
                  ) : isCurrent ? (
                    <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-border" />
                  )}
                </span>
                {step.label}
              </li>
            );
          })}
        </ol>
      ) : null}

      {error && (onBack || onRetry) ? (
        <div className="mt-6 flex gap-2">
          {onBack ? (
            <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={onBack}>
              Back
            </Button>
          ) : null}
          {onRetry ? (
            <Button type="button" className="h-11 flex-1 rounded-full" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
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
              "relative z-10 mt-0.5 block text-[11px] font-medium uppercase tracking-wide",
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
