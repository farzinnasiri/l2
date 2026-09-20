"use client";

import {
  type CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  Brain,
  Check,
  ChevronDown,
  Circle,
  Flag,
  Headphones,
  Image,
  LibraryBig,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Mic2,
  Plus,
  RefreshCw,
  RotateCcw,
  ScanText,
  type LucideIcon,
} from "lucide-react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import {
  LANGUAGES,
  useLanguage,
} from "@/domains/learning-profile/ui/language-context";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/ui/rolling-number";
import {
  CardSheen,
  cardSurface,
  daylightShadow,
  usePointerSheen,
} from "@/components/ui/card-surface";
import { OutsideL2Activity } from "./outside-l2-activity";
import { LearningPlanCompletionCelebration } from "./learning-plan-completion-celebration";
import styles from "./learning-activities.module.css";
import { localDateContext } from "@/platform/local-date";

function todayArgs(learningProfileId: Id<"learningProfiles">) {
  return { learningProfileId, ...localDateContext() };
}

export type LearningPlanOverview = FunctionReturnType<
  typeof api.domains.learning_plan.interface.getOverview
>;

const ENGAGED_PLAN_KEY_PREFIX = "l2:daily-activities-engaged:";
const COLLAPSED_COMPLETED_GROUPS = 3;

function activityIcon(kind: string): LucideIcon {
  switch (kind) {
    case "practice":
      return Brain;
    case "reading":
    case "reading_lab":
      return BookOpenText;
    case "roleplay":
      return MessageCircle;
    case "guided_learning":
      return LibraryBig;
    case "scene_description":
      return Image;
    case "capture":
      return ScanText;
    case "speaking":
      return Mic2;
    default:
      return Brain;
  }
}

export function TodayActivitiesCard({
  overview,
  coachAvailable = true,
  nextCoachAt = null,
  onReportCommitment,
  onAdjustCommitment,
}: {
  overview: LearningPlanOverview;
  coachAvailable?: boolean;
  nextCoachAt?: number | null;
  onReportCommitment?: (goalId: string, commitmentId: string) => void;
  onAdjustCommitment?: (goalId: string, commitmentId: string) => void;
}) {
  const plan = overview.plan;
  const engagementKey = plan ? `${ENGAGED_PLAN_KEY_PREFIX}${plan.id}` : null;
  const [engagedPlanKey, setEngagedPlanKey] = useState<string | null>(null);
  const sheen = usePointerSheen();

  useEffect(() => {
    if (!engagementKey) return;
    try {
      setEngagedPlanKey(
        window.localStorage.getItem(engagementKey) === "1"
          ? engagementKey
          : null,
      );
    } catch {
      setEngagedPlanKey(null);
    }
  }, [engagementKey]);

  const complete =
    !plan || plan.totalCount === 0 || plan.completedCount >= plan.totalCount;
  const remaining = complete ? 0 : 1 - plan.completedCount / plan.totalCount;
  const engaged = engagementKey !== null && engagedPlanKey === engagementKey;
  const strength = (22 + remaining * 33) * (engaged ? 0.65 : 1);
  const attentionStyle = {
    "--daily-activities-glow-strength": `${strength.toFixed(1)}%`,
    "--daily-activities-glow-radius": `${Math.round(18 + remaining * 20)}px`,
    "--daily-activities-glow-progress": `${((1 - remaining) * 100).toFixed(1)}%`,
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
      className={cn(styles.card, cardSurface, daylightShadow)}
      data-attention-active={!complete}
      data-attention-pulsing={!complete && !engaged}
      style={attentionStyle}
      onPointerDownCapture={markEngaged}
      onFocusCapture={markEngaged}
      {...sheen}
    >
      <CardSheen />
      <LearningActivities
        overview={overview}
        coachAvailable={coachAvailable}
        nextCoachAt={nextCoachAt}
        onReportCommitment={onReportCommitment}
        onAdjustCommitment={onAdjustCommitment}
        className="mt-0"
      />
      <LearningPlanCompletionCelebration plan={plan} />
    </section>
  );
}

