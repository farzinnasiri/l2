"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Coffee,
  Compass,
  Diamond,
  Dumbbell,
  Ear,
  Gauge,
  GraduationCap,
  Lightbulb,
  Lock,
  MessageCircle,
  Milestone,
  type LucideIcon,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { cn } from "@/lib/utils";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import type { LevelReadinessCriterion } from "@/domains/learning-plan/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { LearningFocusPanel } from "@/domains/learning-plan/ui/learning-focus-panel";
import { RollingNumber } from "@/components/ui/rolling-number";
import { CardSheen, cardSurface, daylightShadow, usePointerSheen } from "@/components/ui/card-surface";
import styles from "./language-level-card.module.css";

type LevelReadiness = {
  currentLevel: number;
  nextLevel: number;
  criteria: LevelReadinessCriterion[];
  readiness: number;
  isMaxLevel: boolean;
  assessmentReady: boolean;
};

type Criterion = {
  id: string;
  label: string;
  current: number;
  target: number;
  unit: string;
  icon: LucideIcon;
};

function pct(current: number, target: number) {
  if (target <= 0) return 100;
  return Math.round(Math.min(100, (current / target) * 100));
}

function levelMeta(id: number) {
  return PROFICIENCY_LEVELS.find((level) => level.id === id) ?? PROFICIENCY_LEVELS[0];
}

function cefrHint(level: number) {
  if (level === 1) return "A1 foundation";
  if (level === 2) return "A1/A2 survival range";
  if (level === 3) return "A2/B1 comprehension range";
  if (level === 4) return "B1/B2 speaking range";
  if (level === 5) return "B2/C1 nuance range";
  return "C1/C2 refinement range";
}

const levelIcons: Record<number, LucideIcon> = {
  1: CircleHelp,
  2: Coffee,
  3: Ear,
  4: MessageCircle,
  5: Lightbulb,
  6: Diamond,
};

/**
 * The connector between milestones, with a single particle that runs the route
 * when the card first comes into view and again whenever readiness climbs.
 */
function LevelPath({
  orientation,
  travelKey,
  className,
}: {
  orientation: "horizontal" | "vertical";
  travelKey: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setEntered(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setEntered(true);
        observer.disconnect();
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        styles.path,
        orientation === "horizontal"
          ? cn(styles.pathHorizontal, "h-px border-t border-dashed border-muted-foreground/45")
          : cn(styles.pathVertical, "border-l border-dashed border-muted-foreground/40"),
        className,
      )}
    >
      {entered && <span key={travelKey} className={styles.particle} />}
    </div>
  );
}

function buildModel(level: LevelReadiness) {
  const currentId = level.currentLevel;
  const isMaxLevel = level.isMaxLevel;
  const nextId = level.nextLevel;
  const current = levelMeta(currentId);
  const next = levelMeta(nextId);
  const icons: Record<LevelReadinessCriterion["id"], LucideIcon> = { active: Dumbbell, mastered: CheckCircle2, reading: BookOpenCheck, rhythm: Gauge };
  const criteria: Criterion[] = level.criteria.map((criterion) => ({ ...criterion, icon: icons[criterion.id] }));

  return { currentId, current, next, criteria, readiness: level.readiness, ready: level.assessmentReady, isMaxLevel };
}

