"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CalendarMinus2,
  CalendarRange,
  Check,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createWideEvent } from "@/platform/observability/wide-events";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { describeCoachScheduleSaveError } from "@/domains/coach-access/schedule-errors";
import {
  L2Face,
  type L2Expression,
} from "@/platform/sensory/l2-face/l2-face";
import {
  coachDraftFromScheduleDraft,
  daysInCoachDraft,
  deriveCoachSchedulePresentation,
  scheduleDraftFromCoachDraft,
  scheduleWithDayCount,
  toggleScheduleAllDay,
  toggleSchedulePart,
  type ScheduleDraft,
} from "../schedule-draft";
import {
  formatScheduleSlot,
  scheduleCommitmentCopy,
  scheduleCompletionCopy,
  scheduleReviewCopy,
  timeBand,
  type ScheduleRecommendation,
} from "../schedule-review-copy";
import { CommitmentStep, TimeMatrixStep } from "./coach-schedule-steps";
import { useAutoOverlay } from "@/platform/browser/auto-overlay-provider";
import { FEATURES } from "@/constants/features";

export type ScheduleReviewData = Extract<
  FunctionReturnType<typeof api.domains.coach_access.schedule_review_interface.get>,
  { status: "recommended" }
>;

type ReviewStep = "review" | "commitment" | "times";

const DAY_MS = 86_400_000;
const DISMISSAL_STORAGE_KEY = "l2:coach-schedule-review:dismissal";
const DISMISSAL_TTL = {
  close: DAY_MS,
  temporary: 7 * DAY_MS,
  kept: 28 * DAY_MS,
} as const;

function dismissalStorageKey(learningProfileId: Id<"learningProfiles">) {
  return `${DISMISSAL_STORAGE_KEY}:${learningProfileId}`;
}

type StoredDismissal = {
  recommendationKey: string;
  learningProfileId: string;
  dismissedUntil: number;
};

function activeDismissal(
  learningProfileId: Id<"learningProfiles">,
  recommendationKey: string,
) {
  try {
    const storageKey = dismissalStorageKey(learningProfileId);
    const value = window.localStorage.getItem(storageKey);
    if (!value) return null;
    const dismissal = JSON.parse(value) as Partial<StoredDismissal>;
    if (
      dismissal.learningProfileId !== String(learningProfileId)
      || dismissal.recommendationKey !== recommendationKey
      || typeof dismissal.dismissedUntil !== "number"
      || dismissal.dismissedUntil <= Date.now()
    ) {
      window.localStorage.removeItem(storageKey);
      return null;
    }
    return dismissal as StoredDismissal;
  } catch {
    return null;
  }
}

function storeDismissal(
  learningProfileId: Id<"learningProfiles">,
  recommendationKey: string,
  ttlMs: number,
) {
  const dismissedUntil = Date.now() + ttlMs;
  try {
    window.localStorage.setItem(dismissalStorageKey(learningProfileId), JSON.stringify({
      recommendationKey,
      learningProfileId: String(learningProfileId),
      dismissedUntil,
    } satisfies StoredDismissal));
  } catch {
    return null;
  }
  return dismissedUntil;
}

function clearDismissal(learningProfileId: Id<"learningProfiles">) {
  try {
    window.localStorage.removeItem(dismissalStorageKey(learningProfileId));
  } catch {
    // Browser storage is only a convenience; the server remains authoritative.
  }
}

function reviewEvent(
  action: string,
  data: ScheduleReviewData,
  learningProfileId: Id<"learningProfiles">,
) {
  const currentDays = new Set(
    data.recommendation.currentSlots.map((slot) => slot.weekday),
  ).size;
  const proposedDays = new Set(
    data.recommendation.proposedSlots.map((slot) => slot.weekday),
  ).size;
  return createWideEvent("coach_schedule_review")
    .set("coach_schedule_review.action", action)
    .set("coach_schedule_review.kind", data.recommendation.kind)
    .set("coach_schedule_review.recommendation_key", data.recommendation.key)
    .set("coach_schedule_review.policy_version", data.diagnostics.policyVersion)
    .set("coach_schedule_review.auto_open", data.autoOpen)
    .set("coach_schedule_review.current_days", currentDays)
    .set("coach_schedule_review.proposed_days", proposedDays)
    .set(
      "coach_schedule_review.current_slots",
      data.recommendation.currentSlots.length,
    )
    .set(
      "coach_schedule_review.affected_slots",
      data.recommendation.affectedSlots.length,
    )
    .set(
      "coach_schedule_review.proposed_slots",
      data.recommendation.proposedSlots.length,
    )
    .set(
      "coach_schedule_review.evidence_attended",
      data.recommendation.evidence.attended,
    )
    .set(
      "coach_schedule_review.evidence_missed",
      data.recommendation.evidence.missed,
    )
    .set(
      "coach_schedule_review.evidence_observed",
      data.recommendation.evidence.observed,
    )
    .set("coach_schedule.revision", data.schedule.revision)
    .set("coach_schedule.learning_profile_id", String(learningProfileId));
}

