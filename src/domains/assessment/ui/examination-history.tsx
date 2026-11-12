"use client";

import { usePaginatedQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { proficiencyBand } from "@/domains/learning-profile/proficiency";

export function ExaminationHistory({
  learningProfileId,
  onOpen,
}: {
  learningProfileId: Id<"learningProfiles">;
  onOpen: () => void;
}) {
  const router = useRouter();
  const { results, status, loadMore } = usePaginatedQuery(
    api.domains.assessment.interface.history,
    { learningProfileId },
    { initialNumItems: 5 },
  );
  return (
    <div className="mt-2">
      {status === "LoadingFirstPage" ? (
        <p className="py-3 text-xs text-muted-foreground">Loading…</p>
      ) : !results.length ? (
        <p className="py-3 text-xs text-muted-foreground">No checks yet.</p>
      ) : (
        <div className="divide-y divide-border">
          {results.map((report) => (
            <button
              key={report.id}
              className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm"
              onClick={() => {
                onOpen();
                router.push(`/assessment?id=${report.id}`);
              }}
            >
              <span>
                {new Date(report.completedAt).toLocaleDateString()} ·{" "}
                {proficiencyBand(report.startingLevel)}
                {!report.complete && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    Partial
                  </span>
                )}
              </span>
              <span className="tabular-nums">{report.complete ? `${report.score ?? "—"}/100` : "—"}</span>
            </button>
          ))}
        </div>
      )}
      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <Button
          variant="ghost"
          size="sm"
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(5)}
        >
          More checks
        </Button>
      )}
    </div>
  );
}
