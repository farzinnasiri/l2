"use client";

import { type CSSProperties, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Circle, Loader2, RefreshCw, RotateCcw, SearchCheck } from "lucide-react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { OutsideL2Activity } from "./outside-l2-activity";
import { LearningPlanCompletionCelebration } from "./learning-plan-completion-celebration";
import styles from "./learning-activities.module.css";

function todayArgs(learningProfileId: Id<"learningProfiles">) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { learningProfileId, timeZone, localDate: `${value.year}-${value.month}-${value.day}` };
}

export type LearningPlanOverview = FunctionReturnType<typeof api.domains.learning_plan.interface.getOverview>;

const ENGAGED_PLAN_KEY_PREFIX = "l2:daily-activities-engaged:";

export function TodayActivitiesCard({
  overview,
  coachAvailable = true,
  nextCoachAt = null,
}: {
  overview: LearningPlanOverview;
  coachAvailable?: boolean;
  nextCoachAt?: number | null;
}) {
  const plan = overview.plan;
  const engagementKey = plan ? `${ENGAGED_PLAN_KEY_PREFIX}${plan.id}` : null;
  const [engagedPlanKey, setEngagedPlanKey] = useState<string | null>(null);

  useEffect(() => {
    if (!engagementKey) return;
    try {
      setEngagedPlanKey(
        window.localStorage.getItem(engagementKey) === "1" ? engagementKey : null,
      );
    } catch {
      setEngagedPlanKey(null);
    }
  }, [engagementKey]);

  const complete = !plan || plan.totalCount === 0 || plan.completedCount >= plan.totalCount;
  const remaining = complete
    ? 0
    : 1 - plan.completedCount / plan.totalCount;
  const engaged = engagementKey !== null && engagedPlanKey === engagementKey;
  const strength = (22 + remaining * 33) * (engaged ? 0.65 : 1);
  const attentionStyle = {
    "--daily-activities-glow-strength": `${strength.toFixed(1)}%`,
    "--daily-activities-glow-radius": `${Math.round(18 + remaining * 20)}px`,
  } as CSSProperties;

  const markEngaged = () => {
    if (!engagementKey || engaged) return;
    setEngagedPlanKey(engagementKey);
    try {
      window.localStorage.setItem(engagementKey, "1");
    } catch {
      // The quieter in-memory state is enough when storage is unavailable.
    }
  };

  return (
    <section
      className={styles.card}
      data-attention-active={!complete}
      data-attention-pulse={!complete && !engaged}
      style={attentionStyle}
      onPointerDownCapture={markEngaged}
      onFocusCapture={markEngaged}
    >
      <LearningActivities
        overview={overview}
        coachAvailable={coachAvailable}
        nextCoachAt={nextCoachAt}
        className="mt-0"
      />
      <LearningPlanCompletionCelebration plan={plan} />
    </section>
  );
}