const WEEKDAYS = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function capitalize(value: string) {
  return `${value[0]?.toUpperCase() ?? ""}${value.slice(1)}`;
}

function slotKey(slot: { weekday: number; startMinute: number }) {
  return `${slot.weekday}:${slot.startMinute}`;
}

function proposalStartsFor(recommendation: ScheduleRecommendation) {
  return Object.fromEntries(
    recommendation.affectedSlots.flatMap((affectedSlot, index) => {
      const suggestedSlot = recommendation.suggestedSlots[index];
      return suggestedSlot
        ? [[slotKey(affectedSlot), suggestedSlot.startMinute]]
        : [];
    }),
  );
}

function recommendationWithProposal(
  recommendation: ScheduleRecommendation,
  proposalStarts: Record<string, number>,
): ScheduleRecommendation {
  if (recommendation.suggestedSlots.length === 0) return recommendation;
  const suggestedSlots = recommendation.affectedSlots.flatMap(
    (affectedSlot, index) => {
      const suggestedSlot = recommendation.suggestedSlots[index];
      if (!suggestedSlot) return [];
      return [{
        ...suggestedSlot,
        startMinute: proposalStarts[slotKey(affectedSlot)]
          ?? suggestedSlot.startMinute,
      }];
    },
  );
  const affected = new Set(recommendation.affectedSlots.map(slotKey));
  const proposedSlots = [
    ...recommendation.currentSlots.filter((slot) => !affected.has(slotKey(slot))),
    ...suggestedSlots,
  ]
    .filter((slot, index, slots) =>
      slots.findIndex((candidate) => slotKey(candidate) === slotKey(slot)) === index
    )
    .sort((left, right) =>
      left.weekday - right.weekday || left.startMinute - right.startMinute
    );
  return { ...recommendation, suggestedSlots, proposedSlots };
}

function unchangedScheduleNote(recommendation: ScheduleReviewData["recommendation"]) {
  const affected = new Set(recommendation.affectedSlots.map(slotKey));
  const unchanged = recommendation.currentSlots.filter((slot) => !affected.has(slotKey(slot)));
  if (unchanged.length === 0) return null;
  if (unchanged.length === 1) {
    return `${formatScheduleSlot(unchanged[0])} stays unchanged.`;
  }
  return `${unchanged.map(formatScheduleSlot).join(" and ")} stay unchanged.`;
}

function L2SpeechBubble({
  expression,
  eyebrow,
  title,
  body,
  large = false,
}: {
  expression: L2Expression;
  eyebrow?: string;
  title: string;
  body: string;
  large?: boolean;
}) {
  return (
    <div className="relative z-10 flex items-start gap-3 sm:gap-4">
      <L2Face
        expression={expression}
        size="card"
        className={large ? "!size-20 shrink-0 sm:!size-28" : "!size-14 shrink-0"}
      />
      <DialogHeader className="relative min-w-0 flex-1 rounded-2xl border border-border/80 bg-background px-4 py-3.5 text-left shadow-xs sm:px-5 sm:py-4">
        <span
          className="absolute -left-2 top-7 size-4 rotate-45 border-b border-l border-border/80 bg-background"
          aria-hidden="true"
        />
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
        )}
        <DialogTitle className={large ? "text-xl leading-tight sm:text-3xl" : "text-base leading-5 sm:text-lg"}>
          {title}
        </DialogTitle>
        <DialogDescription
          id="coach-schedule-review-description"
          className={large ? "max-w-xl text-sm leading-6" : "text-xs leading-5 sm:text-sm"}
        >
          {body}
        </DialogDescription>
      </DialogHeader>
    </div>
  );
}

