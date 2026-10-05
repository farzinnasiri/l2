"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation } from "convex/react";
import { ArrowRight, Check, MessageCircle, LockKeyhole, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  LANGUAGES,
  useLanguage,
} from "@/domains/learning-profile/ui/language-context";
import { createWideEvent } from "@/platform/observability/wide-events";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useCatchUpJourney } from "../client/use-catch-up-journey";
import { CATCH_UP_MILESTONES } from "../catch-up";

const journeyApi = api.domains.learning_plan.catch_up_interface;

function journeyHref(profileId: string, settings = false) {
  return `/home?${new URLSearchParams({ catchUpProfile: profileId, catchUp: settings ? "settings" : "open" })}`;
}
function report(userId: string | undefined, profileId: string, action: string, error?: unknown) {
  const event = createWideEvent("catch_up_interaction")
    .set("learning_profile.id", profileId)
    .set("catch_up.action", action);
  if (userId) event.setUser(userId);
  if (error)
    event
      .failure(error instanceof Error ? error : new Error(String(error)))
      .emit();
  else event.success().emit();
}

export function CatchUpJourneyCard({
  learningProfileId,
}: {
  learningProfileId: Id<"learningProfiles">;
}) {
  const data = useCatchUpJourney(learningProfileId);
  const { language } = useLanguage();
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (!data || shown.current === learningProfileId) return;
    shown.current = learningProfileId;
    report(
      data.userId,
      learningProfileId,
      data.journey ? "progress_shown" : "invitation_shown",
    );
  }, [data, learningProfileId]);
  if (!data) return null;
  const journey = data.journey;
  if (!journey) return (
    <section data-journey-discovery className="flex flex-col justify-between gap-4 p-5" aria-label="Catch-up Journey">
      <div className="flex items-start gap-3">
        <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <MessageCircle className="size-5" />
          {!data.unlocked && <LockKeyhole className="absolute -bottom-1 -right-1 size-5 rounded-full bg-card p-0.5 text-muted-foreground" />}
        </span>
        <div><h3 className="text-base font-semibold">Your day, in {LANGUAGES[language].label}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{data.unlocked ? "Make room for a little conversation." : "Complete a Learning Activity to unlock."}</p></div>
      </div>
      {data.unlocked && <Button size="sm" variant="ghost" className="self-start text-primary" asChild><Link href={journeyHref(learningProfileId)}>Start Journey <ArrowRight className="size-4" /></Link></Button>}
    </section>
  );
  return (
    <section
      aria-label="Catch-up Journey"
      className="flex min-w-0 items-center gap-3 py-4"
    >
      <MessageCircle className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-medium">
          Your day, in {LANGUAGES[language].label}
        </h3>
        {journey && (
          <p className="text-xs text-muted-foreground">
            {journey.completedDays}/{journey.targetDays} days
            {journey.status === "paused"
              ? " · Paused"
              : journey.status === "completed"
                ? " · Complete"
                : journey.expired || journey.status === "ended"
                  ? " · Ended"
                  : ""}
          </p>
        )}
      </div>
      {!journey ? (
        <Button size="sm" variant="ghost" asChild>
          <Link href={journeyHref(learningProfileId)}>
            Start a Journey <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      ) : (
        <>
          {data.canStart && (
            <Button size="sm" variant="ghost" asChild>
              <Link href={journeyHref(learningProfileId)}>
                Catch up <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          )}
          <Button size="icon" variant="ghost" asChild>
            <Link
              href={journeyHref(learningProfileId, true)}
              aria-label="Journey settings"
            >
              <Settings2 className="size-4" />
            </Link>
          </Button>
        </>
      )}
    </section>
  );
}

