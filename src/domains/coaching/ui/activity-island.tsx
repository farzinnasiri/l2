"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BatteryCharging,
  Check,
  ChevronDown,
  Clock3,
  ListChecks,
  SunMedium,
  X,
} from "lucide-react";
import { Dialog, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import type { DashboardData } from "@/domains/coaching/ui/chat-home-data";
import { LearningActivities } from "@/domains/learning-plan/ui/learning-activities";
import { ChatConsistencyIsland } from "@/domains/coaching/ui/chat-consistency-island";
import { AvailabilityShortcut } from "@/domains/coach-access/ui/availability-shortcut";
import styles from "./activity-island.module.css";
import { formatNextSessionStart } from "@/domains/coach-access/availability-presentation";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function ActivityIsland({
  data,
  coachAvailable,
  nextCoachAt,
  quiet = false,
  goalCompletion,
  onReportCommitment,
  onAdjustCommitment,
  chin,
}: {
  data: DashboardData | null | undefined;
  coachAvailable: boolean;
  nextCoachAt?: number | null;
  quiet?: boolean;
  goalCompletion?: { id: string; message: string } | null;
  onReportCommitment?: (goalId: string, commitmentId: string) => void;
  onAdjustCommitment?: (goalId: string, commitmentId: string) => void;
  /** Content that hangs from the pill as one connected shape (desktop Battery). */
  chin?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const layoutId = useId();
  const reduceMotion = useReducedMotion();
  const [mobileSheet, setMobileSheet] = useState(false);
  const [landscape, setLandscape] = useState("/images/today-daytime.png");
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const sync = () => setMobileSheet(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    const hour = new Date().getHours();
    setLandscape(
      hour >= 5 && hour < 11
        ? "/images/today-morning.png"
        : hour >= 11 && hour < 17
          ? "/images/today-daytime.png"
          : hour >= 17 && hour < 21
            ? "/images/today-evening.png"
            : "/images/today-night.png",
    );
  }, []);
  const plan = data?.learningPlan.plan;
  const ready = Boolean(plan && !plan.needsPublish);
  const total = plan?.totalCount ?? 0;
  const done = plan?.completedCount ?? 0;
  const progress = ready ? (total === 0 ? 1 : Math.min(1, done / total)) : 0;
  const complete = ready && progress === 1;
  const battery = Math.round(data?.learningPlan.languageBattery ?? 0);
  const localDate = data?.learningPlan.localDate;
  const dayLabel = localDate
    ? new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(new Date(`${localDate}T12:00:00`))
    : null;
  // Explicit user-requested status palette: red -> blue -> green.
  const color = !ready
    ? "var(--muted-foreground)"
    : progress <= 0.5
      ? `color-mix(in oklab, #e35d68 ${(1 - progress * 2) * 100}%, #568ffa)`
      : `color-mix(in oklab, #568ffa ${(2 - progress * 2) * 100}%, #39b77a)`;
  const tone = {
    "--island-status": color,
    "--today-landscape": `url("${landscape}")`,
  } as CSSProperties;
  const label = ready
    ? `Today, ${done} of ${total} activities complete`
    : "Today's activities";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className={styles.anchor} data-has-chin={chin ? true : undefined}>
        <motion.button
          ref={trigger}
          layoutId={reduceMotion || mobileSheet ? undefined : layoutId}
          onClick={() => setOpen(true)}
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={styles.trigger}
          style={tone}
          data-unfinished={ready && !complete && !quiet}
          data-ready={ready}
          data-goal-complete={Boolean(goalCompletion)}
          animate={{
            transform:
              goalCompletion && !reduceMotion
                ? ["scale(1)", "scale(1.07, 0.96)", "scale(1)"]
                : "scale(1)",
          }}
          transition={{ duration: 0.28, ease: MOTION_EASE_OUT }}
        >
          <span className={styles.ring}>
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="16" cy="16" r="13" className={styles.track} />
              <circle
                cx="16"
                cy="16"
                r="13"
                pathLength="1"
                className={styles.fill}
                style={{ strokeDashoffset: 1 - progress }}
              />
            </svg>
            {complete ? <Check size={13} /> : <ListChecks size={13} />}
          </span>
          <span className={styles.label}>Today</span>
          {ready ? (
            <span className={styles.count} aria-hidden="true">
              {done}/{total}
            </span>
          ) : null}
          {data ? (
            <span className={styles.mobileBattery} aria-hidden="true">
              · {battery}%
            </span>
          ) : null}
          <ChevronDown className={styles.chevron} size={13} />
        </motion.button>
        {chin && (
          <div className={styles.chin} style={tone} data-ready={ready}>
            {chin}
          </div>
        )}
        <AnimatePresence>
          {goalCompletion && !open && (
            <motion.div
              key={goalCompletion.id}
              className={styles.goalConfirmation}
              role="status"
              initial={{
                opacity: 0,
                transform: reduceMotion ? "none" : "translateY(-6px)",
              }}
              animate={{
                opacity: 1,
                transform: reduceMotion ? "none" : "translateY(0px)",
              }}
              exit={{
                opacity: 0,
                transform: reduceMotion ? "none" : "translateY(-6px)",
              }}
              transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
            >
              <Check size={14} aria-hidden="true" />
              {goalCompletion.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {open && (
          <DialogPortal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className={styles.overlay}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                trigger.current?.focus();
              }}
            >
              <motion.div
                className={styles.panel}
                layoutId={reduceMotion || mobileSheet ? undefined : layoutId}
                style={tone}
                initial={
                  mobileSheet
                    ? reduceMotion
                      ? { opacity: 0 }
                      : { transform: "translateY(100%)" }
                    : undefined
                }
                animate={
                  mobileSheet
                    ? reduceMotion
                      ? { opacity: 1 }
                      : { transform: "translateY(0%)" }
                    : undefined
                }
                exit={
                  mobileSheet
                    ? reduceMotion
                      ? { opacity: 0 }
                      : { transform: "translateY(100%)" }
                    : undefined
                }
                transition={{
                  duration: reduceMotion ? 0.16 : 0.28,
                  ease: [0.32, 0.72, 0, 1],
                }}
              >
                <div className={styles.sheetHandle} aria-hidden="true" />
                <div className={styles.panelHeader}>
                  <span className={styles.dayIcon} aria-hidden="true">
                    <SunMedium size={20} />
                  </span>
                  <DialogTitle className={styles.panelTitle}>
                    Your day
                  </DialogTitle>
                  {dayLabel ? (
                    <time className={styles.dayLabel} dateTime={localDate}>
                      {dayLabel}
                    </time>
                  ) : null}
                  <DialogPrimitive.Close
                    className={styles.close}
                    aria-label="Close today's activities"
                  >
                    <X size={18} />
                  </DialogPrimitive.Close>
                </div>
                <div
                  className={styles.body}
                  onClick={(event) => {
                    const link = (event.target as HTMLElement).closest("a");
                    if (
                      link &&
                      link.getAttribute("href") !== "#" &&
                      link.getAttribute("aria-disabled") !== "true"
                    )
                      setOpen(false);
                  }}
                >
                  <section
                    className={styles.daySummary}
                    aria-label="Today’s progress"
                  >
                    <div className={styles.summaryRing} aria-hidden="true">
                      <svg viewBox="0 0 72 72">
                        <circle
                          cx="36"
                          cy="36"
                          r="31"
                          className={styles.summaryTrack}
                        />
                        <circle
                          cx="36"
                          cy="36"
                          r="31"
                          pathLength="1"
                          className={styles.summaryFill}
                          style={{ strokeDashoffset: 1 - progress }}
                        />
                      </svg>
                      <span>
                        <strong>{ready ? `${done}/${total}` : "—"}</strong>
                        <small>{complete ? "done" : "today"}</small>
                      </span>
                    </div>
                  </section>
                  {data ? (
                    <LearningActivities
                      overview={data.learningPlan}
                      coachAvailable={coachAvailable}
                      nextCoachAt={nextCoachAt}
                      className="mt-0"
                      showOutsideActivity
                      presentation="island"
                      onReportCommitment={
                        onReportCommitment
                          ? (goalId, commitmentId) => {
                              setOpen(false);
                              onReportCommitment(goalId, commitmentId);
                            }
                          : undefined
                      }
                      onAdjustCommitment={
                        onAdjustCommitment
                          ? (goalId, commitmentId) => {
                              setOpen(false);
                              onAdjustCommitment(goalId, commitmentId);
                            }
                          : undefined
                      }
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {data === undefined
                        ? "Loading your activities…"
                        : "Activities are unavailable right now."}
                    </p>
                  )}
                  <div className={styles.mobileOverview}>
                    <div className={styles.mobileStatus}>
                      <span className={styles.mobileStatusIcon}>
                        <BatteryCharging size={20} />
                      </span>
                      <span>
                        <strong>
                          Language battery{data ? ` · ${battery}%` : ""}
                        </strong>
                        <small>
                          {battery < 35
                            ? "A short session will help recharge it."
                            : battery < 70
                              ? "A little practice keeps the rhythm going."
                              : "Your consistency is looking strong."}
                        </small>
                      </span>
                    </div>
                    <div className={styles.mobileStatus}>
                      <span className={styles.mobileStatusIcon}>
                        <Clock3 size={19} />
                      </span>
                      <span>
                        <strong>Today&apos;s practice availability</strong>
                        <small>
                          {coachAvailable
                            ? "L2 is fully available now."
                            : nextCoachAt
                              ? `Next full session ${formatNextSessionStart(nextCoachAt)}.`
                              : "Check your weekly practice times."}
                        </small>
                      </span>
                    </div>
                    <div className={styles.mobileLinks}>
                      <ChatConsistencyIsland
                        data={data}
                        menuLabel="Consistency"
                      />
                      <AvailabilityShortcut
                        morphFromTrigger
                        menuLabel="Weekly schedule"
                        triggerClassName="h-12 w-full justify-start rounded-xl border border-border bg-card px-3 shadow-sm"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPortal>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