export function LearningActivities({ overview, coachAvailable = true, nextCoachAt = null, className }: { overview: LearningPlanOverview; coachAvailable?: boolean; nextCoachAt?: number | null; className?: string }) {
  const { learningProfileId, language } = useLanguage();
  const args = useMemo(() => learningProfileId ? todayArgs(learningProfileId) : null, [learningProfileId]);
  const ensureLearningPlan = useMutation(api.domains.learning_plan.interface.ensureToday);
  const swapLearningActivity = useMutation(api.domains.learning_plan.interface.swapActivity);
  const checkProgress = useMutation(api.domains.learning_plan.interface.checkProgress);
  const addMore = useMutation(api.domains.learning_plan.interface.addMore);
  const [expanded, setExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (overview.plan || !args) return;
    setError(null);
    if (args) void ensureLearningPlan(args).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not prepare Activities."));
  }, [args, ensureLearningPlan, overview]);

  const retry = () => {
    if (!args) return;
    setError(null);
    void ensureLearningPlan(args).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not prepare Activities."));
  };

  if (!overview.plan && !error) {
    return <div className="mt-5 flex min-h-20 items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Preparing today&apos;s Activities</div>;
  }
  if (error || !overview.plan) {
    return <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-destructive/20 px-3 py-2 text-sm"><span>{error ?? "Activities are unavailable."}</span><Button size="sm" variant="ghost" onClick={retry}><RefreshCw className="mr-1 size-4" />Retry</Button></div>;
  }

  const plan = overview.plan;
  const allVisible = expanded ? plan.activities : plan.activities.slice(0, 3);
  const groups = [
    { key: "anytime", label: "Anytime", activities: allVisible.filter((activity) => activity.availability === "anytime") },
    { key: "coach_window", label: "With L2", activities: allVisible.filter((activity) => activity.availability === "coach_window") },
  ].filter((group) => group.activities.length > 0);
  return (
    <div className={cn("mt-5 min-w-0", className)}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold">Today&apos;s Activities</h3>
        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{plan.completedCount} of {plan.totalCount}</span>
      </div>
      {groups.map((group) => <div key={group.key} className="mb-3">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
          <span>{group.label}</span>
          {group.key === "coach_window" && !coachAvailable && <span>{nextCoachAt ? `Opens ${new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(nextCoachAt))}` : "Opens during an availability window"}</span>}
        </div>
      <ul className="divide-y divide-border/60 border-y border-border/60">
        {group.activities.map((activity) => {
          const completed = activity.status === "completed";
          const locked = activity.availability === "coach_window" && !coachAvailable && !completed;
          return (
            <li
              key={activity.id}
              className={cn(
                "group relative flex min-h-14 items-center gap-3 py-2",
                completed && styles.activityRowCompleted,
              )}
              data-learning-activity-id={String(activity.id)}
            >
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border", completed ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>
                {completed ? <Check className="size-4" /> : activity.status === "in_progress" ? <Loader2 className="size-4" /> : <Circle className="size-3" />}
              </span>
              <Link href={locked ? "#" : activity.href} aria-disabled={locked} onClick={(event) => locked && event.preventDefault()} className="min-w-0 flex-1 rounded-sm py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className={cn("block truncate text-sm font-semibold", completed && "line-through")}>{activity.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{activity.detail}</span>
              </Link>
              {!completed && activity.status === "pending" && !plan.swapUsed && (
                <button
                  type="button"
                  disabled={busyId === activity.id}
                  onClick={() => { if (!learningProfileId) return; setBusyId(activity.id); void swapLearningActivity({ learningProfileId, activityId: activity.id as Id<"masteryMissions"> }).finally(() => setBusyId(null)); }}
                  className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                ><RotateCcw className={cn("size-3.5", busyId === activity.id && "animate-spin")} /><span className="hidden sm:inline">Swap</span></button>
              )}
              {!completed && (
                <button
                  type="button"
                  disabled={busyId === activity.id}
                  aria-label={`Check progress for ${activity.title}`}
                  onClick={() => {
                    if (!learningProfileId) return;
                    setBusyId(activity.id);
                    void checkProgress({ learningProfileId, activityId: activity.id as Id<"masteryMissions"> })
                      .then((result) => {
                        if (result === "completed") toast.success("Activity marked complete.");
                        else if (result === "already_complete") toast.success("Activity is already complete.");
                        else toast.info("No matching completion found yet.");
                      })
                      .catch((reason) => toast.error(reason instanceof Error ? reason.message : "Could not check this Activity."))
                      .finally(() => setBusyId(null));
                  }}
                  className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >{busyId === activity.id ? <Loader2 className="size-3.5 animate-spin" /> : <SearchCheck className="size-3.5" />}<span className="hidden sm:inline">Check progress</span></button>
              )}
              <Link href={locked ? "#" : activity.href} aria-disabled={locked} onClick={(event) => locked && event.preventDefault()} aria-label={locked ? `${activity.title} opens during a coach availability window` : `Open ${activity.title}`} className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowRight className="size-4" /></Link>
            </li>
          );
        })}
      </ul></div>)}
      {learningProfileId && args && (
        <OutsideL2Activity
          summary={overview.outsideL2}
          context={{
            learningProfileId,
            localDate: args.localDate,
            timeZone: args.timeZone,
            languageLabel: LANGUAGES[language].label,
          }}
        />
      )}
      <div className="mt-2 flex items-center justify-between gap-3">
        {plan.activities.length > 3 ? <button type="button" className="min-h-11 text-xs font-semibold text-muted-foreground hover:text-foreground" onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : `Show ${plan.activities.length - 3} more`}</button> : <span />}
        {plan.baseComplete && !plan.supplementalAdded && <Button size="sm" variant="ghost" onClick={() => learningProfileId && void addMore({ learningProfileId, planId: plan.id as Id<"masteryPlans"> })}>Add more</Button>}
      </div>
    </div>
  );
}