export function CatchUpJourneyDialog({
  learningProfileId,
  mode,
  onClose,
  onOpenConversation,
}: {
  learningProfileId: Id<"learningProfiles">;
  mode: "open" | "settings";
  onClose: () => void;
  onOpenConversation: (id: Id<"coachSessions">) => void;
}) {
  const data = useCatchUpJourney(learningProfileId);
  const enroll = useMutation(journeyApi.enroll);
  const start = useMutation(journeyApi.start);
  const update = useMutation(journeyApi.update);
  const { language } = useLanguage();
  const { playSound } = useSoundEffects();
  const [target, setTarget] = useState<30 | 60 | 90>(30);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, [learningProfileId]);
  const journey = data?.journey;
  const act = async (name: string, work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      report(data?.userId, learningProfileId, name);
    } catch (error) {
      report(data?.userId, learningProfileId, name, error);
      if (!mounted.current) return;
      toast.error(
        error instanceof Error
          ? error.message
          : "That didn't save. Please try again.",
      );
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const open = () =>
    act("conversation_opened", async () => {
      const id = await start({ learningProfileId });
      if (!mounted.current) return;
      onOpenConversation(id);
      onClose();
    });
  const enrollJourney = () =>
    act("enrolled", async () => {
      await enroll({
        learningProfileId,
        targetDays: target,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (!mounted.current) return;
      playSound("interaction.confirm");
      const id = await start({ learningProfileId });
      if (!mounted.current) return;
      onOpenConversation(id);
      onClose();
    });
  const active = journey?.status === "active" && !journey.expired;
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={`max-h-[85dvh] overflow-y-auto sm:max-w-sm ${!journey ? "gap-6 rounded-3xl p-6 sm:p-8" : ""}`}>
        <DialogHeader className={!journey ? "gap-2 text-left" : undefined}>
          <DialogTitle className={!journey ? "pr-5 text-[22px] leading-tight tracking-tight" : undefined}>
            {mode === "settings" && journey
              ? "Journey settings"
              : journey ? `Your day, in ${LANGUAGES[language].label}` : "Tell L2 about your day"}
          </DialogTitle>
          <DialogDescription>
            {journey
              ? `${journey.completedDays}/${journey.targetDays} catch-up days`
              : `Once or twice a day, spend about 5–10 minutes talking with L2 in ${LANGUAGES[language].label} about your plans or how your day went. L2 will guide you through the conversation.`}
          </DialogDescription>
        </DialogHeader>
        {data === undefined ? (
          <p role="status">Loading your Journey…</p>
        ) : !journey && !data?.unlocked ? (
          <p className="flex items-center gap-3 text-sm text-muted-foreground"><LockKeyhole className="size-5 shrink-0" />Complete a Learning Activity to unlock this Journey.</p>
        ) : !journey ? (
          <>
            <fieldset className="min-w-0">
              <legend className="mb-3 text-sm font-medium">Your goal</legend>
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-muted/70 p-1">
                {([30, 60, 90] as const).map((days) => (
                  <label key={days} className="relative cursor-pointer">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="catch-up-target"
                      checked={target === days}
                      onChange={() => setTarget(days)}
                      aria-label={`${days} catch-up days`}
                    />
                    <span className="flex min-h-12 items-center justify-center rounded-xl text-base font-semibold text-muted-foreground transition-colors peer-checked:bg-background peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-ring peer-focus-visible:outline-offset-2">
                      {days} days
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
                Aim for {target} days of conversation over {target * 3} days. Take days off whenever you need.
              </p>
            </fieldset>
            <Button className="min-h-12 w-full rounded-xl text-sm font-semibold" disabled={busy} onClick={() => void enrollJourney()}>
              {busy ? "Starting…" : "Start with today"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </>
        ) : (
          <>
            {mode === "settings" && (
              <>
                <Progress
                  value={(journey.completedDays / journey.targetDays) * 100}
                  aria-label="Catch-up Journey progress"
                />
                <ol
                  className="space-y-2 text-sm"
                  aria-label="Journey milestones"
                >
                  {CATCH_UP_MILESTONES.filter(
                    (m) => m.days <= journey.targetDays,
                  ).map((m) => (
                    <li key={m.days} className="flex items-center gap-2">
                      <span
                        className={`grid size-6 place-items-center rounded-full border ${journey.completedDays >= m.days ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                      >
                        {journey.completedDays >= m.days ? (
                          <Check className="size-3" />
                        ) : (
                          <span className="text-[10px]">{m.days}</span>
                        )}
                      </span>
                      <span>{m.title}</span>
                    </li>
                  ))}
                </ol>
                <p className="text-xs leading-5 text-muted-foreground">
                  Milestones earn extra Battery credit.
                </p>
                {journey.status === "paused" && (
                  <p className="text-sm">
                    Paused. Your remaining time is saved.
                  </p>
                )}
                {journey.expired && journey.status !== "paused" && (
                  <p className="text-sm">Journey ended. Progress saved.</p>
                )}
                {journey.status === "completed" && (
                  <p className="text-sm">Journey complete.</p>
                )}
                {(active || journey.status === "paused") && (
                  <div className="space-y-4 rounded-xl border p-4">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="catch-up-reminders" className="leading-5">
                        Email me a reminder
                        <br />
                        <span className="font-normal text-muted-foreground">
                          Only if I haven&apos;t caught up that day.
                        </span>
                      </Label>
                      <Switch
                        id="catch-up-reminders"
                        checked={journey.remindersEnabled}
                        disabled={busy}
                        onCheckedChange={(enabled) =>
                          void act("reminders_changed", () =>
                            update({
                              learningProfileId,
                              remindersEnabled: enabled,
                            }),
                          )
                        }
                      />
                    </div>
                    {journey.remindersEnabled && (
                      <>
                        <div className="flex items-center gap-3">
                          <Label htmlFor="catch-up-time">At</Label>
                          <Input
                            id="catch-up-time"
                            type="time"
                            min="06:00"
                            max="23:00"
                            className="w-32"
                            disabled={busy}
                            value={`${String(Math.floor(journey.reminderMinute / 60)).padStart(2, "0")}:${String(journey.reminderMinute % 60).padStart(2, "0")}`}
                            onChange={(event) => {
                              const [hour, minute] = event.target.value
                                .split(":")
                                .map(Number);
                              if (
                                Number.isFinite(hour) &&
                                Number.isFinite(minute)
                              )
                                void act("reminder_time_changed", () =>
                                  update({
                                    learningProfileId,
                                    reminderMinute: hour * 60 + minute,
                                  }),
                                );
                            }}
                          />
                          <span className="text-xs text-muted-foreground">
                            {journey.timeZone}
                          </span>
                        </div>
                        <div
                          className="flex flex-wrap gap-1"
                          aria-label="Reminder days"
                        >
                          {[
                            "Mon",
                            "Tue",
                            "Wed",
                            "Thu",
                            "Fri",
                            "Sat",
                            "Sun",
                          ].map((day, i) => (
                            <Button
                              key={day}
                              size="sm"
                              variant={
                                journey.reminderWeekdays.includes(i + 1)
                                  ? "secondary"
                                  : "ghost"
                              }
                              aria-pressed={journey.reminderWeekdays.includes(
                                i + 1,
                              )}
                              disabled={busy}
                              onClick={() =>
                                void act("reminder_days_changed", () =>
                                  update({
                                    learningProfileId,
                                    reminderWeekdays:
                                      journey.reminderWeekdays.includes(i + 1)
                                        ? journey.reminderWeekdays.filter(
                                            (d) => d !== i + 1,
                                          )
                                        : [...journey.reminderWeekdays, i + 1],
                                  }),
                                )
                              }
                            >
                              {day}
                            </Button>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Automatically pauses after three unanswered reminders.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
            {journey.status === "paused" && mode !== "settings" && (
              <p className="text-sm text-muted-foreground">Journey paused.</p>
            )}
            {active &&
              !data.canStart &&
              data.sessions.some(
                (session) => session.status === "completed",
              ) && (
                <p className="text-sm text-muted-foreground">Today counts ✓</p>
              )}
            <DialogFooter className="gap-2">
              {((mode === "settings" && active) ||
                journey.status === "paused") && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void act("journey_status_changed", () =>
                      update({
                        learningProfileId,
                        status:
                          journey.status === "paused" ? "active" : "paused",
                      }),
                    )
                  }
                >
                  {journey.status === "paused"
                    ? "Resume Journey"
                    : "Pause Journey"}
                </Button>
              )}
              {data?.canStart && (
                <Button disabled={busy} onClick={() => void open()}>
                  {busy
                    ? "Opening…"
                    : data.sessions.some(
                          (s) => s.status === "active" || s.status === "paused",
                        )
                      ? "Continue"
                      : data.sessions.length
                        ? "Catch up again"
                        : "Catch up"}
                  <ArrowRight className="size-4" />
                </Button>
              )}
              {!data?.canStart && journey.status !== "paused" && (
                <Button onClick={onClose}>Done</Button>
              )}
            </DialogFooter>
            {mode === "settings" && (active || journey.status === "paused") && (
              <div className="text-center">
                {confirmEnd ? (
                  <>
                    <p className="mb-2 text-sm">
                      End this Journey? Your completed days will stay saved.
                    </p>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void act("journey_ended", () =>
                          update({
                            learningProfileId,
                            status: "ended",
                            remindersEnabled: false,
                          }),
                        )
                      }
                    >
                      End Journey
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setConfirmEnd(false)}
                    >
                      Keep it
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmEnd(true)}
                  >
                    End Journey
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function CatchUpReturnActivity({
  learningProfileId,
}: {
  learningProfileId: Id<"learningProfiles">;
}) {
  const data = useCatchUpJourney(learningProfileId);
  if (
    !data?.journey ||
    !["active", "completed"].includes(data.journey.status) ||
    !data.sessions.some((s) => s.status === "completed")
  )
    return null;
  const returned =
    data.sessions.filter((s) => s.status === "completed").length >= 2;
  if (
    !returned &&
    !data.canStart &&
    (!data.nextReturnAt || data.sessions.length >= 2)
  )
    return null;
  return (
    <div className="mt-3 flex items-center gap-3 border-t pt-3 text-sm">
      <span className="min-w-0 flex-1 text-xs text-muted-foreground">
        {returned
          ? "Return bonus earned"
          : data.canStart
            ? "Another catch-up?"
            : "Another catch-up available later"}
      </span>
      {returned ? (
        <Check className="size-4 text-primary" />
      ) : data.canStart ? (
        <Button variant="ghost" size="sm" asChild>
          <Link href={journeyHref(learningProfileId)}>
            Catch up <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
