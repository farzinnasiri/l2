import { useState } from "react";
import { CalendarDays, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PlanningDraft } from "../planning-draft";

export function formatGoalDate(value: string | null) {
  if (!value) return "Date to discuss";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return `By ${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined })}`;
}

function formatGoalHorizon(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const target = new Date(`${value}T12:00:00`);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const days = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  const weeks = Math.round(days / 7);
  return `in ${weeks} weeks`;
}

export function PlanningDraftView({
  plan,
  busy,
  onAgree,
  onChangeDate,
}: {
  plan: PlanningDraft;
  busy: boolean;
  onAgree: () => void;
  onChangeDate: (goalId: string, date: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const goals = plan.goals.filter(
    (goal) => goal.priority === "focus" || goal.priority === "maintain",
  );
  const goalsById = new Map(plan.goals.map((goal) => [goal.id, goal]));
  const supportedGoalIds = new Set(
    goals.flatMap((goal) => goal.supportsGoalIds ?? []),
  );
  const laterGoals = plan.goals.filter(
    (goal) => goal.priority === "waiting" && !supportedGoalIds.has(goal.id),
  );
  return (
    <article
      className="space-y-3 border-y border-border/70 bg-muted/25 px-4 py-4"
      aria-label="Proposed goals"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">Proposed goals</h3>
        <span className="text-xs text-muted-foreground">Not saved yet</span>
      </div>
      <div className="divide-y divide-border/60">
        {goals.map((goal) => (
          <section key={goal.id} className="space-y-2.5 py-3 first:pt-1">
            <h4 className="text-sm font-semibold">{goal.title}</h4>
            <div className="grid gap-1">
              <span className="text-xs font-medium text-muted-foreground">
                First checkpoint
              </span>
              <p className="text-sm leading-5">{goal.proof}</p>
            </div>
            {Boolean(goal.supportsGoalIds?.length) && (
              <p className="text-xs leading-5 text-muted-foreground">
                Also helps with{" "}
                {goal.supportsGoalIds
                  ?.map((id) => goalsById.get(id)?.title)
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <CalendarDays className="size-3.5 text-muted-foreground" />
              <span className="text-sm font-medium">
                {formatGoalDate(goal.targetDate)}
              </span>
              {formatGoalHorizon(goal.targetDate) && (
                <span className="text-xs text-muted-foreground">
                  · {formatGoalHorizon(goal.targetDate)}
                </span>
              )}
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setEditing(editing === goal.id ? null : goal.id);
                  setDate(
                    goal.targetDate?.match(/^\d{4}-\d{2}-\d{2}$/)
                      ? goal.targetDate
                      : "",
                  );
                }}
                aria-expanded={editing === goal.id}
                aria-label={`Change date for ${goal.title}`}
              >
                Change date
              </Button>
            </div>
            {editing === goal.id && (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  await onChangeDate(goal.id, date);
                }}
              >
                <Input
                  type="date"
                  aria-label={`Target date for ${goal.title}`}
                  value={date}
                  required
                  disabled={busy}
                  onChange={(event) => setDate(event.target.value)}
                  className="w-auto"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={busy || !date || date === goal.targetDate}
                >
                  Save date
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(null)}
                >
                  Done
                </Button>
              </form>
            )}
          </section>
        ))}
      </div>
      {laterGoals.length > 0 && (
        <p className="text-xs leading-5 text-muted-foreground">
          Still on your list: {laterGoals.map((goal) => goal.title).join(", ")}.
        </p>
      )}
      <Button disabled={busy || !goals.length} onClick={onAgree}>
        <Check className="size-4" />
        {busy ? "Saving…" : "Save goals"}
      </Button>
    </article>
  );
}
