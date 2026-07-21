"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { CalendarClock, CalendarDays, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ScheduleResult = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getSchedule>;

function localDateInput(timestamp: number, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(timestamp));
}

function appointmentDate(timestamp: number, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, { timeZone, weekday: "long", month: "short", day: "numeric" }).format(new Date(timestamp));
}

function appointmentTime(timestamp: number, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}

export function CoachUpcomingAppointments({
  learningProfileId,
  result,
}: {
  learningProfileId: Id<"learningProfiles">;
  result: ScheduleResult;
}) {
  const cancelAppointment = useMutation(api.domains.coach_access.availability_interface.cancelAppointment);
  const rescheduleAppointment = useMutation(api.domains.coach_access.availability_interface.rescheduleAppointment);
  const restoreAppointment = useMutation(api.domains.coach_access.availability_interface.restoreAppointment);
  const [moving, setMoving] = useState<ScheduleResult["upcoming"][number] | null>(null);
  const [targetDate, setTargetDate] = useState("");
  const [targetTime, setTargetTime] = useState("18:00");
  const visible = result.upcoming.filter((item) => item.status !== "missed" && item.status !== "superseded").slice(0, 8);

  const move = async () => {
    if (!moving || !targetDate) return;
    const [hour, minute] = targetTime.split(":").map(Number);
    try {
      await rescheduleAppointment({ learningProfileId, appointmentId: moving.id, targetLocalDate: targetDate, targetStartMinute: hour * 60 + minute });
      toast.success("Appointment moved");
      setMoving(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not move this appointment");
    }
  };

  return (
    <section className="mx-auto w-full max-w-5xl space-y-5 px-5 pb-28 pt-2 sm:px-8">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <CalendarDays className="size-4" />
        </span>
        <div>
          <h2 className="text-lg font-semibold">Upcoming appointments</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Move or cancel one date without changing your weekly rhythm.</p>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="border-y border-border py-6 text-sm text-muted-foreground">
          Your next appointments will appear here after this rhythm is saved.
        </div>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {visible.map((item) => {
          const changed = item.source === "rescheduled" || item.status === "cancelled" || item.status === "superseded";
          return (
            <div key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                  <CalendarClock className="size-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                    <span>{appointmentDate(item.startAt, item.timeZone)}</span>
                    <span className="text-muted-foreground">{appointmentTime(item.startAt, item.timeZone)}</span>
                    {changed && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">One-day change</span>}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {result.policy.slotMinutes / 60} hours with full coach access
                  </div>
                </div>
              </div>
              <div className="flex gap-2 pl-12 sm:pl-0">
                {changed && item.exceptionId ? (
                  <Button variant="outline" size="sm" onClick={async () => {
                    try {
                      await restoreAppointment({ learningProfileId, exceptionId: item.exceptionId! });
                      toast.success("Appointment restored");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Could not restore this appointment");
                    }
                  }}>
                    <RotateCcw className="size-3.5" /> Restore
                  </Button>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" onClick={async () => {
                      try {
                        await cancelAppointment({ learningProfileId, appointmentId: item.id });
                        toast.success("Appointment cancelled");
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Could not cancel this appointment");
                      }
                    }}>Cancel</Button>
                    <Button variant="outline" size="sm" onClick={() => {
                      setMoving(item);
                      setTargetDate(localDateInput(item.startAt + 86_400_000, item.timeZone));
                    }}>Move</Button>
                  </>
                )}
              </div>
            </div>
          );
          })}
        </div>
      )}

      <Dialog open={Boolean(moving)} onOpenChange={(open) => !open && setMoving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Move this appointment</DialogTitle></DialogHeader>
          <div className="grid gap-3 py-2 sm:grid-cols-2">
            <label className="space-y-1 text-xs text-muted-foreground">Date
              <input className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">Start time
              <input className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" type="time" step={result.policy.timeIncrementMinutes * 60} value={targetTime} onChange={(event) => setTargetTime(event.target.value)} />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">This changes one appointment only. Your regular schedule stays the same.</p>
          <DialogFooter><Button onClick={() => void move()}>Move appointment</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
