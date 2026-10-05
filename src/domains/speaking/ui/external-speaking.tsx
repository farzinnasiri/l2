"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, Check, Copy, Loader2 } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { EXTERNAL_SPEAKING_RESULT_LIMIT, parseExternalSpeakingConversation } from "../external-conversation";
import { groupCaptionFragments } from "../model";
import { SpeakingHistory } from "./speaking-history";

function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "data" in error && typeof error.data === "string") return error.data;
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function ExternalSpeaking({ learningProfileId, learningActivityId, onBack, onExit }: {
  learningProfileId: Id<"learningProfiles">;
  learningActivityId?: Id<"masteryMissions">;
  onBack: () => void;
  onExit: () => void;
}) {
  const exportPrompt = useMutation(api.domains.speaking.external_interface.exportPrompt);
  const importConversation = useMutation(api.domains.speaking.external_interface.importConversation);
  const [exported, setExported] = useState<{ speakingSessionId: Id<"speakingSessions">; prompt: string } | null>(null);
  const [result, setResult] = useState("");
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<Id<"speakingSessions"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const validationError = useMemo(() => {
    if (!result.trim()) return null;
    try {
      parseExternalSpeakingConversation(result);
      return null;
    } catch (reason) {
      return errorMessage(reason);
    }
  }, [result]);
  const mounted = useRef(false);
  const savingRef = useRef(false);
  const session = useQuery(api.domains.speaking.interface.get, savedId ? { speakingSessionId: savedId } : "skip");
  const batches = useQuery(api.domains.speaking.interface.transcript, savedId ? { speakingSessionId: savedId } : "skip");

  useEffect(() => {
    let cancelled = false;
    mounted.current = true;
    void exportPrompt({ learningProfileId, learningActivityId }).then((value) => {
      if (!cancelled) setExported(value);
    }).catch((reason: unknown) => {
      if (!cancelled) setError(errorMessage(reason));
    });
    return () => { cancelled = true; mounted.current = false; };
  }, [exportPrompt, learningActivityId, learningProfileId]);

  const retryExport = async () => {
    setError(null);
    try {
      const value = await exportPrompt({ learningProfileId, learningActivityId });
      if (mounted.current) setExported(value);
    } catch (reason) {
      if (mounted.current) setError(errorMessage(reason));
    }
  };

  const copyPrompt = async () => {
    if (!exported) return;
    try {
      await navigator.clipboard.writeText(exported.prompt);
      if (mounted.current) { setCopied(true); setError(null); }
    } catch {
      if (mounted.current) { setShowPrompt(true); setError("Copy isn’t available in this browser. Select the prompt below and copy it."); }
    }
  };

  const save = async () => {
    if (!exported || !result.trim() || validationError || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const value = await importConversation({ speakingSessionId: exported.speakingSessionId, result });
      if (!mounted.current) return;
      if ("error" in value) setError(value.error ?? "Could not save this conversation.");
      else setSavedId(value.speakingSessionId);
    } catch (reason) {
      if (mounted.current) setError(errorMessage(reason));
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  if (savedId) return <SpeakingHistory
    status={session?.evidenceStatus === "awarded" ? "Imported · Added to your progress" : "Imported conversation"}
    blocks={groupCaptionFragments(batches?.flatMap((batch) => batch.fragments) ?? [])}
    conclusion={session?.externalConclusion}
    onExit={onExit}
  />;

  return <main data-speaking-experience="external" className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-background px-5 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-20 sm:pt-24">
    <section className="mx-auto w-full max-w-lg">
      <Button variant="ghost" className="-ml-3 min-h-11" disabled={saving} onClick={onBack}><ArrowLeft className="size-4" /> Back</Button>
      <div className="mt-4 flex items-center gap-4">
        <L2Face expression="happy" size="companion" className="!w-14 shrink-0" />
        <h1 className="text-2xl font-semibold tracking-tight">Take L2 with you</h1>
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">Copy the prompt into ChatGPT, Gemini, Claude, or another AI with voice mode. It includes your language, level, and what you’re practising. Then start talking.</p>
      <Button className="mt-5 min-h-11 w-full rounded-full" disabled={!exported && !error} onClick={() => void (exported ? copyPrompt() : retryExport())}>
        {!exported && !error ? <Loader2 className="size-4 animate-spin" /> : copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {!exported && error ? "Try again" : copied ? "Copy prompt again" : "Copy prompt"}
      </Button>
      {exported && <details className="mt-2 text-sm" open={showPrompt} onToggle={(event) => setShowPrompt(event.currentTarget.open)}>
        <summary className="cursor-pointer py-2 text-muted-foreground">View prompt</summary>
        <Textarea aria-label="Exported voice prompt" readOnly value={exported.prompt} className="mt-2 h-48 field-sizing-fixed text-xs" onFocus={(event) => event.currentTarget.select()} />
      </details>}
      <div className="mt-7 border-t pt-6">
        <label htmlFor="external-speaking-result" className="text-base font-semibold">Bring the conversation back</label>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">When you’re done, say “I’m finished.” Leave voice mode, then ask “Give me the result in text.” Paste that result here.</p>
        <Textarea id="external-speaking-result" value={result} onChange={(event) => { setResult(event.target.value); setError(null); }} maxLength={EXTERNAL_SPEAKING_RESULT_LIMIT} placeholder="Paste your conversation result…" disabled={saving} aria-invalid={Boolean(validationError)} aria-describedby={validationError || error ? "external-speaking-error" : undefined} className="mt-4 h-40 field-sizing-fixed resize-y" />
        {(validationError || error) && <p id="external-speaking-error" role="alert" className="mt-3 text-sm text-learning-warning-foreground">{validationError ?? error}</p>}
        <Button className="mt-4 min-h-11 w-full rounded-full" disabled={!exported || !result.trim() || Boolean(validationError) || saving} onClick={() => void save()}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? "Saving…" : "Save conversation"}
        </Button>
      </div>
    </section>
  </main>;
}
