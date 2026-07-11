"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { AlertTriangle, ArrowRight, CircleDot, Focus } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNextButton,
  PaginationPreviousButton,
} from "@/components/ui/pagination";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useSoundEffects } from "@/components/sound-effects-provider";

type LearningAction = {
  id: string;
  title: string;
  detail: string;
  count: number;
  lastSeenAt: number;
};

function actionTone(count: number) {
  if (count >= 4) {
    return {
      label: "Needs attention",
      icon: AlertTriangle,
      rail: "bg-destructive",
      count: "text-destructive",
      marker: "bg-destructive/10 text-destructive",
    };
  }
  if (count >= 2) {
    return {
      label: "Recurring",
      icon: Focus,
      rail: "bg-amber-500",
      count: "text-amber-600 dark:text-amber-400",
      marker: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    };
  }
  return {
    label: "In focus",
    icon: CircleDot,
    rail: "bg-primary",
    count: "text-primary",
    marker: "bg-primary/10 text-primary",
  };
}

function relativeLastSeen(timestamp: number) {
  const hours = Math.floor((Date.now() - timestamp) / 3_600_000);
  if (hours < 1) return "seen just now";
  if (hours < 24) return `seen ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `seen ${days}d ago`;
}

function LearningActionRow({
  action,
  onSelect,
  expanded = false,
}: {
  action: LearningAction;
  onSelect?: () => void;
  expanded?: boolean;
}) {
  const tone = actionTone(action.count);
  const Icon = tone.icon;

  const content = (
    <>
      <span className={cn("absolute bottom-3 left-0 top-3 w-0.5", tone.rail)} />
      <span className={cn("mt-0.5 min-w-8 font-mono text-sm font-bold", tone.count)}>{action.count}x</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-5 text-foreground">{action.title}</span>
        {expanded ? (
          <>
            <span className="mt-2 block text-sm leading-5 text-muted-foreground">{action.detail}</span>
            <span className="mt-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Icon className={cn("size-3.5", tone.count)} />
              {tone.label} · {relativeLastSeen(action.lastSeenAt)}
            </span>
          </>
        ) : null}
      </span>
    </>
  );

  const className = cn(
    "group relative grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 overflow-hidden text-left",
    expanded ? "px-4 py-4 sm:px-5" : "px-3 py-3",
    onSelect && "transition-colors hover:bg-foreground/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
  );

  if (!onSelect) {
    return <div className={className}>{content}</div>;
  }

  return (
    <button type="button" onClick={onSelect} className={className}>
      {content}
    </button>
  );
}

export function LearningActionsPanel() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { playSound } = useSoundEffects();
  const actions = useQuery(api.learningActions.list, user ? { language } : "skip");
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil((actions?.length ?? 0) / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedActions = actions?.slice((currentPage - 1) * pageSize, currentPage * pageSize) ?? [];

  const openAction = (actionId: string) => {
    playSound("ui.tap");
    const index = actions?.findIndex((action) => action.id === actionId) ?? 0;
    setPage(Math.floor(Math.max(index, 0) / pageSize) + 1);
    setOpen(true);
  };

  const visibleActions = actions?.slice(0, 3) ?? [];

  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Learning actions</h2>
        <button
          type="button"
          onClick={() => {
            playSound("ui.tap");
            setPage(1);
            setOpen(true);
          }}
          className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          aria-label="Open learning actions"
        >
          <ArrowRight className="size-4" />
        </button>
      </div>

      {actions === undefined ? (
        <div className="space-y-3">
          <div className="h-12 animate-pulse rounded-lg bg-muted/60" />
          <div className="h-12 animate-pulse rounded-lg bg-muted/40" />
        </div>
      ) : actions.length === 0 ? (
        <div className="flex min-h-44 flex-col justify-end">
          <p className="text-sm font-medium text-foreground">Nothing recurring yet.</p>
          <p className="mt-1 max-w-[24rem] text-sm leading-5 text-muted-foreground">
            Patterns from your roleplay reviews will collect here when they are worth revisiting.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border/55 border-y border-border/55">
          {visibleActions.map((action) => (
            <LearningActionRow
              key={action.id}
              action={action}
              onSelect={() => openAction(action.id)}
            />
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[min(46rem,calc(100dvh-2rem))] max-w-2xl flex-col overflow-hidden rounded-2xl p-0 sm:max-w-2xl" showCloseButton>
          <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-5 text-left sm:px-6">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DialogTitle className="w-fit cursor-help text-xl tracking-tight">Learning actions</DialogTitle>
                </TooltipTrigger>
                <TooltipContent side="bottom" align="start" sideOffset={8}>
                  Recurring patterns, ordered by how often they have shown up.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <DialogDescription className="sr-only">
              Recurring patterns, ordered by how often they have shown up.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 divide-y divide-border/55 overflow-y-auto overscroll-contain">
            {paginatedActions.map((action) => (
              <LearningActionRow
                key={action.id}
                action={action}
                expanded
              />
            ))}
          </div>
          <div className="shrink-0 border-t border-border/60 px-5 py-3 sm:px-6">
            <Pagination className="items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPreviousButton
                    disabled={currentPage === 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  />
                </PaginationItem>
                <PaginationItem>
                  <PaginationNextButton
                    disabled={currentPage === totalPages}
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