function ScheduleReviewCue({ container, children }: { container?: HTMLElement | null; children: React.ReactNode }) {
  if (container === undefined) return children;
  return container ? createPortal(children, container) : null;
}

export function ScheduleReviewSurface({
  learningProfileId,
  learnerName,
  enabled = true,
  showCue = true,
  onRecommendationChange,
  cueContainer,
}: {
  learningProfileId: Id<"learningProfiles"> | null;
  learnerName?: string | null;
  enabled?: boolean;
  showCue?: boolean;
  onRecommendationChange?: (recommended: boolean) => void;
  cueContainer?: HTMLElement | null;
}) {
  const [presentationNow] = useState(() => Date.now());
  const trackedEvaluation = useRef<string | null>(null);
  const result = useQuery(
    api.domains.coach_access.schedule_review_interface.get,
    FEATURES.COACH_SCHEDULE_REVIEW_ENABLED && enabled && learningProfileId
      ? { learningProfileId, presentationNow }
      : "skip",
  );

  useEffect(() => {
    if (!learningProfileId || !result) return;
    const evaluationKey = [
      learningProfileId,
      result.status,
      result.status === "recommended" ? result.recommendation.key : result.reason,
      presentationNow,
    ].join(":");
    if (trackedEvaluation.current === evaluationKey) return;
    trackedEvaluation.current = evaluationKey;

    const diagnostics = result.diagnostics;
    if (!diagnostics) return;
    const event = createWideEvent("coach_schedule_review")
      .set("coach_schedule_review.action", "evaluated")
      .set("coach_schedule_review.eligible", result.status === "recommended")
      .set(
        "coach_schedule_review.reason",
        result.status === "recommended" ? "recommended" : result.reason,
      )
      .set("coach_schedule_review.policy_version", diagnostics.policyVersion)
      .set("coach_schedule.revision", diagnostics.scheduleRevision)
      .set("coach_schedule_review.considered_outcomes", diagnostics.consideredOutcomes)
      .set(
        "coach_schedule_review.reused_historical_outcomes",
        diagnostics.reusedHistoricalOutcomes,
      )
      .set("coach_schedule_fit.score", diagnostics.scheduleFitScore)
      .set("coach_schedule_fit.observed_appointments", diagnostics.observedAppointments)
      .set("coach_schedule_fit.attended_appointments", diagnostics.attendedAppointments)
      .set("coach_schedule_fit.missed_appointments", diagnostics.missedAppointments)
      .set("coach_schedule_fit.consecutive_misses", diagnostics.consecutiveMisses)
      .set("coach_schedule_fit.observed_days", diagnostics.observedDays)
      .set("coach_schedule_fit.missed_days", diagnostics.missedDays)
      .set("coach_schedule.learning_profile_id", String(learningProfileId));
    if (result.status === "recommended") {
      event
        .set("coach_schedule_review.kind", result.recommendation.kind)
        .set("coach_schedule_review.recommendation_key", result.recommendation.key);
    }
    event.success().emit();
  }, [learningProfileId, presentationNow, result]);

  useEffect(() => {
    if (!result) return;
    onRecommendationChange?.(result.status === "recommended");
  }, [onRecommendationChange, result]);

  if (!learningProfileId || result?.status !== "recommended") return null;

  return (
    <ScheduleReviewExperience
      key={result.recommendation.key}
      learningProfileId={learningProfileId}
      review={result}
      learnerName={learnerName}
      showCue={showCue}
      cueContainer={cueContainer}
    />
  );
}

