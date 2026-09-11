"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CalendarClock, Clock3, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DAYS, formatRange } from "@/domains/coach-access/schedule-draft";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import { createWideEvent } from "@/platform/observability/wide-events";
import { cn } from "@/lib/utils";
import { TriggerMorphDialog } from "@/components/ui/trigger-morph-dialog";
import { DialogTitle } from "@/components/ui/dialog";

function timeZoneLabel(timeZone: string) {
  return timeZone.split("/").at(-1)?.replaceAll("_", " ") ?? timeZone;
}

export function AvailabilityShortcut({ onNavigate, triggerClassName, morphFromTrigger, menuLabel }: { onNavigate?: () => void; triggerClassName?: string; morphFromTrigger?: boolean; menuLabel?: string }) {
  const { availability, loading } = useCoachAccess();
  const [open, setOpen] = useState(false);
  const morphTrigger = useRef<HTMLButtonElement>(null);
  const schedule = availability?.schedule ?? null;
  const slots = schedule?.weeklySlots ?? [];
  const selectedDays = new Set(slots.map((slot) => slot.weekday));
  const slotDuration = availability?.policy.slotMinutes ?? 0;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      createWideEvent("coach_schedule_preview")
        .set("coach_schedule_preview.action", "open")
        .success()
        .emit();
    }
  };

  const trigger = (
    <Button
      ref={morphFromTrigger ? morphTrigger : undefined}
      type="button"
      variant="ghost"
      size={menuLabel ? "default" : "icon"}
      className={cn("size-10 rounded-full sm:size-12", triggerClassName)}
      disabled={loading}
      aria-label={loading ? "Loading practice times" : "View practice times"}
    >
      <CalendarClock className="size-5" />
      {menuLabel && <span>{menuLabel}</span>}
    </Button>
  );

  if (morphFromTrigger) {
    return (
      <TriggerMorphDialog
        open={open}
        onOpenChange={handleOpenChange}
        anchor={morphTrigger}
        trigger={trigger}
        align="start"
        className="p-2 sm:w-[min(24rem,calc(100vw-2rem))]"
      >
        <div className="flex items-start justify-between gap-3 px-2 pb-2 pt-1.5">
          <div>
            <DialogTitle className="text-sm font-semibold">Our practice week</DialogTitle>
            <p className="mt-0.5 text-xs leading-4 text-muted-foreground">I&apos;ll be fully available at these times.</p>
          </div>
          <Button type="button" variant="ghost" size="icon" className="size-8 rounded-full" onClick={() => handleOpenChange(false)}>
            <X className="size-4" />
            <span className="sr-only">Close practice times</span>
          </Button>
        </div>
        <div className="flex justify-between gap-1.5 px-2 py-2" aria-label="Practice days">
          {DAYS.map((day) => {
            const selected = selectedDays.has(day.value);
            return <span key={day.value} className={selected ? "grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-sm" : "grid size-8 place-items-center rounded-full bg-muted/70 text-xs font-semibold text-muted-foreground"} aria-label={`${day.label}${selected ? ", selected" : ""}`}>{day.narrow}</span>;
          })}
        </div>
        {schedule && slots.length > 0 ? (
          <div className="mt-1 divide-y divide-border/60 border-y border-border/60 px-2">
            {DAYS.filter((day) => selectedDays.has(day.value)).map((day) => {
              const daySlots = slots.filter((slot) => slot.weekday === day.value).sort((left, right) => left.startMinute - right.startMinute);
              return <div key={day.value} className="flex min-h-12 items-center gap-3 py-2"><span className="w-20 shrink-0 text-sm font-semibold">{day.label}</span><span className="flex min-w-0 flex-1 flex-wrap justify-end gap-1.5">{daySlots.map((slot) => <span key={slot.startMinute} className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2 py-1 text-xs font-medium text-primary"><Clock3 className="size-3" />{formatRange(slot.startMinute, slotDuration)}</span>)}</span></div>;
            })}
          </div>
        ) : <div className="mx-2 my-2 rounded-md bg-muted/60 px-3 py-4 text-center text-sm text-muted-foreground">You haven&apos;t picked regular practice times yet.</div>}
        {schedule && <p className="px-2 pt-2 text-[11px] text-muted-foreground">Times shown in {timeZoneLabel(schedule.timeZone)}</p>}
        <div className="mt-2 border-t border-border/60 pt-2">
          <Link href="/onboarding?edit=coachSchedule" onClick={() => {
            createWideEvent("coach_schedule_preview").set("coach_schedule_preview.action", "edit").success().emit();
            setOpen(false);
            onNavigate?.();
          }} className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-sm font-medium hover:bg-accent">
            {schedule ? "Change these times" : "Choose practice times"}<Pencil className="size-4" />
          </Link>
        </div>
      </TriggerMorphDialog>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent morphFromTrigger={morphFromTrigger}
        align="end"
        sideOffset={8}
        className={cn("w-[min(23rem,calc(100vw-2rem))] p-2")}
      >
        <div className="px-2 pb-2 pt-1.5">
          <p className="text-sm font-semibold">Our practice week</p>
          <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
            I&apos;ll be fully available at these times.
          </p>
        </div>

        <div className="flex justify-between gap-1.5 px-2 py-2" aria-label="Practice days">
          {DAYS.map((day) => {
            const selected = selectedDays.has(day.value);
            return (
              <span
                key={day.value}
                className={
                  selected
                    ? "grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-sm"
                    : "grid size-8 place-items-center rounded-full bg-muted/70 text-xs font-semibold text-muted-foreground"
                }
                aria-label={`${day.label}${selected ? ", selected" : ""}`}
              >
                {day.narrow}
              </span>
            );
          })}
        </div>

        {schedule && slots.length > 0 ? (
          <div className="mt-1 divide-y divide-border/60 border-y border-border/60 px-2">
            {DAYS.filter((day) => selectedDays.has(day.value)).map((day) => {
              const daySlots = slots
                .filter((slot) => slot.weekday === day.value)
                .sort((left, right) => left.startMinute - right.startMinute);
              return (
                <div key={day.value} className="flex min-h-12 items-center gap-3 py-2">
                  <span className="w-20 shrink-0 text-sm font-semibold">{day.label}</span>
                  <span className="flex min-w-0 flex-1 flex-wrap justify-end gap-1.5">
                    {daySlots.map((slot) => (
                      <span
                        key={slot.startMinute}
                        className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2 py-1 text-xs font-medium text-primary"
                      >
                        <Clock3 className="size-3" />
                        {formatRange(slot.startMinute, slotDuration)}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mx-2 my-2 rounded-md bg-muted/60 px-3 py-4 text-center text-sm text-muted-foreground">
            You haven&apos;t picked regular practice times yet.
          </div>
        )}

        {schedule && (
          <p className="px-2 pt-2 text-[11px] text-muted-foreground">
            Times shown in {timeZoneLabel(schedule.timeZone)}
          </p>
        )}

        <DropdownMenuSeparator className="my-2" />
        <DropdownMenuItem asChild className="p-0">
          <Link
            href="/onboarding?edit=coachSchedule"
            onClick={() => {
              createWideEvent("coach_schedule_preview")
                .set("coach_schedule_preview.action", "edit")
                .success()
                .emit();
              onNavigate?.();
            }}
            className="flex w-full items-center justify-between px-2 py-2 text-sm font-medium"
          >
            {schedule ? "Change these times" : "Choose practice times"}
            <Pencil className="size-4" />
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
