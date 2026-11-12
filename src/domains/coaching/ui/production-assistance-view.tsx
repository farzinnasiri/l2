"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CircleCheck,
  CornerDownRight,
  Mic,
  PencilLine,
  RefreshCw,
  Square,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import type { L2Expression } from "@/platform/sensory/model";
import type {
  ProductionAssistanceResult,
  ProductionSuggestion,
} from "@/domains/coaching/production-assistance";
import { extractProductionContinuation } from "@/domains/coaching/production-assistance";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export type ProductionCheckStatus = "idle" | "checking" | "clear" | "issue";

export type ProductionAssistanceRequestState = {
  status: "idle" | "loading" | "success" | "error";
  result?: ProductionAssistanceResult;
  error?: string;
  draft: string;
};

export const PRODUCTION_ASSISTANCE_EASE = MOTION_EASE_OUT;

export function productionAssistanceCheckStatus(
  state: ProductionAssistanceRequestState,
): ProductionCheckStatus {
  if (state.status === "loading") return "checking";
  if (state.result?.kind !== "check") return "idle";
  return state.result.verdict === "clear" ? "clear" : "issue";
}

function suggestionDisplayText(option: ProductionSuggestion, text: string) {
  if (option.completion === "ready") return text;
  const openText = text.trimEnd().replace(/[.!?…]+$/u, "");
  return `${openText}…`;
}

