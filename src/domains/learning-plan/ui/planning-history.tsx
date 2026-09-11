import { Button } from "@/components/ui/button";
import type { PlanningDraft } from "../planning-draft";
import { formatGoalDate } from "./planning-draft-view";

type PlanningHistoryTurn = {
  _id: string;
  conversationId?: number;
  content: string;
  reply: { content: string };
  createdAt: number;
};

export function PlanningHistory({
  plans,
  turns,
  canLoadMore,
  loading,
  onLoadMore,
}: {
  plans: Array<{
    _id: string;
    plan: PlanningDraft;
    activatedAt: number;
  }>;
  turns: PlanningHistoryTurn[];
  canLoadMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
}) {
  const conversations = new Map<string, PlanningHistoryTurn[]>();
  for (const turn of turns) {
    const key = String(turn.conversationId ?? 0);
    conversations.set(key, [...(conversations.get(key) ?? []), turn]);
  }

  if (!plans.length && !turns.length && !canLoadMore && !loading) {
    return (
      <div className="mx-auto flex min-h-56 w-full max-w-2xl items-center justify-center text-center">
        <div className="space-y-1">
          <p className="text-sm font-medium">No earlier planning yet</p>
          <p className="text-sm text-muted-foreground">
            Saved plans and past planning conversations will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-7">
      {plans.length > 0 && (
        <section className="space-y-3" aria-labelledby="saved-plan-history">
          <h3 id="saved-plan-history" className="text-sm font-semibold">
            Saved plans
          </h3>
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

      {[...conversations.entries()].map(([id, conversation]) => {
        const ordered = [...conversation].reverse();
        return (
          <section key={id} className="space-y-3">
            <h3 className="text-sm font-semibold">
              Conversation from{" "}
              {new Date(ordered[0].createdAt).toLocaleDateString()}
            </h3>
            <div className="space-y-3 border-l border-border pl-3">
              {ordered.map((turn) => (
                <div key={turn._id} className="space-y-1.5 text-sm leading-5">
                  <p className="text-muted-foreground">You: {turn.content}</p>
                  <p>L2: {turn.reply.content}</p>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {(canLoadMore || loading) && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={loading}
          onClick={onLoadMore}
        >
          {loading ? "Loading…" : "Load earlier history"}
        </Button>
      )}
    </div>
  );
}