export function LanguageLevelCard({ level }: { level: LevelReadiness }) {
  const { playSound } = useSoundEffects();
  const model = buildModel(level);
  const [expanded, setExpanded] = useState(false);
  const sheen = usePointerSheen();

  // Gaining ground on the next milestone sends the particle down the route again.
  const [travelKey, setTravelKey] = useState(0);
  const lastReadiness = useRef(model.readiness);
  useEffect(() => {
    if (model.readiness > lastReadiness.current) setTravelKey((key) => key + 1);
    lastReadiness.current = model.readiness;
  }, [model.readiness]);
  const AssessmentIcon = model.ready || model.isMaxLevel ? GraduationCap : Lock;
  const CurrentIcon = levelIcons[model.currentId] ?? CircleHelp;
  const NextIcon = model.isMaxLevel ? Diamond : Compass;
  const assessmentDisabled = !model.ready && !model.isMaxLevel;
  const assessmentCopyId = model.isMaxLevel
    ? "level.complete"
    : model.ready
      ? "level.assessmentReady"
      : "level.assessmentLocked";
  const assessmentLabel = model.isMaxLevel
    ? "Level complete"
    : model.ready
      ? "Assessment ready"
      : "Assessment locked";

  return (
    <section
      className={cn("overflow-hidden rounded-2xl border border-border/70 bg-card p-4 sm:p-5", cardSurface, daylightShadow)}
      {...sheen}
    >
      <CardSheen />
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Milestone className="size-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold"><AdaptiveText id="level.title" /></h2>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                {cefrHint(model.currentId)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={assessmentDisabled}
            className={cn(
              "inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-full px-0 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-auto sm:px-4",
              assessmentDisabled
                ? "cursor-not-allowed border border-border/70 bg-muted text-muted-foreground"
                : "bg-[oklch(0.78_0.16_78)] text-[oklch(0.18_0.05_78)] shadow-sm hover:bg-[oklch(0.74_0.17_78)]",
            )}
            aria-label={assessmentLabel}
          >
            <AssessmentIcon className="size-4 shrink-0" />
            <span className="hidden sm:inline">
              <AdaptiveText id={assessmentCopyId} interactive={false} />
            </span>
          </button>
          <button
            type="button"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-border/70 bg-background text-muted-foreground transition hover:bg-accent hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-10"
            aria-expanded={expanded}
            aria-label={expanded ? "Hide level criteria" : "Show level criteria"}
            onClick={() => setExpanded((value) => {
              playSound(value ? "overlay.collapse" : "overlay.expand");
              return !value;
            })}
          >
            <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} />
          </button>
        </div>
      </div>

      <div className="mt-7">
        <div className="relative space-y-4 sm:hidden">
          <LevelPath orientation="vertical" travelKey={travelKey} className="absolute bottom-6 left-6 top-6" />

          <div className="relative z-10 grid min-h-14 grid-cols-[3rem_minmax(0,1fr)] items-center gap-3">
            <div className="grid size-12 place-items-center rounded-full border border-primary/35 bg-card text-primary shadow-sm">
              <CurrentIcon className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-primary"><AdaptiveText id="level.current" /></div>
              <div className="truncate text-sm font-semibold leading-5">{model.current.title}</div>
            </div>
          </div>

          <div className="relative z-10 grid min-h-20 grid-cols-[3rem_minmax(0,1fr)] items-center gap-3 rounded-xl border border-primary/25 bg-card p-3 shadow-sm">
            <div className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground">
              <NextIcon className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[oklch(0.78_0.16_78)]"><AdaptiveText id="level.next" /></div>
              <div className="truncate text-base font-bold leading-5">{model.next.title}</div>
              <div className="text-xs text-muted-foreground"><AdaptiveText id="level.checkpoint" /></div>
            </div>
          </div>

          <div className="relative z-10 grid min-h-14 grid-cols-[3rem_minmax(0,1fr)] items-center gap-3">
            <div
              className={cn(
                "grid size-12 place-items-center rounded-full border bg-card shadow-sm",
                model.ready || model.isMaxLevel
                  ? "border-[oklch(0.72_0.14_78)] text-[oklch(0.78_0.16_78)]"
                  : "border-border/70 text-muted-foreground",
              )}
            >
              <GraduationCap className="size-5" />
            </div>
            <div className="text-sm font-semibold text-muted-foreground"><AdaptiveText id="level.exam" /></div>
          </div>
        </div>

        <div className="hidden grid-cols-[minmax(7.5rem,0.8fr)_minmax(1.5rem,0.35fr)_minmax(15rem,1.8fr)_minmax(1.5rem,0.35fr)_minmax(4.5rem,0.6fr)] items-center sm:grid">
          <div className="flex h-28 min-w-0 flex-col items-center justify-center text-center">
            <div className="grid size-12 place-items-center rounded-full border border-primary/35 bg-card text-primary shadow-sm">
              <CurrentIcon className="size-5" />
            </div>
            <div className="mt-2 text-xs font-bold text-primary"><AdaptiveText id="level.current" /></div>
            <div className="mt-1 max-w-full truncate text-sm font-semibold leading-5">{model.current.title}</div>
          </div>

          <LevelPath orientation="horizontal" travelKey={travelKey} />

          <div className="relative flex h-28 min-w-0 items-center rounded-2xl border border-primary/25 bg-card px-5 shadow-sm">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-[oklch(0.72_0.14_78)] bg-card px-3 py-0.5 text-[11px] font-bold text-[oklch(0.78_0.16_78)] shadow-sm">
              <AdaptiveText id="level.next" />
            </div>
            <div className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
              <NextIcon className="size-5" />
            </div>
            <div className="ml-4 min-w-0">
              <div className="truncate text-base font-bold leading-5">{model.next.title}</div>
              <div className="mt-1 text-xs text-muted-foreground"><AdaptiveText id="level.checkpoint" /></div>
            </div>
          </div>

          <LevelPath orientation="horizontal" travelKey={travelKey} />

          <div className="flex h-28 min-w-0 flex-col items-center justify-center text-center">
            <div
              className={cn(
                "grid size-12 place-items-center rounded-full border bg-card shadow-sm",
                model.ready || model.isMaxLevel
                  ? "border-[oklch(0.72_0.14_78)] text-[oklch(0.78_0.16_78)]"
                  : "border-border/70 text-muted-foreground",
              )}
            >
              <GraduationCap className="size-5" />
            </div>
            <div className="mt-2 text-xs font-semibold text-muted-foreground"><AdaptiveText id="level.exam" /></div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <Progress value={model.readiness} className="h-2 bg-muted" />
        <span className="w-10 text-right text-base font-bold tabular-nums">
          <RollingNumber value={model.readiness} suffix="%" />
        </span>
      </div>

      {expanded && (
        <div className="mt-5 border-t border-border/60 pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {model.criteria.map((criterion) => {
              const value = pct(criterion.current, criterion.target);
              const met = criterion.current >= criterion.target;
              const Icon = criterion.icon;

              return (
                <div key={criterion.id} className="min-w-0 rounded-xl bg-background/70 p-3">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon className={cn("size-4 shrink-0", met ? "text-primary" : "text-muted-foreground")} />
                      <span className="truncate text-xs font-semibold">{criterion.label}</span>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                        met ? "bg-primary-soft text-primary-soft-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <AdaptiveText id={met ? "level.met" : "level.open"} />
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress value={value} className="h-1.5 bg-muted" />
                    <span className="w-16 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                      {criterion.current}/{criterion.target}
                    </span>
                  </div>
                  <div className="mt-1 text-right text-[10px] text-muted-foreground">{criterion.unit}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <LearningFocusPanel embedded />
    </section>
  );
}
