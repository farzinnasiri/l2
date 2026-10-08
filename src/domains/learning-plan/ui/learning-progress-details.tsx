"use client";
import { useState } from "react";
import { ExaminationSetupDialog } from "@/domains/assessment/ui/examination-setup-dialog";
import { Button } from "@/components/ui/button";
import { FEATURES } from "@/constants/features";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { CheckCircle2, Lock, Milestone } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { Progress } from "@/components/ui/progress";
import { proficiencyBand as proficiencyRange } from "@/domains/learning-profile/proficiency";
import { PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import type { LearningPlanOverview } from "@/domains/coaching/ui/chat-home-data";
export function Heatmap({ data }: { data: number[] }) {
  const colors = [
    "bg-muted",
    "bg-primary/15",
    "bg-primary/30",
    "bg-primary/55",
    "bg-primary",
  ];
  const weekdays = ["M", "", "W", "", "F", "", "S"];
  const weeks = Array.from({ length: 16 }, (_, weekIndex) =>
    data.slice(weekIndex * 7, weekIndex * 7 + 7),
  );

  return (
    <div className="w-full">
      <div className="mb-2 ml-6 grid grid-cols-16 gap-1.5 text-[11px] font-medium text-muted-foreground">
        <span className="col-span-4">16w ago</span>
        <span className="col-span-4">12w</span>
        <span className="col-span-3">8w</span>
        <span className="col-span-3">4w</span>
        <span className="col-span-2 text-right">now</span>
      </div>
      <div className="grid grid-cols-[18px_1fr] gap-2">
        <div className="grid grid-rows-7 gap-1.5 text-[11px] font-medium leading-4 text-muted-foreground">
          {weekdays.map((day, index) => (
            <span key={index} className="h-4">
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-16 justify-items-center gap-1.5">
          {weeks.map((week, weekIndex) => (
            <div key={weekIndex} className="grid grid-rows-7 gap-1.5">
              {week.map((level, dayIndex) => (
                <div
                  key={`${weekIndex}-${dayIndex}`}
                  className={cn("size-4 rounded-[4px]", colors[level])}
                  title={`Activity level ${level}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export { proficiencyBand as proficiencyRange } from "@/domains/learning-profile/proficiency";

export function proficiencyTitle(level: number) {
  return (
    PROFICIENCY_LEVELS.find((entry) => entry.id === level)?.title ??
    PROFICIENCY_LEVELS[1].title
  );
}

export function LevelJourneySummary({
  level,
}: {
  level: LearningPlanOverview["level"];
}) {
  const { language } = useLanguage();
  const [examinationOpen, setExaminationOpen] = useState(false);
  const examinationAvailable = language === "it" && FEATURES.ITALIAN_EXAMINATIONS_ENABLED;
  const AssessmentIcon =
    level.assessmentReady || level.isMaxLevel ? CheckCircle2 : Lock;
  const assessmentCopyId = level.isMaxLevel
    ? "level.complete"
    : level.assessmentReady
      ? "level.assessmentReady"
      : "level.assessmentLocked";
  const current = `${proficiencyRange(level.currentLevel)} · ${proficiencyTitle(level.currentLevel)}`;
  const next = `${proficiencyRange(level.nextLevel)} · ${proficiencyTitle(level.nextLevel)}`;

  return (
    <div
      role="group"
      className="border-t border-border/60 p-4 sm:p-5"
      aria-label={`Language level. ${current}. ${level.readiness} percent toward the next level. ${level.isMaxLevel ? "Highest range reached." : `Next: ${next}.`} ${examinationAvailable ? "Examination available." : level.assessmentReady ? "Assessment ready." : level.isMaxLevel ? "Level complete." : "Assessment locked."}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Milestone className="size-4 shrink-0 text-primary" />
          <span className="text-sm font-semibold">
            <AdaptiveText id="level.title" />
          </span>
        </div>
        {!examinationAvailable && <div
          className={cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
            level.assessmentReady || level.isMaxLevel
              ? "bg-success-soft text-success-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          <AssessmentIcon className="size-3.5" />
          <AdaptiveText id={assessmentCopyId} />
        </div>}
        {examinationAvailable && <Button variant="outline" size="sm" onClick={() => setExaminationOpen(true)}>Check my level</Button>}
        {examinationAvailable && <ExaminationSetupDialog open={examinationOpen} onOpenChange={setExaminationOpen} />}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.75fr)_minmax(0,1fr)] sm:items-end sm:gap-5">
        <div className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          <div className="mb-2 flex items-baseline justify-between gap-3 sm:justify-center">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <AdaptiveText id="level.readiness" />
            </span>
            <span className="text-xl font-bold tabular-nums">
              {level.readiness}%
            </span>
          </div>
          <Progress
            value={level.readiness}
            className="h-2 bg-muted"
            aria-label="Level readiness"
          />
        </div>

        <div className="min-w-0 sm:col-start-1 sm:row-start-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            <AdaptiveText id="level.current" />
          </div>
          <div className="mt-1 text-sm font-semibold leading-5">{current}</div>
        </div>

        {!level.isMaxLevel && (
          <div className="min-w-0 border-l border-border/60 pl-4 sm:col-start-3 sm:row-start-1 sm:border-l-0 sm:pl-0 sm:text-right">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <AdaptiveText id="level.next" />
            </div>
            <div className="mt-1 text-sm leading-5 text-muted-foreground">
              {next}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
