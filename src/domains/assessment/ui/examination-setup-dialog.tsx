"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ArrowRight, Clock3, Headphones, Loader2 } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { proficiencyDefinition } from "@/domains/learning-profile/proficiency";
import { EXAM_SECTIONS } from "../model";
import { SECTION_ICONS, sectionLabel } from "./examination-sections";
import { ExaminationHistory } from "./examination-history";

export function ExaminationSetupDialog({
  open,
  onOpenChange,
  onBegin,
  busy = false,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBegin?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const router = useRouter();
  const { profile, learningProfileId } = useLanguage();
  const { isAuthenticated } = useConvexAuth();
  const availability = useQuery(
    api.domains.assessment.interface.availability,
    open &&
      isAuthenticated &&
      learningProfileId &&
      profile?.setupStatus === "completed"
      ? { learningProfileId }
      : "skip",
  );
  const abandon = useMutation(api.domains.assessment.interface.abandon);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [restart, setRestart] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
  const current = proficiencyDefinition(
    availability?.currentLevel ?? profile?.proficiencyLevel ?? 1,
  );
  const nextAvailableAt = availability?.nextAvailableAt ?? 0;
  const active = availability?.activeExaminationId;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const delay = Math.max(0, nextAvailableAt - Date.now());
    const timer =
      delay > 0 ? window.setTimeout(refresh, delay + 100) : undefined;
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [open, nextAvailableAt]);
  const canBegin = !!availability && (!!active || now >= nextAvailableAt);
  function begin() {
    if (active) {
      onOpenChange(false);
      router.push(`/assessment?id=${active}`);
    } else if (onBegin) onBegin();
    else {
      onOpenChange(false);
      router.push("/assessment?begin=1");
    }
  }
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">Check your Italian</DialogTitle>
            <DialogDescription>
              Find your level and what to work on next.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <Clock3 className="size-4" />
              20–25 minutes
            </span>
            <span className="flex items-center gap-2">
              <Headphones className="size-4" />
              Sound and microphone
            </span>
          </div>
          <div className="my-2 grid grid-cols-5 gap-1 border-y border-border py-4">
            {EXAM_SECTIONS.map((section) => {
              const Icon = SECTION_ICONS[section.id];
              return (
                <div
                  key={section.id}
                  className="flex flex-col items-center gap-2 text-center text-[11px] text-muted-foreground"
                >
                  <Icon className="size-5" />
                  <span>{sectionLabel(section.id)}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">Current level</span>
            <span className="font-medium">
              {current.band} · {current.title}
            </span>
          </div>
          {!active && availability && now < nextAvailableAt && (
            <p className="text-sm text-muted-foreground">
              Next check:{" "}
              {new Date(nextAvailableAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </p>
          )}
          {(error || restartError) && (
            <p role="alert" className="text-sm text-destructive">
              {error || restartError}
            </p>
          )}
          <Button
            className="mt-2 h-11 w-full gap-2"
            disabled={busy || restarting || !canBegin}
            onClick={begin}
          >
            {busy || !availability ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            {busy
              ? "Preparing…"
              : active
                ? availability?.status === "active"
                  ? "Resume examination"
                  : "View examination"
                : "Begin examination"}
            <ArrowRight className="size-4" />
          </Button>
          {active && availability?.status === "active" && (
            <Button
              variant="ghost"
              size="sm"
              disabled={restarting}
              onClick={() => setRestart(true)}
            >
              Start over
            </Button>
          )}
          <p className="text-center text-xs text-muted-foreground">
            Saved automatically · one check every 7 days
          </p>
          {learningProfileId && (
            <details
              onToggle={(event) => setHistoryOpen(event.currentTarget.open)}
              className="border-t border-border pt-3 text-sm"
            >
              <summary className="cursor-pointer font-medium">
                Past checks
              </summary>
              {historyOpen && (
                <ExaminationHistory
                  learningProfileId={learningProfileId}
                  onOpen={() => onOpenChange(false)}
                />
              )}
            </details>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={restart} onOpenChange={setRestart}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start a new examination?</AlertDialogTitle>
            <AlertDialogDescription>
              Your current attempt will be closed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep working</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!active) return;
                setRestarting(true);
                setRestartError(null);
                try {
                  await abandon({ examinationId: active });
                  if (onBegin) onBegin();
                  else {
                    onOpenChange(false);
                    router.push("/assessment?begin=1");
                  }
                } catch {
                  setRestartError(
                    "Could not restart. Your answers are still saved.",
                  );
                } finally {
                  setRestarting(false);
                }
              }}
            >
              Start over
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
