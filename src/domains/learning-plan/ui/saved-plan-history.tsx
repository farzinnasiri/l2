import type { PlanningDraft } from "../planning-draft";
import { formatGoalDate } from "./planning-draft-view";

export function SavedPlanHistory({
  plans,
  loading,
}: {
  plans: Array<{
    _id: string;
    plan: PlanningDraft;
    activatedAt: number;
  }>;
  loading: boolean;
}) {
  if (!plans.length && !loading) {
    return (
      <div className="mx-auto flex min-h-56 w-full max-w-2xl items-center justify-center text-center">
        <div className="space-y-1">
          <p className="text-sm font-medium">No saved plans yet</p>
          <p className="text-sm text-muted-foreground">
            Plans you save with L2 will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-7">
      {loading && !plans.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Loading saved plans…
        </p>
      ) : (
        <section aria-label="Saved plan versions">
          <div className="divide-y divide-border/60 border-y border-border/60">
            {plans.map((version, index) => {
              const active = version.plan.goals.filter((goal) =>
                ["focus", "maintain"].includes(goal.priority),
              );
              return (
                <article key={version._id} className="space-y-1.5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-medium">
                      {version.plan.title}
                    </h4>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {index === 0
                        ? "Current"
                        : new Date(version.activatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    {active
                      .map(
                        (goal) =>
                          `${goal.title} (${formatGoalDate(goal.targetDate)})`,
                      )
                      .join(" · ")}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
