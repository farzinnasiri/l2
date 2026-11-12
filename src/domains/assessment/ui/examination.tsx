"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, Loader2, Pause, X } from "lucide-react";
import { ConvexError } from "convex/values";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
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
import { FEATURES } from "@/constants/features";
import type { PublicExamTask } from "../model";
import { ExamTask } from "./exam-task";
import { ExamResults } from "./exam-results";
import { ExaminationSetupDialog } from "./examination-setup-dialog";
import { ExaminationSections } from "./examination-sections";
import { useExaminationResponses } from "./use-examination-responses";

function Loading({ text }: { text: string }) {
  return (
    <div className="grid min-h-[50dvh] place-content-center gap-4 text-center">
      <Loader2 className="mx-auto size-6 animate-spin text-primary" />
      <h1 className="text-xl font-semibold">{text}</h1>
    </div>
  );
}
function publicError(error: unknown, fallback: string) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : fallback;
}

export function Examination() {
  const { language, loading } = useLanguage();
  const { isAuthenticated } = useConvexAuth();
  const search = useSearchParams();
  const router = useRouter();
  const start = useAction(
    api.domains.assessment.actions_interface.startExamination,
  );
  const id = search.get("id") as Id<"examinations"> | null;
  const autoStart = search.get("begin") === "1";
  const started = useRef(false);
  const [busy, setBusy] = useState(autoStart);
  const [error, setError] = useState<string | null>(null);
  const begin = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await start({
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      router.replace(`/assessment?id=${id}`);
    } catch (error) {
      setError(
        publicError(error, "The examination could not start. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }, [start, router]);
  useEffect(() => {
    if (
      !loading &&
      isAuthenticated &&
      language === "it" &&
      autoStart &&
      !started.current
    ) {
      started.current = true;
      void begin();
    }
  }, [loading, language, autoStart, begin, isAuthenticated]);
  if (loading || !isAuthenticated) return <Loading text="Loading…" />;
  if (!FEATURES.ITALIAN_EXAMINATIONS_ENABLED || language !== "it")
    return (
      <main className="mx-auto max-w-lg p-8">
        <h1 className="text-2xl font-semibold">Italian level check</h1>
        <p className="mt-4 text-muted-foreground">
          Available for your Italian profile.
        </p>
        <Button
          className="mt-6"
          variant="outline"
          onClick={() => router.push("/home")}
        >
          Back to Home
        </Button>
      </main>
    );
  if (id) return <ExaminationWorkspace key={id} examinationId={id} />;
  return (
    <main className="min-h-dvh bg-background">
      {busy ? (
        <Loading text="Preparing your examination…" />
      ) : (
        <ExaminationSetupDialog
          open
          onOpenChange={(open) => {
            if (!open) router.push("/home");
          }}
          onBegin={() => void begin()}
          error={error}
        />
      )}
    </main>
  );
}

function ExaminationWorkspace({
  examinationId,
}: {
  examinationId: Id<"examinations">;
}) {
  const router = useRouter();
  const data = useQuery(api.domains.assessment.interface.get, {
    examinationId,
  });
  const submit = useMutation(api.domains.assessment.interface.submit);
  const savePosition = useMutation(api.domains.assessment.interface.move);
  const chooseLower = useMutation(api.domains.assessment.interface.chooseLower);
  const listening = useAction(
    api.domains.assessment.actions_interface.listeningAudio,
  );
  const answer = useExaminationResponses(examinationId, data?.responses);
  const [index, setIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [positionReady, setPositionReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const heading = useRef<HTMLDivElement>(null);
  const actionPending = useRef(false);
  useEffect(() => {
    if (data && !positionReady) {
      setIndex(data.taskIndex);
      setQuestionIndex(data.questionIndex);
      setPositionReady(true);
    }
  }, [data, positionReady]);
  const status = data?.status;
  // Time on task: the clock runs only while the examination is open, active
  // and not paused, and continues from the saved total on return.
  useEffect(() => {
    if (status !== "active") return;
    const key = `l2-examination-active-seconds:${examinationId}`;
    const saved = Number(readStoredValue(key) ?? 0);
    setElapsed(Number.isFinite(saved) ? saved : 0);
    if (paused) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setElapsed((current) => {
        const next = current + 1;
        writeStoredValue(key, String(next));
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [examinationId, paused, status]);
  useEffect(() => {
    if (positionReady) heading.current?.focus({ preventScroll: true });
  }, [index, questionIndex, positionReady]);

  const task = data?.tasks[index];
  const questionsIn = (task: PublicExamTask) =>
    task.kind === "comprehension" ? task.questions.length : 1;
  const totalQuestions =
    data?.tasks.reduce((sum, task) => sum + questionsIn(task), 0) ?? 0;
  const currentQuestion =
    (data?.tasks
      .slice(0, index)
      .reduce((sum, task) => sum + questionsIn(task), 0) ?? 0) +
    questionIndex +
    1;
  const lastQuestion = !!task && questionIndex === questionsIn(task) - 1;
  const lastTask = !!data && index === data.tasks.length - 1;
  const unanswered =
    data?.tasks.filter((task) => {
      const response = answer.responses[task.id];
      if (!response) return true;
      if (task.kind === "production")
        return task.section === "speaking"
          ? !(response.audioBase64 || response.audioStorageId)
          : !response.text.trim();
      if (task.kind === "gap") return !response.text.trim();
      return Array.from(
        { length: questionsIn(task) },
        (_, i) => response.choices[i] === undefined || response.choices[i] < 0,
      ).some(Boolean);
    }).length ?? 0;

  async function act(operation: () => Promise<unknown>) {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    setError(null);
    try {
      await answer.flush();
      await operation();
    } catch (error) {
      setError(
        publicError(
          error,
          "Could not complete this action. Your saved answers are still here.",
        ),
      );
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }
  function move(to: number, question = 0) {
    void act(async () => {
      await savePosition({
        examinationId,
        taskIndex: to,
        questionIndex: question,
      });
      setIndex(to);
      setQuestionIndex(question);
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }
  function previous() {
    if (!data) return;
    if (questionIndex > 0) move(index, questionIndex - 1);
    else if (index > 0) move(index - 1, questionsIn(data.tasks[index - 1]) - 1);
  }
  function finish() {
    setConfirmSubmit(false);
    void act(() => submit({ examinationId }));
  }
  const locked = busy || recording;
  const reviewing = data?.status === "reviewing";
  return (
    <main className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <h1 className="text-sm font-semibold">Italian level check</h1>
          <div className="flex items-center gap-1">
            {data?.status === "active" && (
              <>
                <span
                  className="mr-2 hidden text-xs tabular-nums text-muted-foreground sm:inline"
                  aria-label={`Time on task ${Math.floor(elapsed / 60)} minutes ${elapsed % 60} seconds`}
                  title="Time on task (stops while paused)"
                >
                  {Math.floor(elapsed / 60)}:
                  {String(elapsed % 60).padStart(2, "0")}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Pause examination"
                  disabled={locked}
                  onClick={() => void act(async () => setPaused(true))}
                >
                  <Pause className="size-4" />
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close examination"
              disabled={locked}
              onClick={() =>
                data?.status === "active"
                  ? setConfirmExit(true)
                  : router.push("/home")
              }
            >
              <X className="size-5" />
            </Button>
          </div>
        </div>
        {task && data?.status === "active" && !paused && (
          <ExaminationSections
            current={task.section}
            disabled={locked}
            onSelect={(section) =>
              move(data.tasks.findIndex((task) => task.section === section))
            }
          />
        )}
      </header>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {(error || answer.error) && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center gap-3 text-sm text-destructive"
          >
            {answer.error || error}
            {answer.error && (
              <Button
                variant="outline"
                disabled={busy || answer.saving}
                onClick={() => void answer.flush().catch(() => {})}
              >
                Retry save
              </Button>
            )}
          </div>
        )}
        {!data || !answer.hydrated || !positionReady ? (
          <Loading text="Loading your examination…" />
        ) : data.report && data.application ? (
          <ExamResults
            report={data.report}
            application={data.application}
            tasks={data.tasks}
            responses={data.responses}
            onDone={() => router.push("/home")}
            onChooseLower={(accept) =>
              act(() => chooseLower({ examinationId, accept }))
            }
            busy={busy}
          />
        ) : reviewing ? (
          <Loading text="Reviewing your answers…" />
        ) : data.status === "review_failed" ? (
          <div className="mx-auto max-w-md py-12 text-center">
            <p className="text-sm text-muted-foreground">{data.error}</p>
            <Button className="mt-5" disabled={busy} onClick={finish}>
              Retry review
            </Button>
          </div>
        ) : data.status === "abandoned" ? (
          <div className="mx-auto max-w-md py-12 text-center">
            <h2 className="text-xl font-semibold">
              This examination is closed
            </h2>
            <Button className="mt-5" onClick={() => router.push("/assessment")}>
              Check my level
            </Button>
          </div>
        ) : paused ? (
          <div className="mx-auto max-w-md py-20 text-center">
            <Pause className="mx-auto mb-4 size-6 text-muted-foreground" />
            <h2 className="text-2xl font-semibold">Paused</h2>
            <p className="mt-2 text-sm text-muted-foreground">The clock is stopped and your answers are saved.</p>
            <Button className="mt-6" onClick={() => setPaused(false)}>
              Resume examination
            </Button>
          </div>
        ) : task ? (
          <div className="mx-auto w-full max-w-4xl">
            <div
              ref={heading}
              tabIndex={-1}
              aria-label={`Question ${currentQuestion} of ${totalQuestions}: ${task.title}`}
              className="mb-6 outline-none"
            >
              <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  Question {currentQuestion} of {totalQuestions}
                </span>
                <span>
                  {answer.saving
                    ? "Saving…"
                    : answer.dirty
                      ? "Unsaved changes"
                      : "Saved"}
                </span>
                <span className="hidden sm:inline">
                  Review before submitting
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-[width] motion-reduce:transition-none"
                  style={{
                    width: `${(currentQuestion / totalQuestions) * 100}%`,
                  }}
                />
              </div>
            </div>
            <fieldset disabled={busy} className="min-w-0">
              <ExamTask
                key={task.id}
                task={task}
                questionIndex={questionIndex}
                response={
                  answer.responses[task.id] ?? {
                    taskId: task.id,
                    choices: [],
                    text: "",
                  }
                }
                onRecordingChange={setRecording}
                onChange={answer.change}
                loadAudio={(taskId) => listening({ examinationId, taskId })}
              />
            </fieldset>
            <footer className="sticky bottom-0 mt-6 flex items-center justify-between gap-3 border-t border-border bg-background/95 py-4 backdrop-blur-sm">
              <Button
                variant="ghost"
                className="h-11 gap-2"
                disabled={locked || (index === 0 && questionIndex === 0)}
                onClick={previous}
              >
                <ArrowLeft className="size-4" />
                Previous
              </Button>
              {lastTask && lastQuestion ? (
                <Button
                  className="h-11"
                  disabled={locked}
                  onClick={() => setConfirmSubmit(true)}
                >
                  Finish examination
                </Button>
              ) : (
                <Button
                  className="h-11 gap-2"
                  disabled={locked}
                  onClick={() =>
                    lastQuestion
                      ? move(index + 1)
                      : move(index, questionIndex + 1)
                  }
                >
                  Continue
                  <ArrowRight className="size-4" />
                </Button>
              )}
            </footer>
          </div>
        ) : null}
      </div>
      <AlertDialog open={confirmSubmit} onOpenChange={setConfirmSubmit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your examination?</AlertDialogTitle>
            <AlertDialogDescription>
              {unanswered
                ? `${unanswered} tasks are incomplete. A partial report won't change your level or progress. Your next check will be in 7 days.`
                : "Your result updates your level and progress, with any decrease capped at 5 points. Your next check will be in 7 days."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Review answers</AlertDialogCancel>
            <AlertDialogAction onClick={finish}>Submit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmExit} onOpenChange={setConfirmExit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave this examination?</AlertDialogTitle>
            <AlertDialogDescription>
              Your answers are saved. You can resume later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep working</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                void act(async () => {
                  setConfirmExit(false);
                  router.push("/home");
                })
              }
            >
              Leave examination
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function readStoredValue(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredValue(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable; the clock still runs for this visit.
  }
}