export function LearningActivities({
  overview,
  coachAvailable = true,
  nextCoachAt = null,
  onReportCommitment,
  onAdjustCommitment,
  className,
  showOutsideActivity = true,
  presentation = "default",
}: {
  overview: LearningPlanOverview;
  coachAvailable?: boolean;
  nextCoachAt?: number | null;
  onReportCommitment?: (goalId: string, commitmentId: string) => void;
  onAdjustCommitment?: (goalId: string, commitmentId: string) => void;
  className?: string;
  showOutsideActivity?: boolean;
  presentation?: "default" | "island";
}) {
  const { learningProfileId, language } = useLanguage();
  const args = useMemo(
    () => (learningProfileId ? todayArgs(learningProfileId) : null),
    [learningProfileId],
  );
  const ensureLearningPlan = useMutation(
    api.domains.learning_plan.interface.ensureToday,
  );
  const swapLearningActivity = useMutation(
    api.domains.learning_plan.interface.swapActivity,
  );
  const addMore = useMutation(api.domains.learning_plan.interface.addMore);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const inIsland = presentation === "island";

  // Only activities that complete while you are watching earn the moment.
  // Anything already done when the card mounts is seeded in silently.
  const seededCompletions = useRef(false);
  const knownCompletions = useRef<Set<string>>(new Set());
  const [celebratingIds, setCelebratingIds] = useState<string[]>([]);

  useEffect(() => {
    const plan = overview.plan;
    if (!plan) return;
    const completedIds = plan.activities
      .filter((activity) => activity.status === "completed")
      .map((activity) => String(activity.id));

    if (!seededCompletions.current) {
      seededCompletions.current = true;
      knownCompletions.current = new Set(completedIds);
      return;
    }

    const fresh = completedIds.filter(
      (id) => !knownCompletions.current.has(id),
    );
    knownCompletions.current = new Set(completedIds);
    if (fresh.length === 0) return;

    setCelebratingIds(fresh);
    const timer = window.setTimeout(() => setCelebratingIds([]), 700);
    return () => window.clearTimeout(timer);
  }, [overview.plan]);

  useEffect(() => {
    if (!args || (overview.plan && !overview.plan.needsPublish)) return;
    setError(null);
    if (args)
      void ensureLearningPlan(args).catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not prepare activities.",
        ),
      );
  }, [args, ensureLearningPlan, overview]);

  const retry = () => {
    if (!args) return;
    setError(null);
    void ensureLearningPlan(args).catch((reason) =>
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not prepare activities.",
      ),
    );
  };

  if ((!overview.plan || overview.plan.needsPublish) && !error) {
    return (
      <div className="mt-5 flex min-h-20 items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Preparing today&apos;s
        activities
      </div>
    );
  }
  if (error || !overview.plan) {
    return (
      <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-destructive/20 px-3 py-2 text-sm">
        <span>{error ?? "Activities are unavailable."}</span>
        <Button size="sm" variant="ghost" onClick={retry}>
          <RefreshCw className="mr-1 size-4" />
          Retry
        </Button>
      </div>
    );
  }

  const plan = overview.plan;
  const commitment = overview.dueCommitment;
  const alsoCompleted = plan.alsoCompleted ?? [];
  const groupedAlsoCompleted = Array.from(
    alsoCompleted
      .reduce((groups, activity) => {
        const key = `${activity.launchKind}:${activity.detail ?? ""}`;
        const existing = groups.get(key);
        if (existing) existing.count += 1;
        else groups.set(key, { ...activity, count: 1 });
        return groups;
      }, new Map<string, (typeof alsoCompleted)[number] & { count: number }>())
      .values(),
  );
  const visibleAlsoCompleted = showAllCompleted
    ? groupedAlsoCompleted
    : groupedAlsoCompleted.slice(0, COLLAPSED_COMPLETED_GROUPS);
  const hiddenCompletedGroupCount =
    groupedAlsoCompleted.length - visibleAlsoCompleted.length;
  const groups = [
    // "With L2" is the product's name, so it never swaps language.
    {
      key: "anytime",
      label: "Anytime",
      copyId: "plan.anytime" as const,
      activities: plan.activities.filter(
        (activity) => activity.availability === "anytime",
      ),
    },
    {
      key: "coach_window",
      label: "With L2",
      copyId: null,
      activities: plan.activities.filter(
        (activity) => activity.availability === "coach_window",
      ),
    },
  ].filter((group) => group.activities.length > 0);
  // The first row the learner can actually act on, in the order the groups render.
  const nextActivityId =
    groups
      .flatMap((group) => group.activities)
      .find(
        (activity) =>
          activity.status !== "completed" &&
          !(activity.availability === "coach_window" && !coachAvailable),
      )?.id ?? null;
  return (
    <div className={cn("mt-5 min-w-0", inIsland && styles.island, className)}>
      <div
        className={cn(
          "mb-2 flex items-center justify-between gap-3",
          inIsland && styles.planHeading,
        )}
      >
        <h3 className="text-sm font-bold">
          {inIsland ? "Today’s plan" : <AdaptiveText id="plan.today" />}
        </h3>
        {!inIsland && (
          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
            <RollingNumber value={plan.completedCount} /> of {plan.totalCount}
          </span>
        )}
      </div>
      {commitment && (
        <div className="mb-4">
          <div className="mb-1 text-[11px] font-semibold text-muted-foreground">
            In real life
          </div>
          <div
            className="rounded-xl bg-primary/[0.07] px-3 py-3"
            data-plan-commitment-id={commitment.id}
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
                <Flag className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-5">
                  {commitment.title}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {commitment.timing === "due"
                    ? "Due today · Tell L2 how it went"
                    : `Was due ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(`${commitment.targetDate}T12:00:00`))} · Check in or adjust it`}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 pl-10">
              {onReportCommitment && (
                <Button
                  size="sm"
                  onClick={() =>
                    onReportCommitment(commitment.goalId, commitment.id)
                  }
                >
                  Check in
                </Button>
              )}
              {onAdjustCommitment && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onAdjustCommitment(commitment.goalId, commitment.id)
                  }
                >
                  Adjust plan
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      {groups.map((group) => (
        <div
          key={group.key}
          className={cn("mb-3", inIsland && styles.activityGroup)}
        >
          <div
            className={cn(
              "mb-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground",
              inIsland && styles.groupLabel,
            )}
          >
            <span>
              {group.copyId ? <AdaptiveText id={group.copyId} /> : group.label}
            </span>
            {group.key === "coach_window" && !coachAvailable && (
              <span>
                {nextCoachAt
                  ? `Opens ${new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(nextCoachAt))}`
                  : "Opens during an availability window"}
              </span>
            )}
          </div>
          <ul
            className={cn(
              "divide-y divide-border/60 border-y border-border/60",
              inIsland && styles.activityList,
            )}
          >
            {group.activities.map((activity) => {
              const completed = activity.status === "completed";
              const completing = celebratingIds.includes(String(activity.id));
              const locked =
                activity.availability === "coach_window" &&
                !coachAvailable &&
                !completed;
              const href = activity.href ?? "#";
              const ActivityIcon = activityIcon(activity.launchKind);
              const activityText = (
                <>
                  <span
                    className={cn(
                      "inline-block max-w-full truncate align-top text-sm font-semibold",
                      styles.title,
                      completed && styles.titleCompleted,
                      completing && styles.titleCompleting,
                    )}
                  >
                    {activity.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {activity.detail}
                  </span>
                </>
              );
              return (
                <li
                  key={activity.id}
                  className={cn(
                    "group relative flex min-h-14 items-center gap-3 py-2",
                    inIsland && styles.activityRow,
                    completed && styles.activityRowCompleted,
                    completing && styles.rowCompleting,
                  )}
                  data-learning-activity-id={String(activity.id)}
                >
                  <span
                    className={cn(
                      "relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-full border",
                      inIsland && styles.completionMarker,
                      completed
                        ? "border-primary text-primary-foreground"
                        : activity.id === nextActivityId
                          ? styles.nextActivityMarker
                          : "border-border text-muted-foreground",
                      completing && styles.markerCompleting,
                    )}
                  >
                    {completed && (
                      <span aria-hidden="true" className={styles.markerFill} />
                    )}
                    <span className="relative grid place-items-center">
                      {completed ? (
                        <Check className={cn("size-4", styles.check)} />
                      ) : activity.status === "in_progress" ? (
                        <Loader2 className="size-4" />
                      ) : (
                        <Circle className="size-3" />
                      )}
                    </span>
                  </span>
                  {inIsland && (
                    <span className={styles.activityIcon} aria-hidden="true">
                      <ActivityIcon className="size-4" />
                    </span>
                  )}
                  {completed ? (
                    <span
                      className={cn(
                        "min-w-0 flex-1 py-1",
                        inIsland && styles.activityText,
                      )}
                    >
                      {activityText}
                    </span>
                  ) : (
                    <Link
                      href={locked ? "#" : href}
                      aria-disabled={locked}
                      onClick={(event) => locked && event.preventDefault()}
                      className={cn(
                        "min-w-0 flex-1 rounded-sm py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        inIsland && styles.activityText,
                      )}
                    >
                      {activityText}
                    </Link>
                  )}
                  {!completed &&
                    (activity.status === "pending" ||
                      activity.status === "in_progress") &&
                    activity.swappable &&
                    !plan.swapUsed && (
                      <button
                        type="button"
                        disabled={busyId === activity.id}
                        onClick={() => {
                          if (!learningProfileId) return;
                          setBusyId(activity.id);
                          void swapLearningActivity({
                            learningProfileId,
                            activityId: activity.id as Id<"masteryMissions">,
                          }).finally(() => setBusyId(null));
                        }}
                        className={cn(
                          "group/swap inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          inIsland && styles.swapButton,
                        )}
                      >
                        <RotateCcw
                          className={cn(
                            "size-3.5 transition-transform duration-[var(--duration-surface)] ease-[var(--ease-out-quint)]",
                            busyId === activity.id
                              ? "animate-spin"
                              : "group-hover/swap:-rotate-180",
                          )}
                        />
                        <span className="hidden sm:inline">Swap</span>
                      </button>
                    )}
                  {!completed && (
                    <Link
                      href={locked ? "#" : href}
                      aria-disabled={locked}
                      onClick={(event) => locked && event.preventDefault()}
                      aria-label={
                        locked
                          ? `${activity.title} opens during a coach availability window`
                          : `Open ${activity.title}`
                      }
                      className={cn(
                        "group/open grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        inIsland && styles.openActivity,
                      )}
                    >
                      {locked ? (
                        <LockKeyhole className="size-4" />
                      ) : (
                        <ArrowRight className="size-4 transition-transform duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] group-hover/open:translate-x-0.5" />
                      )}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {alsoCompleted.length > 0 && (
        <div className={cn("mb-3", inIsland && styles.activityGroup)}>
          <div
            className={cn(
              "mb-1 text-[11px] font-semibold text-muted-foreground",
              inIsland && styles.groupLabel,
            )}
          >
            Also completed today
          </div>
          <ul
            className={cn(
              "divide-y divide-border/60 border-y border-border/60",
              inIsland && styles.activityList,
            )}
          >
            {visibleAlsoCompleted.map((activity) => {
              const ActivityIcon = activityIcon(activity.launchKind);
              return (
                <li
                  key={activity.id}
                  className={cn(
                    "flex min-h-14 items-center gap-3 py-2",
                    inIsland && styles.activityRow,
                  )}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-primary bg-primary text-primary-foreground">
                    <Check className="size-4" />
                  </span>
                  {inIsland && (
                    <span className={styles.activityIcon} aria-hidden="true">
                      <ActivityIcon className="size-4" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 py-1">
                    <span className="block truncate text-sm font-semibold">
                      {activity.title}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {activity.detail ??
                        (activity.launchKind === "capture"
                          ? `${activity.count} ${activity.count === 1 ? "term" : "terms"} captured`
                          : activity.count === 1
                            ? "1 completed activity"
                            : `${activity.count} completed activities`)}
                    </span>
                  </span>
                  {activity.count > 1 && activity.launchKind !== "capture" && (
                    <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
                      {activity.count}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {groupedAlsoCompleted.length > COLLAPSED_COMPLETED_GROUPS && (
            <button
              type="button"
              aria-expanded={showAllCompleted}
              onClick={() => setShowAllCompleted((current) => !current)}
              className="mt-1 inline-flex min-h-10 items-center gap-1 rounded-md px-1 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showAllCompleted
                ? "Show less"
                : `Show ${hiddenCompletedGroupCount} more`}
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform",
                  showAllCompleted && "rotate-180",
                )}
              />
            </button>
          )}
        </div>
      )}
      {inIsland && plan.baseComplete && !plan.supplementalAdded && (
        <div className={styles.addMoreRow}>
          <Button
            size="sm"
            variant="ghost"
            className={styles.addMoreButton}
            onClick={() =>
              learningProfileId &&
              void addMore({
                learningProfileId,
                planId: plan.id as Id<"masteryPlans">,
              })
            }
          >
            <Plus className="size-4" /> Add another activity
          </Button>
          <span>Only if you want more today.</span>
        </div>
      )}
      {showOutsideActivity && learningProfileId && args && (
        <OutsideL2Activity
          summary={overview.outsideL2}
          context={{
            learningProfileId,
            localDate: args.localDate,
            timeZone: args.timeZone,
            languageLabel: LANGUAGES[language].label,
          }}
          trigger={
            inIsland ? (
              <button
                type="button"
                className={styles.outsideCard}
                aria-label={`Add time spent with ${LANGUAGES[language].label}`}
              >
                <span className={styles.outsideIcon}>
                  <Headphones className="size-5" />
                </span>
                <span className={styles.outsideContent}>
                  <strong>Spend time with {LANGUAGES[language].label}</strong>
                  <small>
                    {overview.outsideL2.durationMinutes > 0
                      ? `${overview.outsideL2.durationMinutes} min added today`
                      : overview.outsideL2.suggestedMinutes > 0
                        ? `About ${overview.outsideL2.suggestedMinutes} min today`
                        : "Bring the language into your day"}
                  </small>
                  <span className={styles.exposureProgress} aria-hidden="true">
                    {Array.from({ length: 8 }, (_, index) => (
                      <i
                        key={index}
                        data-filled={
                          index < Math.round(overview.outsideL2.progress * 8)
                        }
                      />
                    ))}
                  </span>
                </span>
                <span className={styles.outsideAdd}>
                  <Plus className="size-4" /> Add
                </span>
              </button>
            ) : undefined
          }
        />
      )}
      {!inIsland && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <span />
          {plan.baseComplete && !plan.supplementalAdded && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                learningProfileId &&
                void addMore({
                  learningProfileId,
                  planId: plan.id as Id<"masteryPlans">,
                })
              }
            >
              Add more
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
