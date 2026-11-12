"use client";

import { type CSSProperties, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Bell, BellOff, Check, Clock3, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  COMMITMENT_LEVELS,
  DAYS,
  type ScheduleDesignerAllowance,
  type CoachSchedulePresentation,
  type DaySchedule,
  compactRange,
  dayPartsForAllowance,
  formatRange,
  readableTime,
  scheduleFromSlots,
  scheduleSummary,
  selectedSlotIds,
  type ScheduleDraft,
} from "../schedule-draft";
import styles from "./coach-schedule-designer.module.css";
import { ReminderEnrollment } from "./reminder-enrollment";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function CommitmentStep({
  daysPerWeek,
  allowance,
  onChange,
}: {
  daysPerWeek: number;
  allowance: ScheduleDesignerAllowance;
  onChange: (days: number) => void;
}) {
  const reduceMotion = useReducedMotion();
  const commitment = COMMITMENT_LEVELS[daysPerWeek as keyof typeof COMMITMENT_LEVELS];
  const options = Array.from(
    { length: allowance.maxDays - allowance.minDays + 1 },
    (_, index) => allowance.minDays + index,
  );
  const fill = allowance.maxDays === allowance.minDays
    ? 100
    : ((daysPerWeek - allowance.minDays) / (allowance.maxDays - allowance.minDays)) * 100;
  const style = {
    "--commit-color": commitment.color,
    "--range-fill": `${fill}%`,
  } as CSSProperties;

  return (
    <div className={styles.commitmentStep} style={style}>
      <h2>How many days each week?</h2>
      <p className="mx-auto mt-1 max-w-md text-center text-sm leading-6 text-muted-foreground">
        During these times every activity with L2 is open. Outside them you can still have one ordinary chat,
        and your Readings and Library stay open.
      </p>

      <motion.div
        key={daysPerWeek}
        className={styles.commitmentReadout}
        initial={{ y: reduceMotion ? 0 : 4, opacity: 0.65 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: MOTION_EASE_OUT }}
      >
        <span className={styles.commitmentEmoji} aria-hidden>{commitment.emoji}</span>
        <p className={styles.commitmentValue}>{daysPerWeek === 7 ? "Every day" : `${daysPerWeek} days`}</p>
      </motion.div>

      <div className={styles.rangeGroup}>
        <input
          type="range"
          min={allowance.minDays}
          max={allowance.maxDays}
          value={daysPerWeek}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label="Days with L2 each week"
          aria-valuetext={daysPerWeek === 7 ? "Every day" : `${daysPerWeek} days each week`}
          className={styles.range}
        />
        <div className={styles.rangeLabels} aria-hidden>
          {options.map((count, index) => (
            <span
              key={count}
              style={{ left: `${options.length === 1 ? 0 : (index / (options.length - 1)) * 100}%` }}
            >
              {count === 7 ? (
                <>
                  <span className={styles.rangeLabelWide}>Every day</span>
                  <span className={styles.rangeLabelNarrow}>7</span>
                </>
              ) : count}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TimeMatrixStep({
  daysPerWeek,
  schedule,
  presentation,
  allowance,
  suggestedSlots = [],
  excludedDays = [],
  onTogglePart,
  onAllDay,
}: {
  daysPerWeek: number;
  schedule: ScheduleDraft;
  presentation: CoachSchedulePresentation;
  allowance: ScheduleDesignerAllowance;
  suggestedSlots?: Array<{ weekday: number; startMinute: number }>;
  excludedDays?: number[];
  onTogglePart: (weekday: number, partId: string) => void;
  onAllDay: (weekday: number) => void;
}) {
  const dayParts = dayPartsForAllowance(allowance);
  const suggestedSlotKeys = new Set(
    suggestedSlots.map((slot) => `${slot.weekday}:${slot.startMinute}`),
  );
  const excludedDaySet = new Set(excludedDays);
  return (
    <div className={styles.matrixStep}>
      <div className={styles.stepHeading}>
        <div>
          <h2>Which times work for you?</h2>
          <p>
            {presentation.complete
              ? "Your days are set."
              : `Choose ${daysPerWeek - presentation.selectedDayCount} more ${daysPerWeek - presentation.selectedDayCount === 1 ? "day" : "days"}.`}
          </p>
        </div>
        <span>{presentation.selectedDayCount}/{daysPerWeek} days</span>
      </div>

      <div className={styles.matrixNote}>
        <p>Choose up to {allowance.maxSlotsPerDay} times per day.</p>
        <p>Clear the final time on a day to choose another day.</p>
      </div>

      <TooltipProvider delayDuration={250}>
        <div className={styles.matrix} style={{ "--day-part-count": dayParts.length } as CSSProperties} role="group" aria-label="Weekly coach availability">
          <div className={styles.matrixHeader}>
            <span className={styles.dayHeading}>Day</span>
            {dayParts.map((part) => {
              const Icon = part.icon;
              const range = formatRange(part.startMinute, allowance.slotDurationMinutes);
              return (
                <Tooltip key={part.id}>
                  <TooltipTrigger asChild>
                    <span
                      className={styles.partHeading}
                      tabIndex={0}
                      aria-label={`${part.label}, ${range}`}
                    >
                      <span className={styles.partHeadingLabel}>
                        <Icon aria-hidden="true" />
                        <span>{part.shortLabel}</span>
                      </span>
                      <span className={styles.partTimeMobile} aria-hidden="true">
                        {compactRange(part.startMinute, allowance.slotDurationMinutes)}
                      </span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <strong>{part.label}</strong>
                    <span className={styles.tooltipRange}>{range}</span>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          {DAYS.map((day) => {
            const daySchedule = schedule[day.value];
            const ids = selectedSlotIds(daySchedule);
            const allDay = Boolean(daySchedule?.allDay);
            const excluded = excludedDaySet.has(day.value);
            const dayLocked = !daySchedule && presentation.selectedDayCount >= daysPerWeek;
            const atLimit = daySchedule
              && !daySchedule.allDay
              && daySchedule.slotIds.length >= allowance.maxSlotsPerDay;

            return (
              <div key={day.value} className={styles.matrixRow}>
                <span className={styles.dayName}>
                  <span className={styles.dayLabels}>
                    <span className={styles.dayFull}>{day.label}</span>
                    <span className={styles.dayShort}>{day.short}</span>
                    <span className={styles.dayNarrow}>{day.narrow}</span>
                    {excluded && (
                      <span className={styles.daySuggestionBadge}>L2: leave out</span>
                    )}
                  </span>
                  {allowance.allowAllDay && (
                    <button
                      type="button"
                      aria-label={`Use all offered times on ${day.label}`}
                      aria-pressed={allDay}
                      disabled={dayLocked}
                      onClick={() => onAllDay(day.value)}
                      className={cn(styles.allTimesButton, allDay && styles.allTimesButtonSelected)}
                    >
                      All
                    </button>
                  )}
                </span>
                {dayParts.map((part) => {
                  const selected = allDay || ids.includes(part.id);
                  const suggested = suggestedSlotKeys.has(
                    `${day.value}:${part.startMinute}`,
                  );
                  return (
                    <span key={part.id} className={styles.slotCell}>
                      <button
                        type="button"
                        aria-label={`${day.label}, ${part.label}, ${formatRange(daySchedule?.customStarts?.[part.id] ?? part.startMinute, allowance.slotDurationMinutes)}${suggested ? ", L2’s suggestion" : ""}`}
                        aria-pressed={selected}
                        disabled={dayLocked || (!selected && Boolean(atLimit) && allowance.maxSlotsPerDay > 1)}
                        onClick={() => onTogglePart(day.value, part.id)}
                        className={cn(
                          styles.slotButton,
                          selected && styles.slotButtonSelected,
                          suggested && styles.slotButtonSuggested,
                        )}
                      >
                        {selected && <Check />}
                      </button>
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      </TooltipProvider>
    </div>
  );
}

function DayTimeEditor({
  weekday,
  schedule,
  allowance,
  onClose,
  onSave,
}: {
  weekday: number | null;
  schedule: DaySchedule | null;
  allowance: ScheduleDesignerAllowance;
  onClose: () => void;
  onSave: (schedule: DaySchedule) => void;
}) {
  const reduceMotion = useReducedMotion();
  const day = DAYS.find((item) => item.value === weekday);
  const initialSchedule = schedule ?? scheduleFromSlots(["eve"]);
  const [draft, setDraft] = useState<DaySchedule>(initialSchedule);
  const dayParts = dayPartsForAllowance(allowance);
  const selectedParts = dayParts.filter((part) => draft.slotIds.includes(part.id));
  const timeOptions = useMemo(() => {
    const options: number[] = [];
    for (
      let minute = 6 * 60;
      minute < 24 * 60;
      minute += allowance.customTimeIncrementMinutes
    ) {
      options.push(minute);
    }
    return options;
  }, [allowance.customTimeIncrementMinutes]);

  const overlapsAnotherPart = (partId: string, startMinute: number) => selectedParts.some((part) => {
    if (part.id === partId) return false;
    const otherStart = draft.customStarts?.[part.id] ?? part.startMinute;
    return startMinute < otherStart + allowance.slotDurationMinutes
      && otherStart < startMinute + allowance.slotDurationMinutes;
  });

  const updateStart = (partId: string, startMinute: number) => {
    setDraft((current) => ({
      ...current,
      allDay: false,
      customStarts: { ...current.customStarts, [partId]: startMinute },
    }));
  };

  return (
    <Dialog open={weekday !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={styles.dayDialog}>
        <DialogHeader className={styles.dayDialogHeader}>
          <span className={styles.dayDialogIcon} aria-hidden="true"><Clock3 /></span>
          <DialogTitle>Change {day?.label ?? "this day"}’s time</DialogTitle>
          <DialogDescription>
            Pick a start time. The session stays {allowance.slotDurationMinutes / 60} hours, and the end time updates automatically.
          </DialogDescription>
        </DialogHeader>

        <div className={styles.timeEditorBody}>
          {draft.allDay ? (
            <div className={styles.allDayEditorState}>
              <p>All offered times are selected for this day.</p>
              <span>Change the selected times in the previous step.</span>
            </div>
          ) : (
            selectedParts.map((part) => {
              const start = draft.customStarts?.[part.id] ?? part.startMinute;
              return (
                <div key={part.id} className={styles.timeEditorRow}>
                  <div className={styles.timeEditorLabel}>
                    <strong>{part.label}</strong>
                    <span>{compactRange(part.startMinute, allowance.slotDurationMinutes)} suggested</span>
                  </div>
                  <div className={styles.timeEditorControls}>
                    <div className={styles.timeSelectField}>
                      <Label htmlFor={`coach-start-${part.id}`}>Starts</Label>
                      <Select
                        value={String(start)}
                        onValueChange={(value) => updateStart(part.id, Number(value))}
                      >
                        <SelectTrigger id={`coach-start-${part.id}`} className={styles.timeSelectTrigger}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper" className={styles.timeSelectContent}>
                          {timeOptions.map((minute) => (
                            <SelectItem
                              key={minute}
                              value={String(minute)}
                              disabled={overlapsAnotherPart(part.id, minute)}
                            >
                              {readableTime(minute)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <ArrowRight className={styles.timeArrow} aria-hidden="true" />
                    <div className={styles.timeEndField}>
                      <span>Ends</span>
                      <motion.strong
                        key={start}
                        initial={{ y: reduceMotion ? 0 : 2, opacity: 0.45 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: MOTION_EASE_OUT }}
                      >
                        {readableTime(start + allowance.slotDurationMinutes)}
                        {start + allowance.slotDurationMinutes > 24 * 60 && " next day"}
                      </motion.strong>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className={styles.dayDialogFooter}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(draft)} disabled={draft.allDay}>Save time</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReviewStep({
  schedule,
  allowance,
  reminders,
  reminderMinutes,
  onRemindersChange,
  onReminderMinutesChange,
  onScheduleChange,
}: {
  schedule: ScheduleDraft;
  allowance: ScheduleDesignerAllowance;
  reminders: boolean;
  reminderMinutes: number;
  onRemindersChange: (enabled: boolean) => void;
  onReminderMinutesChange: (minutes: number) => void;
  onScheduleChange: (weekday: number, schedule: DaySchedule) => void;
}) {
  const selectedDays = useMemo(() => DAYS.filter((day) => schedule[day.value]), [schedule]);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const editingSchedule = editingDay === null ? null : schedule[editingDay];

  return (
    <div className={styles.reviewStep}>
      <div className={styles.stepHeading}>
        <div>
          <h2>Here’s when I’ll be available.</h2>
          <p>Adjust one day without changing the rest.</p>
        </div>
      </div>

      <div className={styles.reviewList}>
        {selectedDays.map((day) => (
          <div key={day.value} className={styles.reviewRow}>
            <p className={styles.reviewDay}>{day.label}</p>
            <div className={styles.reviewTimes}>
              {scheduleSummary(schedule[day.value], allowance).map((summary) => <p key={summary}>{summary}</p>)}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setEditingDay(day.value)} className={styles.editButton}>
              <Pencil className="size-4" /> Edit
            </Button>
          </div>
        ))}
      </div>

      <div className={styles.reminderSection}>
        <div className={styles.reminderRow}>
          <span className={styles.reminderCopy}>
            {reminders ? <Bell /> : <BellOff />}
            <span>
              <strong>Appointment reminders</strong>
              <small>{reminders ? "I’ll email you before our time. You can also enable this browser below." : "Email and browser reminders are off."}</small>
            </span>
          </span>
          <div className={styles.reminderControls}>
            <Select
              disabled={!reminders}
              value={String(reminderMinutes)}
              onValueChange={(value) => onReminderMinutesChange(Number(value))}
            >
              <SelectTrigger className={styles.reminderSelect} aria-label="Reminder time">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {allowance.reminderOffsetsMinutes.map((minutes) => (
                  <SelectItem key={minutes} value={String(minutes)}>
                    {minutes === 60 ? "1 hour before" : `${minutes} minutes before`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Switch
              id="coach-schedule-reminders"
              checked={reminders}
              onCheckedChange={onRemindersChange}
              aria-label="Appointment reminders"
            />
          </div>
        </div>
        {reminders && (
          <div className={styles.pushEnrollment}>
            <ReminderEnrollment />
          </div>
        )}
      </div>

      <DayTimeEditor
        key={`${editingDay ?? "closed"}-${editingSchedule?.slotIds.join("-") ?? "none"}`}
        weekday={editingDay}
        schedule={editingSchedule}
        allowance={allowance}
        onClose={() => setEditingDay(null)}
        onSave={(nextSchedule) => {
          if (editingDay !== null) onScheduleChange(editingDay, nextSchedule);
          setEditingDay(null);
        }}
      />
    </div>
  );
}