export function ScheduleReviewExperience({
  learningProfileId,
  review,
  learnerName,
  showCue = true,
  cueContainer,
}: {
  learningProfileId: Id<"learningProfiles">;
  review: ScheduleReviewData;
  learnerName?: string | null;
  showCue?: boolean;
  cueContainer?: HTMLElement | null;
}) {
  const respond = useMutation(api.domains.coach_access.schedule_review_interface.respond);
  const saveSchedule = useMutation(api.domains.coach_access.availability_interface.saveRecurringSchedule);
  const { playSound } = useSoundEffects();
  const detectedRecommendation = review.recommendation;
  const [proposalStarts, setProposalStarts] = useState<Record<string, number>>(
    () => proposalStartsFor(detectedRecommendation),
  );
  const recommendation = useMemo(
    () => recommendationWithProposal(detectedRecommendation, proposalStarts),
    [detectedRecommendation, proposalStarts],
  );
  const initialDraft = useMemo(() => ({
    timeZone: review.schedule.timeZone,
    weeklySlots: recommendation.proposedSlots,
    notificationsEnabled: review.schedule.notificationsEnabled,
    reminderOffsetMinutes: review.schedule.reminderOffsetMinutes,
  }), [recommendation.proposedSlots, review.schedule]);
  const initialDays = Math.min(
    Math.max(daysInCoachDraft(initialDraft), review.allowance.minDays),
    review.allowance.maxDays,
  );
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<ReviewStep>("review");
  const [daysPerWeek, setDaysPerWeek] = useState(initialDays);
  const [schedule, setSchedule] = useState<ScheduleDraft>(() =>
    scheduleDraftFromCoachDraft(initialDraft, review.allowance),
  );
  const [pending, setPending] = useState(false);
  const [autoEligible, setAutoEligible] = useState(false);
  const trackedAutoOpen = useRef(false);
  const autoPresentation = useRef(false);
  const trackedStep = useRef<string | null>(null);
  const copy = scheduleReviewCopy(recommendation, learnerName);
  const presentation = useMemo(
    () => deriveCoachSchedulePresentation(daysPerWeek, schedule, review.allowance),
    [daysPerWeek, review.allowance, schedule],
  );
  const selectedDraft = useMemo(
    () => coachDraftFromScheduleDraft(schedule, review.allowance, {
      timeZone: review.schedule.timeZone,
      notificationsEnabled: review.schedule.notificationsEnabled,
      reminderOffsetMinutes: review.schedule.reminderOffsetMinutes,
    }),
    [review.allowance, review.schedule, schedule],
  );
  const stepMessage = step === "commitment"
    ? scheduleCommitmentCopy(recommendation, daysPerWeek)
    : scheduleCompletionCopy(
        recommendation,
        selectedDraft.weeklySlots,
        daysPerWeek,
        presentation.complete,
      );
  const {
    granted: autoOverlayGranted,
    consume: consumeAutoOverlay,
    complete: completeAutoOverlay,
  } = useAutoOverlay(
    `schedule-review:${learningProfileId}:${review.recommendation.key}`,
    autoEligible,
    "scheduleReview",
  );

  useEffect(() => {
    const dismissal = activeDismissal(
      learningProfileId,
      review.recommendation.key,
    );
    reviewEvent("dismissal_checked", review, learningProfileId)
      .set("coach_schedule_review.browser_dismissed", Boolean(dismissal))
      .set(
        "coach_schedule_review.dismissed_until",
        dismissal?.dismissedUntil ?? 0,
      )
      .success()
      .emit();
    setAutoEligible(review.autoOpen && !dismissal);
  }, [learningProfileId, review]);

  useEffect(() => {
    if (!autoOverlayGranted) return;
    autoPresentation.current = true;
    consumeAutoOverlay();
    setOpen(true);
  }, [autoOverlayGranted, consumeAutoOverlay]);

  useEffect(() => {
    if (!open || !review.autoOpen || trackedAutoOpen.current) return;
    trackedAutoOpen.current = true;
    reviewEvent("auto_open", review, learningProfileId).success().emit();
  }, [learningProfileId, open, review]);

  useEffect(() => {
    const stepKey = `${review.recommendation.key}:${step}`;
    if (trackedStep.current === stepKey) return;
    trackedStep.current = stepKey;
    reviewEvent("step_view", review, learningProfileId)
      .set("coach_schedule_review.step", step)
      .success()
      .emit();
  }, [learningProfileId, review, step]);

  const recordDecision = async (
    decision: "deferred" | "temporary" | "kept",
    action: string,
    dismissal: { ttlMs: number; dismissedUntil: number | null },
  ) => {
    try {
      await respond({
        learningProfileId,
        scheduleId: review.schedule.id,
        recommendationKey: review.recommendation.key,
        decision,
      });
      reviewEvent(action, review, learningProfileId)
        .set("coach_schedule_review.persistence", "persisted")
        .set("coach_schedule_review.dismissal_scope", "browser_and_server")
        .set("coach_schedule_review.dismissal_ttl_ms", dismissal.ttlMs)
        .set(
          "coach_schedule_review.dismissed_until",
          dismissal.dismissedUntil ?? 0,
        )
        .success()
        .emit();
    } catch (error) {
      reviewEvent(action, review, learningProfileId)
        .set("coach_schedule_review.persistence", "failed")
        .failure(
          error instanceof Error ? error : "Could not save Coach Schedule review decision",
          "coach-schedule-review-decision-failed",
        )
        .emit();
      throw error;
    }
  };

  const rememberDismissal = (
    ttlMs: number,
  ) => {
    const dismissedUntil = storeDismissal(
      learningProfileId,
      review.recommendation.key,
      ttlMs,
    );
    return { ttlMs, dismissedUntil };
  };

  const finishAutoPresentation = () => {
    if (!autoPresentation.current) return;
    autoPresentation.current = false;
    setAutoEligible(false);
    completeAutoOverlay();
  };

  const defer = () => {
    setOpen(false);
    finishAutoPresentation();
    const dismissal = rememberDismissal(DISMISSAL_TTL.close);
    void recordDecision("deferred", "defer", dismissal).catch((error) => {
      clearDismissal(learningProfileId);
      console.error("Could not defer Coach Schedule review", error);
    });
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && open) {
      defer();
      return;
    }
    setOpen(nextOpen);
    if (nextOpen) {
      reviewEvent("open", review, learningProfileId).success().emit();
    }
  };

  const chooseTemporary = async () => {
    if (pending) return;
    const dismissal = rememberDismissal(DISMISSAL_TTL.temporary);
    setPending(true);
    try {
      await recordDecision("temporary", "temporary", dismissal);
      setOpen(false);
      finishAutoPresentation();
      toast.success("I’ll leave this week as it is and check again next week.");
    } catch (error) {
      clearDismissal(learningProfileId);
      console.error("Could not defer Coach Schedule review for one week", error);
      toast.error("I couldn’t save that choice. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const keepPlan = async () => {
    if (pending) return;
    const dismissal = rememberDismissal(DISMISSAL_TTL.kept);
    setPending(true);
    try {
      await recordDecision("kept", "keep", dismissal);
      setOpen(false);
      finishAutoPresentation();
      toast.success("Your days with me stay the same.");
    } catch (error) {
      clearDismissal(learningProfileId);
      console.error("Could not keep Coach Schedule", error);
      toast.error("I couldn’t save that choice. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const beginResize = () => {
    reviewEvent("resize_start", review, learningProfileId).success().emit();
    setStep("commitment");
  };

  const changeSuggestedStart = (
    affectedSlot: ScheduleRecommendation["affectedSlots"][number],
    startMinute: number,
  ) => {
    playSound("interaction.toggle");
    const nextProposalStarts = {
      ...proposalStarts,
      [slotKey(affectedSlot)]: startMinute,
    };
    const nextRecommendation = recommendationWithProposal(
      detectedRecommendation,
      nextProposalStarts,
    );
    const nextDraft = {
      timeZone: review.schedule.timeZone,
      weeklySlots: nextRecommendation.proposedSlots,
      notificationsEnabled: review.schedule.notificationsEnabled,
      reminderOffsetMinutes: review.schedule.reminderOffsetMinutes,
    };
    const nextDays = Math.min(
      Math.max(daysInCoachDraft(nextDraft), review.allowance.minDays),
      review.allowance.maxDays,
    );
    setProposalStarts(nextProposalStarts);
    setDaysPerWeek(nextDays);
    setSchedule(scheduleDraftFromCoachDraft(nextDraft, review.allowance));
    reviewEvent("suggested_time_change", review, learningProfileId)
      .set("coach_schedule_review.weekday", affectedSlot.weekday)
      .set("coach_schedule_review.from_start_minute", affectedSlot.startMinute)
      .set("coach_schedule_review.to_start_minute", startMinute)
      .success()
      .emit();
  };

  const changeDays = (days: number) => {
    playSound("interaction.subtle");
    reviewEvent("day_count_change", review, learningProfileId)
      .set("coach_schedule_review.from_days", daysPerWeek)
      .set("coach_schedule_review.to_days", days)
      .success()
      .emit();
    setDaysPerWeek(days);
    setSchedule((current) => scheduleWithDayCount(current, days));
  };

  const togglePart = (weekday: number, partId: string) => {
    const result = toggleSchedulePart({
      schedule,
      weekday,
      partId,
      daysPerWeek,
      allowance: review.allowance,
    });
    reviewEvent("time_part_toggle", review, learningProfileId)
      .set("coach_schedule_review.weekday", weekday)
      .set("coach_schedule_review.time_part", partId)
      .set("coach_schedule_review.changed", result.changed)
      .success()
      .emit();
    if (result.changed) setSchedule(result.schedule);
    if (result.changed) playSound("interaction.toggle");
  };

  const toggleAllDay = (weekday: number) => {
    reviewEvent("all_day_toggle", review, learningProfileId)
      .set("coach_schedule_review.weekday", weekday)
      .success()
      .emit();
    setSchedule((current) => {
      const next = toggleScheduleAllDay({
        schedule: current,
        weekday,
        daysPerWeek,
      });
      if (next !== current) playSound("interaction.toggle");
      return next;
    });
  };

  const applySchedule = async () => {
    if (!presentation.complete || pending) return;
    setPending(true);
    try {
      const draft = coachDraftFromScheduleDraft(schedule, review.allowance, {
        timeZone: review.schedule.timeZone,
        notificationsEnabled: review.schedule.notificationsEnabled,
        reminderOffsetMinutes: review.schedule.reminderOffsetMinutes,
      });
      await saveSchedule({
        learningProfileId,
        expectedRevision: review.schedule.revision,
        reviewRecommendationKey: review.recommendation.key,
        draft,
      });
      reviewEvent("apply", review, learningProfileId)
        .set("coach_schedule_review.persistence", "persisted")
        .set("coach_schedule.days", daysInCoachDraft(draft))
        .set("coach_schedule.slots", draft.weeklySlots.length)
        .success()
        .emit();
      setOpen(false);
      finishAutoPresentation();
      toast.success("Your new days with me start tomorrow.");
      playSound("notification.success");
    } catch (error) {
      const failure = describeCoachScheduleSaveError(error);
      reviewEvent("apply", review, learningProfileId)
        .set("coach_schedule_review.persistence", "failed")
        .set("coach_schedule.error_code", failure.code)
        .set("coach_schedule.expected_rejection", failure.expected)
        .set("coach_schedule.available_at", failure.availableAt ?? 0)
        .failure(
          failure.message,
          failure.code.toLowerCase().replaceAll("_", "-"),
        )
        .emit();
      if (!failure.expected) console.error("Could not apply Coach Schedule recommendation", error);
      toast.error(failure.message);
      playSound("notification.error");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showCue && !open && (
        <ScheduleReviewCue container={cueContainer}>
          <section className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary-surface px-4 py-3.5">
            <L2Face expression="thinking" size="card" className="!size-14 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                I think the days we planned together may need an adjustment.
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                My suggestion is ready whenever you want to review it.
              </p>
            </div>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 bg-background"
              >
                Review
              </Button>
            </DialogTrigger>
          </section>
        </ScheduleReviewCue>
      )}

      <DialogContent
          className="top-auto bottom-0 left-0 max-h-[94dvh] w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-b-none rounded-t-3xl p-0 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-4xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
          aria-describedby="coach-schedule-review-description"
        >
          {step === "review" ? (
            <div className="min-h-0 overflow-y-auto">
              <div className="relative overflow-hidden bg-primary-surface px-5 py-6 pr-14 sm:px-8 sm:py-8 sm:pr-16">
                <div
                  className="absolute -left-16 -top-20 size-48 rounded-full border border-primary/15"
                  aria-hidden="true"
                />
                <div
                  className="absolute -left-7 -top-11 size-32 rounded-full border border-primary/20"
                  aria-hidden="true"
                />
                <div className="mx-auto max-w-3xl">
                  <L2SpeechBubble
                    expression="thinking"
                    eyebrow="I have an idea"
                    title={copy.title}
                    body={copy.body}
                    large
                  />
                </div>
              </div>

              <div className="mx-auto max-w-3xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:pb-8 sm:pt-6">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  What I’d change
                </p>
                <div className="overflow-hidden rounded-2xl border border-border/80 bg-muted/20">
                  {recommendation.kind === "appointment_load_mismatch" ? (
                    <div className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] sm:items-center sm:gap-4 sm:px-5">
                      <div className="rounded-xl border border-border/70 bg-background px-4 py-3">
                        <p className="text-xs font-medium text-muted-foreground">
                          Right now
                        </p>
                        <p className="mt-1 text-lg font-semibold">
                          {new Set(
                            recommendation.currentSlots.map((slot) => slot.weekday),
                          ).size} days a week
                        </p>
                      </div>
                      <span className="mx-auto hidden size-8 items-center justify-center rounded-full border bg-background text-muted-foreground sm:flex">
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </span>
                      <div className="rounded-xl border border-primary/25 bg-primary-surface px-4 py-3">
                        <p className="text-xs font-medium text-primary">
                          Let’s try
                        </p>
                        <p className="mt-1 text-lg font-semibold text-primary">
                          {new Set(
                            recommendation.proposedSlots.map((slot) => slot.weekday),
                          ).size} days a week
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground sm:col-span-3">
                        <Check className="mr-1.5 inline size-4 text-primary" aria-hidden="true" />
                        Keep the times that work for you.
                      </p>
                    </div>
                  ) : recommendation.affectedSlots.map((currentSlot, index) => {
                    const suggestedSlot = recommendation.suggestedSlots[index];
                    if (
                      !suggestedSlot
                      && recommendation.affectedSlots
                        .slice(0, index)
                        .some((slot) => slot.weekday === currentSlot.weekday)
                    ) {
                      return null;
                    }
                    const sameDay = suggestedSlot?.weekday === currentSlot.weekday;
                    if (!suggestedSlot) {
                      const removesWholeDay = !recommendation.proposedSlots.some(
                        (slot) => slot.weekday === currentSlot.weekday,
                      );
                      const removedBands = [
                        ...new Set(
                          recommendation.affectedSlots
                            .filter((slot) => slot.weekday === currentSlot.weekday)
                            .map((slot) => capitalize(timeBand(slot.startMinute))),
                        ),
                      ];
                      return (
                        <div
                          key={slotKey(currentSlot)}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border/70 px-4 py-3.5 last:border-b-0"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-muted-foreground">
                              {WEEKDAYS[currentSlot.weekday]}
                            </p>
                            <p className="mt-0.5 font-semibold">
                              {removesWholeDay
                                ? `${removedBands.join(" + ")} ${removedBands.length === 1 ? "appointment" : "appointments"}`
                                : capitalize(timeBand(currentSlot.startMinute))}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 rounded-xl border border-notification/35 bg-background px-3 py-2 text-sm font-semibold text-foreground">
                            <CalendarMinus2
                              className="size-4 text-notification"
                              aria-hidden="true"
                            />
                            {removesWholeDay
                              ? `Leave ${WEEKDAYS[currentSlot.weekday]} out`
                              : "Remove this time"}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={slotKey(currentSlot)}
                        className="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] items-center gap-2 border-b border-border/70 px-4 py-3.5 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground">
                            {WEEKDAYS[currentSlot.weekday]}
                          </p>
                          <p className="mt-0.5 font-semibold">
                            {capitalize(timeBand(currentSlot.startMinute))}
                          </p>
                        </div>
                        <span className="flex size-8 items-center justify-center rounded-full border bg-background text-muted-foreground">
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-primary">
                            {sameDay ? "Move to" : WEEKDAYS[suggestedSlot.weekday]}
                          </p>
                          <Select
                            value={String(suggestedSlot.startMinute)}
                            onValueChange={(value) =>
                              changeSuggestedStart(currentSlot, Number(value))}
                          >
                            <SelectTrigger
                              size="sm"
                              className="mt-1 min-w-28 border-primary/25 bg-background px-2.5 font-semibold text-primary shadow-none hover:border-primary/45"
                              aria-label={`Change my suggested time for ${formatScheduleSlot(currentSlot)}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent position="popper" className="z-[120]">
                              {review.allowance.offeredStartMinutes.map((startMinute) => {
                                const blockedByEvidence = recommendation.affectedSlots.some(
                                  (affectedSlot) =>
                                    affectedSlot.weekday === suggestedSlot.weekday
                                    && timeBand(affectedSlot.startMinute)
                                      === timeBand(startMinute),
                                );
                                const usedByAnotherSuggestion =
                                  recommendation.suggestedSlots.some(
                                    (otherSlot, otherIndex) =>
                                      otherIndex !== index
                                      && otherSlot.weekday === suggestedSlot.weekday
                                      && otherSlot.startMinute === startMinute,
                                  );
                                return (
                                  <SelectItem
                                    key={startMinute}
                                    value={String(startMinute)}
                                    disabled={blockedByEvidence || usedByAnotherSuggestion}
                                  >
                                    {capitalize(timeBand(startMinute))}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {recommendation.kind !== "appointment_load_mismatch"
                  && unchangedScheduleNote(recommendation) && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    <Check className="mr-1.5 inline size-4 text-primary" aria-hidden="true" />
                    {unchangedScheduleNote(recommendation)}
                  </p>
                )}

                <div className="mt-6 grid gap-2.5">
                  <Button
                    type="button"
                    size="lg"
                    className="h-12 w-full justify-between rounded-xl px-4"
                    disabled={pending}
                    sound="navigation.forward"
                    onClick={beginResize}
                  >
                    <span className="flex items-center gap-2">
                      <CalendarRange className="size-4" aria-hidden="true" />
                      Resize my plan
                    </span>
                    <ArrowRight className="size-4" />
                  </Button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 rounded-xl"
                      disabled={pending}
                      sound="interaction.confirm"
                      onClick={() => void chooseTemporary()}
                    >
                      <CalendarClock className="size-4" aria-hidden="true" />
                      Just this week
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 rounded-xl bg-background text-muted-foreground"
                      disabled={pending}
                      sound="interaction.confirm"
                      onClick={() => void keepPlan()}
                    >
                      <ShieldCheck className="size-4" aria-hidden="true" />
                      Keep my plan
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-[94dvh] min-h-0 flex-col sm:h-[min(42rem,94dvh)]">
              <div className="relative overflow-hidden border-b border-border/70 bg-primary-surface px-4 py-4 pr-14 sm:px-6 sm:py-5 sm:pr-16">
                <div
                  className="absolute -left-12 -top-16 size-36 rounded-full border border-primary/15"
                  aria-hidden="true"
                />
                <L2SpeechBubble
                  expression={stepMessage.expression}
                  eyebrow={step === "commitment" ? "1 of 2" : "2 of 2"}
                  title={stepMessage.title}
                  body={stepMessage.body}
                />
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-7">
                {step === "commitment" ? (
                  <CommitmentStep
                    daysPerWeek={daysPerWeek}
                    allowance={review.allowance}
                    onChange={changeDays}
                  />
                ) : (
                  <TimeMatrixStep
                    daysPerWeek={daysPerWeek}
                    schedule={schedule}
                    presentation={presentation}
                    allowance={review.allowance}
                    suggestedSlots={recommendation.suggestedSlots}
                    excludedDays={[]}
                    onTogglePart={togglePart}
                    onAllDay={toggleAllDay}
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
                <Button
                  type="button"
                  variant="ghost"
                  sound="navigation.backward"
                  onClick={() => setStep(step === "commitment" ? "review" : "commitment")}
                  disabled={pending}
                >
                  <ArrowLeft className="size-4" />
                  Back
                </Button>
                {step === "commitment" ? (
                  <Button
                    type="button"
                    sound="navigation.forward"
                    onClick={() => setStep("times")}
                  >
                    Choose times
                    <ArrowRight className="size-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    sound="interaction.confirm"
                    onClick={() => void applySchedule()}
                    disabled={!presentation.complete || pending}
                  >
                    {pending
                      ? <Loader2 className="size-4 animate-spin" />
                      : <Check className="size-4" />}
                    {pending
                      ? "Updating…"
                      : "Use these times"}
                  </Button>
                )}
              </div>
            </div>
          )}
      </DialogContent>
    </Dialog>
  );
}
