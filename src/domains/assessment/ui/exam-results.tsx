"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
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
import { proficiencyDefinition } from "@/domains/learning-profile/proficiency";
import {
  type ExaminationApplication,
  type ExamResponse,
  type ExamReport,
  type PublicExamTask,
} from "../model";
import { SECTION_ICONS, sectionLabel } from "./examination-sections";

export function ExamResults({
  report,
  tasks,
  application,
  responses,
  onDone,
  onChooseLower,
  busy,
}: {
  report: ExamReport;
  tasks: PublicExamTask[];
  application: ExaminationApplication;
  responses: ExamResponse[];
  onDone: () => void;
  onChooseLower: (accept: boolean) => Promise<void>;
  busy: boolean;
}) {
  const [confirmLower, setConfirmLower] = useState(false);
  const progress = report.progression;
  const current = proficiencyDefinition(report.startingLevel);
  const applied = proficiencyDefinition(application.level);
  const lower = proficiencyDefinition(report.assessedLevel);
  const assessedTasks = report.sections.reduce((sum, section) => sum + section.assessedTasks, 0);
  const totalTasks = report.sections.reduce((sum, section) => sum + section.totalTasks, 0);
  // A composite score from a small slice of the examination overstates the
  // evidence; below half the tasks, partial results lead with coverage only.
  const showPartialScore = totalTasks > 0 && assessedTasks / totalTasks >= 0.5;
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-4 sm:space-y-6 sm:pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs text-muted-foreground">
            {new Date(report.completedAt).toLocaleDateString()}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            {report.complete ? "Your result" : "Partial result"}
          </h1>
        </div>
        {report.complete ? (
          <div className="flex items-baseline gap-2">
            <strong className="text-4xl font-semibold tabular-nums">
              {report.score ?? "—"}
            </strong>
            <span className="text-sm text-muted-foreground">/100</span>
          </div>
        ) : (
          <div className="text-right">
            <strong className="text-2xl font-semibold tabular-nums">
              {assessedTasks} of {totalTasks}
            </strong>
            <p className="text-sm text-muted-foreground">tasks assessed</p>
          </div>
        )}
      </div>
      {!report.complete && (
        <p className="text-sm text-muted-foreground">
          {showPartialScore && report.score !== null && report.score !== undefined
            ? `On the tasks you completed you scored ${report.score}/100. `
            : "There isn’t enough evidence yet for an overall score. "}
          Your level and progress stay unchanged.
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 border-y border-border py-5 sm:grid-cols-5">
        {report.sections.map((section) => {
          const Icon = SECTION_ICONS[section.section];
          const incomplete = section.assessedTasks < section.totalTasks;
          return (
            <div key={section.section}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon className="size-3.5" />
                  {sectionLabel(section.section)}
                </span>
                <strong className="text-sm tabular-nums">
                  {section.score ?? "—"}
                </strong>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary"
                  style={{ width: `${section.score ?? 0}%` }}
                />
              </div>
              {incomplete && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {section.assessedTasks}/{section.totalTasks} assessed
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="rounded-xl bg-muted/40 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">
            {application.applied ? (
              <>
                {application.level !== report.startingLevel && (
                  <>
                    {current.band}
                    <ArrowRight className="mx-2 inline size-3.5" />
                  </>
                )}
                {applied.band} · {applied.title}
              </>
            ) : (
              "Level and progress unchanged"
            )}
          </p>
          <span className="text-xs tabular-nums text-muted-foreground">
            {application.progress}%
            {application.applied &&
              application.level === report.startingLevel && (
                <>
                  {" "}
                  · {progress.progressDelta > 0 ? "+" : ""}
                  {progress.progressDelta} points
                </>
              )}
          </span>
        </div>
        {application.reason === "profile_changed" && (
          <p className="mt-2 text-xs text-muted-foreground">
            Your profile level changed during this check, so this result was not
            applied.
          </p>
        )}
        {application.lowerChoice === "pending" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="w-full text-xs text-muted-foreground">
              Prefer a gentler starting point?
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void onChooseLower(false)}
            >
              Keep {current.band}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setConfirmLower(true)}
            >
              Move to {lower.band}
            </Button>
          </div>
        )}
      </div>
      <AlertDialog open={confirmLower} onOpenChange={setConfirmLower}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move to {lower.band}?</AlertDialogTitle>
            <AlertDialogDescription>
              Your progress will start at 0% in {lower.band}. Your examination
              report stays saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void onChooseLower(true)}>
              Move to {lower.band}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <p className="text-sm leading-6 text-muted-foreground">
        {report.feedback}
      </p>
      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer text-sm font-medium">
          Strengths and next steps
        </summary>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {report.strengths.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-semibold text-muted-foreground">
                Strengths
              </h2>
              <ul className="space-y-2">
                {report.strengths.map((text) => (
                  <li key={text} className="text-sm leading-6">
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {report.priorities.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-semibold text-muted-foreground">
                Next steps
              </h2>
              <ul className="space-y-2">
                {report.priorities.map((text) => (
                  <li key={text} className="text-sm leading-6">
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>
      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer text-sm font-medium">
          Review answers
        </summary>
        <div className="mt-3 divide-y divide-border">
          {tasks.map((task) => {
            const result = report.tasks.find((item) => item.taskId === task.id);
            const response = responses.find((item) => item.taskId === task.id);
            return (
              <details key={task.id} className="py-3">
                <summary className="cursor-pointer text-sm">
                  <span className="ml-1 font-medium">{task.title}</span>
                  <span className="float-right ml-3 tabular-nums text-muted-foreground">
                    {result?.score === null || result?.score === undefined
                      ? "Not assessed"
                      : `${result.score}/100`}
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {result?.feedback}
                </p>
                {response?.text && (
                  <blockquote
                    lang="it"
                    className="mt-2 whitespace-pre-wrap border-l-2 border-border pl-3 text-sm"
                  >
                    {response.text}
                  </blockquote>
                )}
                {response &&
                  (task.kind === "choice" || task.kind === "comprehension") && (
                    <div className="mt-2 space-y-2 text-sm" lang="it">
                      {(task.kind === "comprehension"
                        ? task.questions
                        : [{ prompt: task.prompt, options: task.options }]
                      ).map((question, index) => (
                        <p key={question.prompt}>
                          <span className="text-muted-foreground">
                            {question.prompt}{" "}
                          </span>
                          {question.options[response.choices[index]] ??
                            "Unanswered"}
                        </p>
                      ))}
                    </div>
                  )}
                {response?.audioUrl && (
                  <audio
                    controls
                    src={response.audioUrl}
                    aria-label={`Your recording for ${task.title}`}
                    className="mt-3 h-10 w-full"
                  />
                )}
                {response?.listeningAudioUrl && (
                  <audio
                    controls
                    src={response.listeningAudioUrl}
                    aria-label={`Listening passage for ${task.title}`}
                    className="mt-3 h-10 w-full"
                  />
                )}
              </details>
            );
          })}
        </div>
      </details>
      <p className="text-xs text-muted-foreground">
        Next check: {new Date(progress.nextAvailableAt).toLocaleDateString()}
      </p>
      <div className="flex flex-wrap items-start justify-between gap-4 border-t border-border pt-4">
        <details className="max-w-md text-xs leading-5 text-muted-foreground">
          <summary className="cursor-pointer">About this check</summary>
          <p className="mt-2">
            Speaking measures communicated content, not pronunciation. This
            short check is not a CEFR certificate. Scores still need calibration
            against human ratings.
          </p>
        </details>
        <Button className="gap-2" disabled={busy} onClick={onDone}>
          Done
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