export function ProductionHelpEntry({
  expression,
  status,
  active,
  disabled,
  interactive = true,
  label,
  ariaLabel = "Ask L2 for help saying something",
  ariaExpanded,
  labelVisible,
  templateActive,
  onClick,
  onEngaged,
}: {
  expression: L2Expression;
  status: ProductionCheckStatus;
  active: boolean;
  disabled: boolean;
  interactive?: boolean;
  label: string;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  labelVisible: boolean;
  templateActive: boolean;
  onClick: () => void;
  onEngaged: (engaged: boolean) => void;
}) {
  const reduceMotion = useReducedMotion();
  const showLabel = interactive && (labelVisible || active);
  const content = (
    <>
      <motion.span
        animate={status === "issue" && !reduceMotion
          ? {
              transform: ["scale(1)", "scale(1.08)", "scale(1)"],
              boxShadow: [
                "0 1px 2px rgba(0,0,0,0.08)",
                "0 0 0 7px rgba(245,158,11,0.18)",
                "0 1px 2px rgba(0,0,0,0.08)",
              ],
            }
          : { transform: "scale(1)", boxShadow: "0 1px 2px rgba(0,0,0,0.08)" }}
        transition={{ duration: reduceMotion ? 0 : 0.58, ease: PRODUCTION_ASSISTANCE_EASE }}
        className={cn(
          "relative grid size-12 shrink-0 place-items-center rounded-full border bg-primary-soft/70 transition-transform duration-150 ease-[var(--ease-out-quint)] group-active:scale-[0.97]",
          status === "issue" ? "border-learning-warning/70" : "border-primary/20",
        )}
      >
        <L2Face expression={expression} size="dock" />
        <AnimatePresence initial={false}>
          {status === "checking" && (
            <motion.span
              initial={reduceMotion ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
              className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-background text-primary shadow-sm"
            >
              <ProgressMark className="w-2.5" />
            </motion.span>
          )}
          {status === "issue" && (
            <motion.span
              initial={reduceMotion ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
              className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-learning-warning text-[10px] font-black text-learning-warning-foreground shadow-sm dark:text-background"
            >
              !
            </motion.span>
          )}
          {status === "clear" && (
            <motion.span
              initial={reduceMotion ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
              className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm"
            >
              <CircleCheck className="size-3" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>

      <AnimatePresence initial={false} mode="wait">
        {showLabel && (
          <motion.span
            key={`${templateActive ? "template" : "cue"}:${label}`}
            initial={reduceMotion
              ? { opacity: 0 }
              : { opacity: 0, transform: "translateX(-8px) scale(0.98)" }}
            animate={{ opacity: 1, transform: "translateX(0px) scale(1)" }}
            exit={reduceMotion
              ? { opacity: 0 }
              : { opacity: 0, transform: "translateX(-5px) scale(0.99)" }}
            transition={{ duration: reduceMotion ? 0.08 : 0.18, ease: PRODUCTION_ASSISTANCE_EASE }}
            className={cn(
              "flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold leading-4 sm:text-sm sm:leading-5",
              templateActive
                ? "border-primary/20 bg-primary-soft/70 text-primary"
                : "border-transparent bg-primary-soft/45 text-foreground group-hover:border-primary/15 group-hover:bg-primary-soft/65",
            )}
          >
            {templateActive && <PencilLine aria-hidden="true" className="size-3.5 shrink-0" />}
            <span className="line-clamp-2 min-w-0">{label}</span>
            <ChevronRight
              aria-hidden="true"
              className={cn(
                "size-3.5 shrink-0 text-primary transition-transform duration-150 ease-[var(--ease-out-quint)]",
                active && "rotate-90",
              )}
            />
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );

  const className = cn(
    "group col-span-2 flex min-h-12 min-w-0 items-center gap-2 rounded-full text-left sm:col-span-1",
    interactive && "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/35 disabled:cursor-not-allowed disabled:opacity-50",
    showLabel && "hover:bg-primary-soft/35",
  );

  if (!interactive) {
    return <div className={className}>{content}</div>;
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      onClick={onClick}
      onPointerEnter={() => onEngaged(true)}
      onPointerLeave={() => onEngaged(false)}
      onFocus={() => onEngaged(true)}
      onBlur={() => onEngaged(false)}
      className={className}
    >
      {content}
    </button>
  );
}
export function ProductionDockAction({
  label,
  compactLabel,
  icon: Icon,
  active,
  recommended,
  loading,
  issue = false,
  disabled,
  onClick,
}: {
  label: string;
  compactLabel?: string;
  icon: LucideIcon;
  active?: boolean;
  recommended: boolean;
  loading: boolean;
  issue?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.button
      type="button"
      disabled={disabled}
      aria-expanded={active}
      aria-pressed={active}
      onClick={onClick}
      animate={issue && !reduceMotion
        ? {
            scale: [1, 1.06, 1],
            boxShadow: [
              "0 0 0 0 rgba(245,158,11,0)",
              "0 0 0 5px rgba(245,158,11,0.16)",
              "0 0 0 0 rgba(245,158,11,0)",
            ],
          }
        : { scale: 1, boxShadow: "0 0 0 0 rgba(245,158,11,0)" }}
      transition={{ duration: reduceMotion ? 0 : 0.58, ease: PRODUCTION_ASSISTANCE_EASE }}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-[background-color,border-color,color,transform] active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:px-3 sm:text-xs",
        active && "border-primary bg-primary text-primary-foreground",
        !active && recommended && !issue && "border-primary/30 bg-primary-soft text-primary",
        !active && !recommended && "border-border/75 bg-background/75 text-muted-foreground hover:border-primary/25 hover:text-foreground",
        !active && issue && "border-learning-warning/70 bg-learning-warning-soft text-learning-warning-foreground",
      )}
    >
      {loading && <ProgressMark className="w-3.5" />}
      {issue && !loading && <span aria-hidden="true" className="size-1.5 rounded-full bg-learning-warning" />}
      {!loading && !issue && <Icon aria-hidden="true" className="size-3.5" />}
      <motion.span
        key={label}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0.08 : 0.16, ease: PRODUCTION_ASSISTANCE_EASE }}
      >
        {compactLabel ? (
          <>
            <span className="sm:hidden">{compactLabel}</span>
            <span className="hidden sm:inline">{label}</span>
          </>
        ) : label}
      </motion.span>
    </motion.button>
  );
}

export function ProductionSuggestionPanel({
  state,
  onRetry,
  onSelect,
  onEngaged,
}: {
  state: ProductionAssistanceRequestState;
  onRetry: () => void;
  onSelect: (option: ProductionSuggestion) => void;
  onEngaged: (engaged: boolean) => void;
}) {
  const options = state.result && "options" in state.result ? state.result.options : [];
  const hasDraft = Boolean(state.draft.trim());
  return (
    <div>
      {state.status === "loading" && <LoadingState label="Finding a few options" />}
      {state.status === "error" && <ErrorState message={state.error} onRetry={onRetry} />}
      {state.status === "idle" && !state.result && (
        <ErrorState message="Your draft changed. Get suggestions for what you’re writing now." onRetry={onRetry} />
      )}
      {state.result && (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const displayText = hasDraft
              ? extractProductionContinuation(state.draft, option.text)
              : option.text;
            if (!displayText) return null;
            return (
              <SuggestionButton
                key={`${option.label}:${option.text}`}
                option={option}
                displayText={displayText}
                appendMode={option.insertion === "append"}
                onSelect={() => onSelect(option)}
                onEngaged={onEngaged}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProductionCheckPanel({
  state,
  stale = false,
  onRetry,
  onUse,
}: {
  state: ProductionAssistanceRequestState;
  stale?: boolean;
  onRetry: () => void;
  onUse: (replacement: string) => void;
}) {
  const result = state.result?.kind === "check" ? state.result : undefined;
  const issue = result?.verdict !== "clear";
  return (
    <div className="space-y-2.5">
      {state.status === "loading" && <LoadingState label="Checking your words" />}
      {state.status === "error" && <ErrorState message={state.error} onRetry={onRetry} />}
      {state.status === "idle" && !result && (
        <ErrorState message="Your draft changed. Check the words you’re writing now." onRetry={onRetry} />
      )}
      {result && (
        <>
          <div className={cn(
            "grid gap-3 rounded-xl px-3 py-2.5 sm:grid-cols-[1fr_auto] sm:items-center",
            issue ? "bg-learning-warning-soft" : "bg-primary-soft/55",
          )}>
            <div>
              <p className={cn(
                "text-[10px] font-bold uppercase tracking-[0.1em]",
                issue ? "text-learning-warning-foreground" : "text-primary",
              )}>
                {result.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">{result.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{result.explanation}</p>
            </div>
            {!stale && result.replacement && result.replacement !== state.draft && (
              <button
                type="button"
                onClick={() => onUse(result.replacement!)}
                className="min-h-10 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                Use this
              </button>
            )}
          </div>
          {stale && (
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <p>This check is for your earlier draft.</p>
              <button
                type="button"
                disabled={state.status === "loading"}
                onClick={onRetry}
                className="min-h-10 shrink-0 rounded-full px-3 font-semibold text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
              >
                Check again
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function ProductionExpressionPanel({
  hasDraft,
  meaning,
  state,
  recording,
  transcribing,
  onMeaningChange,
  onVoice,
  onRequest,
  onBack,
  onRetry,
  onSelect,
  onEngaged,
}: {
  hasDraft: boolean;
  meaning: string;
  state: ProductionAssistanceRequestState;
  recording: boolean;
  transcribing: boolean;
  onMeaningChange: (meaning: string) => void;
  onVoice: () => void;
  onRequest: () => void;
  onBack: () => void;
  onRetry: () => void;
  onSelect: (option: ProductionSuggestion) => void;
  onEngaged: (engaged: boolean) => void;
}) {
  const options = state.result?.kind === "express_meaning" ? state.result.options : [];
  const showingResults = Boolean(state.result) || state.status === "loading" || state.status === "error";

  if (showingResults) {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={onBack}
            className="grid size-7 place-items-center rounded-full hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            aria-label="Change what I mean"
          >
            <ArrowLeft className="size-3.5" />
          </button>
          <p className="min-w-0 truncate">“{meaning}”</p>
        </div>
        {state.status === "loading" && <LoadingState label="Finding words for that" />}
        {state.status === "error" && <ErrorState message={state.error} onRetry={onRetry} />}
        {state.result && (
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((option) => (
              <SuggestionButton
                key={`${option.label}:${option.text}`}
                option={option}
                displayText={option.text}
                appendMode={option.insertion === "append"}
                onSelect={() => onSelect(option)}
                onEngaged={onEngaged}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end gap-1.5 rounded-2xl border border-border/75 bg-background p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-primary/20">
        <textarea
          rows={1}
          value={meaning}
          onChange={(event) => onMeaningChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (meaning.trim() && !recording && !transcribing) onRequest();
          }}
          aria-label={hasDraft ? "What do you want to say next?" : "What do you want to say?"}
          placeholder={recording
            ? "Listening…"
            : transcribing
              ? "Writing that down…"
              : hasDraft
                ? "What do you want to say next?"
                : "What do you want to say?"}
          className="min-h-10 max-h-24 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground/60"
        />
        <button
          type="button"
          aria-pressed={recording}
          aria-label={recording ? "Stop listening" : "Explain by voice"}
          disabled={transcribing}
          onClick={onVoice}
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full transition-[background-color,color,transform] active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 disabled:opacity-40",
            recording ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {transcribing
            ? <ProgressMark className="w-4" />
            : recording
              ? <Square className="size-3.5 fill-current" />
              : <Mic className="size-4" />}
        </button>
        <button
          type="button"
          disabled={!meaning.trim() || recording || transcribing}
          onClick={onRequest}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 disabled:cursor-not-allowed disabled:opacity-35"
          aria-label="Help me say this"
        >
          <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-16 items-center gap-2 rounded-xl bg-primary-soft/55 px-3 py-2.5 text-sm font-semibold text-foreground">
      <ProgressMark className="w-5 text-primary" />
      {label}
    </div>
  );
}

function ProgressMark({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex h-2 shrink-0 items-center gap-0.5", className)}
    >
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className="h-1 min-w-0 flex-1 rounded-full bg-current"
          animate={reduceMotion
            ? { opacity: index === 1 ? 0.75 : 0.35 }
            : { opacity: [0.25, 1, 0.25], scaleX: [0.72, 1, 0.72] }}
          transition={reduceMotion
            ? { duration: 0 }
            : {
                duration: 0.9,
                repeat: Number.POSITIVE_INFINITY,
                delay: index * 0.12,
                ease: "easeInOut",
              }}
        />
      ))}
    </span>
  );
}

function ErrorState({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{message ?? "L2 could not help with that yet."}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
      >
        <RefreshCw className="size-3.5" />
        Try again
      </button>
    </div>
  );
}

function SuggestionButton({
  option,
  displayText,
  appendMode,
  onSelect,
  onEngaged,
}: {
  option: ProductionSuggestion;
  displayText: string;
  appendMode: boolean;
  onSelect: () => void;
  onEngaged: (engaged: boolean) => void;
}) {
  return (
    <div
      onPointerEnter={() => onEngaged(true)}
      onPointerLeave={() => onEngaged(false)}
      className="group relative overflow-hidden rounded-xl border border-border/75 bg-background shadow-sm transition-[border-color,background-color] hover:border-primary/30 hover:bg-primary-soft/40"
    >
      <button
        type="button"
        onClick={onSelect}
        onFocus={() => onEngaged(true)}
        onBlur={() => onEngaged(false)}
        className="flex min-h-14 h-full w-full flex-col text-left transition-transform active:scale-[0.985] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/35"
      >
        <span className="block flex-1 px-3 py-2.5">
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase leading-3 tracking-[0.08em] text-muted-foreground group-hover:text-primary">
            {appendMode && <CornerDownRight aria-hidden="true" className="size-3 shrink-0 text-primary" />}
            {option.label}
          </span>
          <span className="mt-1 flex items-start gap-1.5 text-sm font-semibold leading-5 text-foreground">
            {appendMode && (
              <span aria-hidden="true" className="mt-px shrink-0 font-bold text-primary">+</span>
            )}
            <span>
              <span className="sr-only">{appendMode ? "Add after your draft: " : ""}</span>
              {suggestionDisplayText(option, displayText)}
            </span>
          </span>
          <span className="mt-1.5 block text-xs font-normal leading-4 text-muted-foreground">
            {option.translation}
          </span>
        </span>
        {option.completion === "requires_input" && (
          <span className="flex items-start gap-1.5 border-t border-border/55 bg-primary-soft/45 px-3 py-2 text-[11px] font-medium leading-4 text-primary">
            <PencilLine aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
            <span>{option.slot.instruction}</span>
          </span>
        )}
      </button>
    </div>
  );
}
