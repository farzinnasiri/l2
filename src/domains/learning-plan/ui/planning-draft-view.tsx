import { useId, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { localDateContext } from "@/platform/local-date";
import type { PlanningDraft } from "../planning-draft";
import { addressedCommitmentIds } from "../commitment-follow-up";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function formatGoalDate(value: string | null) {
  if (!value) return "Date to discuss";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return `By ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  })}`;
}

function formatNextDate(value: string | null, localDate: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return formatGoalDate(value);
  const target = new Date(`${value}T12:00:00`);
  const today = new Date(`${localDate}T12:00:00`);
  const days = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return "Check in";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return `In ${days} days`;
  return formatGoalDate(value);
}

type Mode = "home" | "proposal" | "agreed";

export function PlanningDraftView({
  plan,
  mode = "proposal",
  busy = false,
  onAgree,
  onChangeDate,
  onReport,
  onNeedHelp,
  onTalk,
  attempts = [],
}: {
  plan: PlanningDraft;
  mode?: Mode;
  busy?: boolean;
  onAgree?: () => void;
  onChangeDate?: (goalId: string, date: string) => Promise<void>;
  onReport?: (goalId: string, commitmentId?: string) => void;
  onNeedHelp?: (goalId: string, commitmentId?: string) => void;
  onTalk?: () => void;
  attempts?: ReadonlyArray<{ commitmentId?: string }>;
}) {
  const planViewId = useId();
  const [view, setView] = useState<"next" | "plan">("next");
  const [openGoalId, setOpenGoalId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const localDate = localDateContext().localDate;
  const reduceMotion = useReducedMotion();
  const direction = view === "plan" ? 1 : -1;
  const goals = plan.goals.filter(
    (goal) => goal.priority === "focus" || goal.priority === "maintain",
  );
  const commitments = plan.commitments ?? [];
  const addressedIds = addressedCommitmentIds(attempts);
  const nextCommitment =
    commitments.find((commitment) => !addressedIds.has(commitment.id)) ?? null;
  const fallbackActivity = plan.activities.find(
    (activity) => activity.id === plan.firstActivityId,
  );
  const primaryGoalId =
    nextCommitment?.goalId ?? fallbackActivity?.goalIds[0] ?? goals[0]?.id;
  const primaryGoal =
    goals.find((goal) => goal.id === primaryGoalId) ?? goals[0];
  const primaryCommitments = commitments.filter(
    (commitment) => commitment.goalId === primaryGoal?.id,
  );
  const nextAction =
    nextCommitment?.title ??
    (commitments.length > 0
      ? "You’ve checked in on every current step."
      : (fallbackActivity?.action ?? primaryGoal?.proof));
  const nextDate =
    nextCommitment?.targetDate ?? primaryGoal?.targetDate ?? null;
  const currentStep = nextCommitment
    ? primaryCommitments.findIndex(
        (commitment) => commitment.id === nextCommitment.id,
      ) + 1
    : primaryCommitments.length;
  const selectedGoalId = goals.some((goal) => goal.id === openGoalId)
    ? openGoalId
    : primaryGoal?.id;
  const supportedGoalIds = new Set(
    goals.flatMap((goal) => goal.supportsGoalIds ?? []),
  );
  const waitingGoalCount = plan.goals.filter(
    (goal) => goal.priority === "waiting" && !supportedGoalIds.has(goal.id),
  ).length;
  const label =
    mode === "proposal"
      ? "Proposed plan"
      : mode === "agreed"
        ? "Current plan"
        : "Your plan";

  function startDateEdit(goalId: string, targetDate: string | null) {
    setEditing(editing === goalId ? null : goalId);
    setDate(targetDate?.match(/^\d{4}-\d{2}-\d{2}$/) ? targetDate : "");
  }

  return (
    <motion.article
      layout
      transition={{
        layout: reduceMotion
          ? { duration: 0 }
          : { duration: 0.22, ease: MOTION_EASE_OUT },
      }}
      className={cn(
        mode === "home"
          ? "border-t border-border/60"
          : "border-y border-border/70 bg-muted/25",
      )}
      aria-label={label}
    >
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        {view === "next" ? (
          <motion.div
            key="next"
            custom={direction}
            variants={{
              enter: (travel: number) => ({
                opacity: 0,
                transform: reduceMotion
                  ? "translateY(0)"
                  : `translateY(${travel * 6}px)`,
              }),
              center: { opacity: 1, transform: "translateY(0)" },
              exit: (travel: number) => ({
                opacity: 0,
                transform: reduceMotion
                  ? "translateY(0)"
                  : `translateY(${travel * -4}px)`,
              }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
            className="px-4 py-4 sm:px-5 sm:py-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Flag className="size-3.5" />
                {label}
              </div>
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                {formatNextDate(nextDate, localDate)}
              </span>
            </div>

            {nextAction && (
              <h3 className="mt-4 max-w-2xl text-lg font-semibold leading-7 tracking-[-0.015em] sm:text-xl">
                {nextAction}
              </h3>
            )}

            {primaryGoal && (
              <p className="mt-2 text-xs text-muted-foreground">
                {primaryCommitments.length > 0
                  ? `Step ${currentStep} of ${primaryCommitments.length} · `
                  : "Next for "}
                {primaryGoal.title}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              {onReport && primaryGoal && nextCommitment && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => onReport(primaryGoal.id, nextCommitment?.id)}
                >
                  Check in
                </Button>
              )}
              {onNeedHelp && primaryGoal && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onNeedHelp(primaryGoal.id, nextCommitment?.id)}
                >
                  Need help
                </Button>
              )}
              <Button
                size="sm"
                variant="link"
                className="ml-auto px-0 text-muted-foreground"
                aria-controls={planViewId}
                onClick={() => {
                  setOpenGoalId(primaryGoal?.id ?? null);
                  setView("plan");
                }}
              >
                View plan
                <ChevronDown className="size-3.5" />
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="plan"
            id={planViewId}
            custom={direction}
            variants={{
              enter: (travel: number) => ({
                opacity: 0,
                transform: reduceMotion
                  ? "translateY(0)"
                  : `translateY(${travel * 6}px)`,
              }),
              center: { opacity: 1, transform: "translateY(0)" },
              exit: (travel: number) => ({
                opacity: 0,
                transform: reduceMotion
                  ? "translateY(0)"
                  : `translateY(${travel * -4}px)`,
              }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
          >
            <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
              <span className="text-xs font-semibold text-primary">
                {label}
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="-mr-2 text-muted-foreground"
                onClick={() => setView("next")}
              >
                Collapse
                <ChevronUp className="size-4" />
              </Button>
            </header>

            <div className="space-y-2 px-4 pb-2 sm:px-5">
              {goals.map((goal) => {
                const open = selectedGoalId === goal.id;
                const goalCommitments = commitments.filter(
                  (commitment) => commitment.goalId === goal.id,
                );
                const latestStepDate = goalCommitments.reduce<string | null>(
                  (latest, commitment) => {
                    if (!/^\d{4}-\d{2}-\d{2}$/.test(commitment.targetDate)) {
                      return latest;
                    }
                    return !latest || commitment.targetDate > latest
                      ? commitment.targetDate
                      : latest;
                  },
                  null,
                );
                const dateTooSoon = Boolean(
                  date && latestStepDate && date < latestStepDate,
                );
                return (
                  <section key={goal.id}>
                    <button
                      type="button"
                      className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-expanded={open}
                      onClick={() => setOpenGoalId(open ? null : goal.id)}
                    >
                      <span className="text-sm font-semibold">
                        {goal.title}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                        {formatGoalDate(goal.targetDate).replace(
                          /^By /,
                          "Goal ",
                        )}
                        <ChevronDown
                          className={cn(
                            "size-4 transition-transform motion-reduce:transition-none",
                            open && "rotate-180",
                          )}
                        />
                      </span>
                    </button>

                    {open && (
                      <div className="pb-5">
                        {goalCommitments.length > 0 && (
                          <ol className="relative space-y-3 pl-1">
                            {goalCommitments.map((commitment, index) => {
                              const addressed = addressedIds.has(commitment.id);
                              const current =
                                commitment.id === nextCommitment?.id;
                              const overdue =
                                !addressed && commitment.targetDate < localDate;
                              return (
                                <li
                                  key={commitment.id}
                                  className="grid grid-cols-[1rem_4.25rem_minmax(0,1fr)] items-start gap-2 text-xs"
                                >
                                  <span className="relative mt-1.5 grid size-3 place-items-center">
                                    {index < goalCommitments.length - 1 && (
                                      <span className="absolute top-3 h-7 w-px bg-border" />
                                    )}
                                    {addressed ? (
                                      <span className="relative grid size-3 place-items-center rounded-full bg-primary text-primary-foreground">
                                        <Check className="size-2" />
                                      </span>
                                    ) : (
                                      <span
                                        className={cn(
                                          "relative size-2 rounded-full border border-muted-foreground/60 bg-card",
                                          current &&
                                            !overdue &&
                                            "border-primary bg-primary",
                                          overdue &&
                                            "border-learning-warning bg-learning-warning-soft",
                                        )}
                                      />
                                    )}
                                  </span>
                                  <span className="pt-0.5 text-muted-foreground">
                                    {formatGoalDate(
                                      commitment.targetDate,
                                    ).replace(/^By /, "")}
                                    {overdue ? " · Check in" : ""}
                                  </span>
                                  <span
                                    className={cn(
                                      "pt-0.5 leading-5 text-muted-foreground",
                                      current &&
                                        !overdue &&
                                        "font-medium text-foreground",
                                      overdue &&
                                        "font-medium text-learning-warning-foreground",
                                      addressed && "line-through opacity-70",
                                    )}
                                  >
                                    {commitment.title}
                                  </span>
                                </li>
                              );
                            })}
                          </ol>
                        )}

                        <p className="mt-4 max-w-2xl text-xs leading-5 text-muted-foreground">
                          <span className="font-medium text-foreground">
                            Success means:{" "}
                          </span>
                          {goal.proof}
                        </p>

                        {onChangeDate && (
                          <div className="mt-3">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                startDateEdit(goal.id, goal.targetDate)
                              }
                              aria-expanded={editing === goal.id}
                            >
                              <CalendarDays className="size-3.5" />
                              Change goal date
                            </Button>
                            {editing === goal.id && (
                              <form
                                className="mt-2 flex flex-wrap items-center gap-2"
                                onSubmit={async (event) => {
                                  event.preventDefault();
                                  await onChangeDate(goal.id, date);
                                }}
                              >
                                <Input
                                  type="date"
                                  aria-label={`Target date for ${goal.title}`}
                                  value={date}
                                  min={latestStepDate ?? undefined}
                                  required
                                  disabled={busy}
                                  onChange={(event) =>
                                    setDate(event.target.value)
                                  }
                                  className="w-auto"
                                />
                                <Button
                                  type="submit"
                                  size="sm"
                                  disabled={
                                    busy ||
                                    !date ||
                                    date === goal.targetDate ||
                                    dateTooSoon
                                  }
                                >
                                  Save date
                                </Button>
                                {dateTooSoon && latestStepDate && (
                                  <p className="basis-full text-xs text-muted-foreground">
                                    The last step is{" "}
                                    {formatGoalDate(latestStepDate).replace(
                                      /^By /,
                                      "",
                                    )}
                                    . Pick that day or later, or ask L2 to
                                    adjust the steps.
                                  </p>
                                )}
                              </form>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>

            {(waitingGoalCount > 0 || onTalk) && (
              <footer className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-2 sm:px-5">
                {waitingGoalCount > 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Later · {waitingGoalCount}{" "}
                    {waitingGoalCount === 1 ? "goal" : "goals"}
                  </span>
                ) : (
                  <span />
                )}
                {onTalk && (
                  <Button size="sm" variant="ghost" onClick={onTalk}>
                    Adjust with L2
                  </Button>
                )}
              </footer>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {mode === "proposal" && onAgree && (
        <div className="flex items-center justify-between gap-3 border-t border-border/60 px-4 py-3 sm:px-5">
          <span className="text-xs text-muted-foreground">Not saved yet</span>
          <Button size="sm" disabled={busy || !goals.length} onClick={onAgree}>
            <Check className="size-4" />
            {busy ? "Saving…" : "Save plan"}
          </Button>
        </div>
      )}
    </motion.article>
  );
}
