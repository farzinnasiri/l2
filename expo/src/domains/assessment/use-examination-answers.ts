import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { useAction, useMutation } from "convex/react";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import type { ExamResponse } from "@backend/domains/assessment/model";
import { useExaminationDrafts } from "./examination-drafts";
import { AnswerQueue } from "./answer-queue";
import { localValue } from "@/platform/storage/local-value";
import { examinationError } from "./examination-model";

export function useExaminationAnswers(examinationId: Id<"examinations">) {
  const saveResponse = useMutation(api.domains.assessment.interface.saveResponse);
  const saveRecording = useAction(api.domains.assessment.actions_interface.saveRecording);
  const { accountId, queues } = useExaminationDrafts();
  const [queue] = useState<AnswerQueue>(() => queues.get(examinationId)
    ?? new AnswerQueue(accountId ? `l2:examination-drafts:${accountId}:${examinationId}` : null, localValue));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [drafts, setDrafts] = useState<Record<string, ExamResponse>>(() => queue.snapshot());
  const [status, setStatus] = useState<"idle" | "pending" | "saving" | "saved" | "failed">("idle");
  const [error, setError] = useState("");

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    return queue.flush(async () => {
      setStatus("saving");
      setError("");
      try {
        let answer = queue.next();
        while (answer) {
          const currentAnswer = answer;
          const { taskId } = currentAnswer;
          // Keep the answer queued until the server acknowledges this version.
          // Edits while a save is in flight replace the value at the same key.
          if (currentAnswer.audioBase64 && currentAnswer.mimeType) {
            const saved = await saveRecording({
              examinationId, taskId, audioBase64: currentAnswer.audioBase64, mimeType: currentAnswer.mimeType,
              audioSeconds: currentAnswer.audioSeconds ?? 0,
            });
            setDrafts((current) => current[taskId] === currentAnswer
              ? { ...current, [taskId]: {
                ...currentAnswer, audioBase64: undefined, audioStorageId: saved.audioStorageId,
                audioUrl: saved.audioUrl ?? undefined,
              } }
              : current);
          } else {
            await saveResponse({ examinationId, taskId, choices: currentAnswer.choices, text: currentAnswer.text });
          }
          queue.acknowledge(currentAnswer);
          answer = queue.next();
        }
        setStatus("saved");
      } catch (error) {
        setStatus("failed");
        setError(queue.persistenceFailed ? "Could not save your latest answer. Keep L2 open while you retry."
          : examinationError(error, "Could not save your latest answer. Try again."));
        throw error;
      }
    });
  }, [examinationId, queue, saveRecording, saveResponse]);

  function change(answer: ExamResponse) {
    queues.set(examinationId, queue);
    queue.put(answer);
    setDrafts((current) => ({ ...current, [answer.taskId]: answer }));
    setStatus("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush().catch(() => {}), answer.audioBase64 ? 0 : 300);
  }

  useEffect(() => {
    if (queue.hasPending()) {
      queues.set(examinationId, queue);
      void flush().catch(() => {});
    }
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") void flush().catch(() => {});
    });
    return () => {
      subscription.remove();
      clearTimeout(timer.current);
    };
  }, [examinationId, flush, queue, queues]);

  const hasUnsavedAnswers = status === "saving" || queue.hasPending();
  useEffect(() => {
    if (Platform.OS !== "web" || !hasUnsavedAnswers) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedAnswers]);

  return { drafts, status, error, change, flush };
}
