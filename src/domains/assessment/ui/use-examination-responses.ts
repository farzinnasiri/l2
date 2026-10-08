"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { ExamResponse } from "../model";

export function useExaminationResponses(
  examinationId: Id<"examinations">,
  initial?: ExamResponse[],
) {
  const saveResponse = useMutation(
    api.domains.assessment.interface.saveResponse,
  );
  const saveRecording = useAction(
    api.domains.assessment.actions_interface.saveRecording,
  );
  const [responses, setResponses] = useState<Record<string, ExamResponse>>({});
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(new Map<string, ExamResponse>());
  const flight = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!initial || hydrated) return;
    setResponses(
      Object.fromEntries(
        initial.map((response) => [response.taskId, response]),
      ),
    );
    setHydrated(true);
  }, [initial, hydrated]);

  const flush = useCallback((): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (flight.current) return flight.current;
    if (!pending.current.size) return Promise.resolve();
    const run = async () => {
      setSaving(true);
      setError(null);
      try {
        while (pending.current.size) {
          const response = pending.current.values().next().value!;
          pending.current.delete(response.taskId);
          try {
            if (response.audioBase64) {
              const stored = await saveRecording({
                examinationId,
                taskId: response.taskId,
                audioBase64: response.audioBase64,
                mimeType: response.mimeType ?? "audio/webm",
                audioSeconds: response.audioSeconds ?? 0,
              });
              setResponses((current) => {
                if (
                  current[response.taskId]?.audioBase64 !== response.audioBase64
                )
                  return current;
                const { audioBase64: _audio, ...saved } =
                  current[response.taskId];
                void _audio;
                return {
                  ...current,
                  [response.taskId]: {
                    ...saved,
                    audioStorageId: stored.audioStorageId,
                    audioUrl: stored.audioUrl ?? undefined,
                  },
                };
              });
            } else
              await saveResponse({
                examinationId,
                taskId: response.taskId,
                text: response.text,
                choices: response.choices,
              });
          } catch (error) {
            if (!pending.current.has(response.taskId))
              pending.current.set(response.taskId, response);
            throw error;
          }
        }
        setDirty(false);
      } catch (error) {
        setError(
          "Could not save your latest answer. Try again before continuing.",
        );
        throw error;
      } finally {
        setSaving(false);
        flight.current = null;
      }
    };
    flight.current = run();
    return flight.current;
  }, [examinationId, saveResponse, saveRecording]);

  function change(response: ExamResponse) {
    setResponses((current) => ({ ...current, [response.taskId]: response }));
    pending.current.set(response.taskId, response);
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => {
        void flush().catch(() => {});
      },
      response.audioBase64 ? 0 : 300,
    );
  }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty || saving) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return { responses, hydrated, saving, dirty, error, change, flush };
}
