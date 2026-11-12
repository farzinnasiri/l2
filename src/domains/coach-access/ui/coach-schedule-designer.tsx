"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { createWideEvent } from "@/platform/observability/wide-events";
import type { CoachScheduleDraft } from "@/domains/coach-access/model";
import { CoachScheduleShell } from "./coach-schedule-shell";
import { CommitmentStep, ReviewStep, TimeMatrixStep } from "./coach-schedule-steps";
import {
  createDefaultSchedule,
  coachDraftFromScheduleDraft,
  daysInCoachDraft,
  deriveCoachSchedulePresentation,
  scheduleDraftFromCoachDraft,
  scheduleWithDayCount,
  toggleScheduleAllDay,
  toggleSchedulePart,
  type ScheduleDesignerAllowance,
  type DaySchedule,
  type ScheduleDraft,
} from "../schedule-draft";
import { useL2ScheduleReaction } from "./use-l2-schedule-reaction";
import { describeCoachScheduleSaveError } from "../schedule-errors";

export { FRONTEND_PREVIEW_ALLOWANCE } from "../schedule-draft";
export type { ScheduleDesignerAllowance } from "../schedule-draft";

type CoachScheduleStep = 0 | 1 | 2;

export function CoachScheduleDesigner({
  name,
  onExit,
  allowance,
  initialValue,
  onSave,
  exitLabel,
  saveLabel = "Save these times",
  setupProgress,
}: {
  name: string;
  onExit: () => void;
  exitLabel?: string;
  /** Final action label; onboarding uses "Continue" because it only drafts. */
  saveLabel?: string;
  setupProgress?: { value: number; label: string };
  allowance: ScheduleDesignerAllowance;
  initialValue: CoachScheduleDraft;
  onSave: (draft: CoachScheduleDraft) => Promise<void> | void;
}) {
  const savedDays = daysInCoachDraft(initialValue);
  const initialDays = Math.min(Math.max(savedDays || 3, allowance.minDays), allowance.maxDays);
  const [step, setStep] = useState<CoachScheduleStep>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [daysPerWeek, setDaysPerWeek] = useState(initialDays);
  const [schedule, setSchedule] = useState<ScheduleDraft>(() => (
    initialValue.weeklySlots.length > 0
      ? scheduleDraftFromCoachDraft(initialValue, allowance)
      : createDefaultSchedule(initialDays)
  ));
  const [reminders, setReminders] = useState(initialValue.notificationsEnabled);
  const [reminderMinutes, setReminderMinutes] = useState(initialValue.reminderOffsetMinutes);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { playSound } = useSoundEffects();

  const presentation = useMemo(
    () => deriveCoachSchedulePresentation(daysPerWeek, schedule, allowance),
    [allowance, daysPerWeek, schedule],
  );
  const reactions = useL2ScheduleReaction(presentation.complete);
  const firstName = name.trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    createWideEvent("coach_schedule_flow_view")
      .set("coach_schedule.days", initialDays)
      .success()
      .emit();
  }, [initialDays]);

  const moveToStep = (nextStep: CoachScheduleStep) => {
    if (nextStep === 2 && !presentation.complete) return;
    if (nextStep !== step) {
      createWideEvent("coach_schedule_step_view")
        .set("coach_schedule.step", nextStep + 1)
        .set("coach_schedule.days", daysPerWeek)
        .set("coach_schedule.selected_days", presentation.selectedDayCount)
        .success()
        .emit();
    }
    setDirection(nextStep >= step ? 1 : -1);
    setStep(nextStep);
  };

  const changeDaysPerWeek = (days: number) => {
    playSound("interaction.subtle");
    setSaved(false);
    setDaysPerWeek(days);
    setSchedule((current) => scheduleWithDayCount(current, days));
    reactions.reactToCommitment(days);
  };

  const toggleDayPart = (weekday: number, partId: string) => {
    const result = toggleSchedulePart({
      schedule,
      weekday,
      partId,
      daysPerWeek,
      allowance,
    });
    if (!result.changed) return;

    playSound("interaction.toggle");
    setSaved(false);
    setSchedule(result.schedule);
    if (result.removedDay) reactions.reactToRemoval();
    else reactions.reactToSelection(Object.keys(result.schedule).length === daysPerWeek);
  };

  const toggleAllDay = (weekday: number) => {
    const nextSchedule = toggleScheduleAllDay({ schedule, weekday, daysPerWeek });
    if (nextSchedule === schedule) return;

    playSound("interaction.toggle");
    setSaved(false);
    setSchedule(nextSchedule);
    reactions.reactToSelection(Object.keys(nextSchedule).length === daysPerWeek);
  };

  const updateDaySchedule = (weekday: number, nextSchedule: DaySchedule) => {
    setSaved(false);
    setSchedule((current) => ({ ...current, [weekday]: nextSchedule }));
    reactions.reactToSelection(true);
  };

  const changeReminders = (enabled: boolean) => {
    setSaved(false);
    setReminders(enabled);
    reactions.reactToReminder(enabled);
  };

  const handleNext = async () => {
    if (step < 2) {
      moveToStep((step + 1) as CoachScheduleStep);
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onSave(coachDraftFromScheduleDraft(schedule, allowance, {
        timeZone: initialValue.timeZone,
        notificationsEnabled: reminders,
        reminderOffsetMinutes: reminderMinutes,
      }));
      setSaved(true);
      reactions.reactToSave();
    } catch (error) {
      const failure = describeCoachScheduleSaveError(error);
      createWideEvent("coach_schedule_update")
        .set("coach_schedule.error_code", failure.code)
        .set("coach_schedule.expected_rejection", failure.expected)
        .set("coach_schedule.available_at", failure.availableAt ?? 0)
        .failure(failure.message, failure.code.toLowerCase().replaceAll("_", "-"))
        .emit();
      if (!failure.expected) console.error("Could not save coach schedule", error);
      toast.error(failure.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <CoachScheduleShell
      firstName={firstName}
      presentation={presentation}
      expression={reactions.expression}
      step={step}
      direction={direction}
      nextLabel={step === 0 ? "Choose times" : step === 1 ? "Review" : isSaving ? "Saving…" : saved ? "Saved" : saveLabel}
      nextDisabled={(step === 1 && !presentation.complete) || saved || isSaving}
      onExit={onExit}
      exitLabel={exitLabel}
      setupProgress={setupProgress}
      onBack={() => moveToStep(Math.max(0, step - 1) as CoachScheduleStep)}
      onNext={() => void handleNext()}
    >
      {step === 0 && (
        <CommitmentStep daysPerWeek={daysPerWeek} allowance={allowance} onChange={changeDaysPerWeek} />
      )}
      {step === 1 && (
        <TimeMatrixStep
          daysPerWeek={daysPerWeek}
          schedule={schedule}
          presentation={presentation}
          allowance={allowance}
          onTogglePart={toggleDayPart}
          onAllDay={toggleAllDay}
        />
      )}
      {step === 2 && (
        <ReviewStep
          schedule={schedule}
          allowance={allowance}
          reminders={reminders}
          reminderMinutes={reminderMinutes}
          onRemindersChange={changeReminders}
          onReminderMinutesChange={(minutes) => {
            setSaved(false);
            setReminderMinutes(minutes);
          }}
          onScheduleChange={updateDaySchedule}
        />
      )}
    </CoachScheduleShell>
  );
}
