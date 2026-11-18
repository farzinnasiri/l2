"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useAction } from "convex/react";
import { CornerDownRight, Lightbulb, ScanText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import type { Id } from "../../../../convex/_generated/dataModel";
import { api } from "../../../../convex/_generated/api";
import type { L2Expression } from "@/platform/sensory/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import {
  captureProductionAssistanceEvent,
  type ProductionAssistanceClientAction,
} from "@/domains/coaching/client/production-assistance-observability";
import { useProductionAssistance } from "@/domains/coaching/client/use-production-assistance";
import type {
  ProductionAssistanceIntent,
  ProductionAssistanceSurface,
  ProductionAssistanceUsage,
  ProductionDraftTemplate,
  ProductionSuggestion,
} from "@/domains/coaching/production-assistance";
import {
  appendProductionContinuation,
  extractProductionContinuation,
  productionAssistanceAutoCheckCandidate,
  productionAssistanceCheckKey,
  productionAssistanceTextKey,
  productionTemplateIsResolved,
} from "@/domains/coaching/production-assistance";
import {
  ProductionCheckPanel,
  ProductionDockAction,
  ProductionExpressionPanel,
  ProductionHelpEntry,
  ProductionSuggestionPanel,
  productionAssistanceCheckStatus,
  type ProductionAssistanceRequestState,
} from "@/domains/coaching/ui/production-assistance-view";
import { ConversationDockPanel } from "@/domains/coaching/ui/conversation-dock";
import { cn } from "@/lib/utils";

type CachedAssistance = {
  key: string;
  state: ProductionAssistanceRequestState;
};

type AssistanceCache = Partial<Record<ProductionAssistanceIntent, CachedAssistance>>;

type DraftSelection = {
  start: number;
  end: number;
};

export type ProductionDockAdditionalAction = {
  label: string;
  icon: LucideIcon;
  loading: boolean;
  disabled?: boolean;
  panel: ReactNode;
  onOpen: () => void;
  openRequestKey?: string | null;
  closeRequestKey?: string | null;
};

export type ProductionDockConversationAction = {
  panel: ReactNode;
  openRequestKey?: string | null;
};

export type ProductionDockInlineAction = {
  label: string;
  compactLabel?: string;
  icon: LucideIcon;
  disabled?: boolean;
  onClick: () => void;
};

export type ProductionDockEntryAction = {
  ariaLabel: string;
  onClick: () => void;
};

type ProductionDockPanel = ProductionAssistanceIntent | "secondary";

const EMPTY_REQUEST: ProductionAssistanceRequestState = { status: "idle", draft: "" };
function assistanceCacheKey({
  intent,
  contextKey,
  draft,
  meaning,
}: {
  intent: ProductionAssistanceIntent;
  contextKey: string;
  draft: string;
  meaning?: string;
}) {
  return JSON.stringify([
    intent,
    contextKey,
    intent === "check" ? productionAssistanceCheckKey(draft) : productionAssistanceTextKey(draft),
    intent === "express_meaning" ? productionAssistanceTextKey(meaning ?? "") : "",
  ]);
}

function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return "L2 could not help with that yet.";
  if (error.message.includes("AI_DAILY_LIMIT")) return "That’s enough AI help for today.";
  if (error.message.includes("Complete this language setup")) return "Finish setting up this language first.";
  return "L2 could not help with that yet.";
}

export function AdaptiveProductionDock({
  learningProfileId,
  surface,
  expression,
  targetLabel,
  conversationContext,
  draft,
  isWaiting,
  disabled,
  activeTemplate,
  onReplaceDraft,
  onActiveTemplateChange,
  onSendBlockedChange,
  onAssistanceUsed,
  additionalAction,
  conversationAction,
  conversationCue,
  entryAction,
  mascotMode = "assistance",
  showEntryLabel = true,
  inlineActions = [],
  showNextStepAction = true,
  showCheckAction = true,
  panelClassName,
}: {
  learningProfileId: Id<"learningProfiles">;
  surface: ProductionAssistanceSurface;
  expression: L2Expression;
  targetLabel?: string;
  conversationContext?: string;
  draft: string;
  isWaiting: boolean;
  disabled: boolean;
  activeTemplate: ProductionDraftTemplate | null;
  onReplaceDraft: (text: string, selection?: DraftSelection) => void;
  onActiveTemplateChange: (template: ProductionDraftTemplate | null) => void;
  onSendBlockedChange: (blocked: boolean) => void;
  onAssistanceUsed?: (usage: ProductionAssistanceUsage) => void;
  additionalAction?: ProductionDockAdditionalAction;
  conversationAction?: ProductionDockConversationAction;
  conversationCue?: string;
  entryAction?: ProductionDockEntryAction;
  mascotMode?: "assistance" | "display";
  showEntryLabel?: boolean;
  inlineActions?: readonly ProductionDockInlineAction[];
  showNextStepAction?: boolean;
  showCheckAction?: boolean;
  panelClassName?: string;
}) {
  const { playSound } = useSoundEffects();
  const requestAssistance = useProductionAssistance({
    learningProfileId,
    surface,
    conversationContext,
    learningTarget: targetLabel,
  });
  const transcribeAudio = useAction(api.platform.ai.interface.transcribe);
  const {
    isRecording,
    startRecording,
    stopRecording,
    cancelRecording,
    error: recordingError,
  } = useAudioRecorder();
  const [activePanel, setActivePanel] = useState<ProductionDockPanel | null>(null);
  const [requests, setRequests] = useState<Record<ProductionAssistanceIntent, ProductionAssistanceRequestState>>({
    next_step: EMPTY_REQUEST,
    check: EMPTY_REQUEST,
    express_meaning: EMPTY_REQUEST,
  });
  const [meaning, setMeaning] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [invitationVisible, setInvitationVisible] = useState(false);
  const [invitationIndex, setInvitationIndex] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const activeTemplateRef = useRef<ProductionDraftTemplate | null>(null);
  const draftRef = useRef(draft);
  const meaningRef = useRef(meaning);
  const previousMeaningKey = useRef(productionAssistanceTextKey(meaning));
  const assistanceCache = useRef<AssistanceCache>({});
  const previousDraftKey = useRef(productionAssistanceTextKey(draft));
  const previousCheckKey = useRef(productionAssistanceCheckKey(draft));
  const trustedGeneratedDraftKey = useRef("");
  const assistanceContextKey = JSON.stringify([
    learningProfileId,
    surface,
    conversationContext ?? "",
    targetLabel ?? "",
  ]);
  const previousAssistanceContextKey = useRef(assistanceContextKey);
  const requestVersions = useRef<Record<ProductionAssistanceIntent, number>>({
    next_step: 0,
    check: 0,
    express_meaning: 0,
  });
  const inFlightRequestKeys = useRef<Partial<Record<ProductionAssistanceIntent, string>>>({});
  const engagementTimerRef = useRef<number | null>(null);
  const automaticAdditionalOpenRef = useRef<string | null>(null);

  const checkRequest = requests.check;
  const busy = disabled || isWaiting || transcribing || isRecording || Boolean(additionalAction?.loading);
  const currentDraftCheckKey = productionAssistanceCheckKey(draft);
  const checkedDraftMatches = productionAssistanceCheckKey(checkRequest.draft) === currentDraftCheckKey;
  const currentCheckStatus = checkRequest.status === "loading" || checkedDraftMatches
    ? productionAssistanceCheckStatus(checkRequest)
    : "idle";
  const currentDraftAssistanceKey = productionAssistanceTextKey(draft);
  const autoCheckMinimumWordCount = surface === "scene_description" ? 2 : 3;
  const currentAutoCheckCandidate = productionAssistanceAutoCheckCandidate(draft, autoCheckMinimumWordCount);
  const currentCheckCacheKey = assistanceCacheKey({
    intent: "check",
    contextKey: assistanceContextKey,
    draft,
  });
  const nextStepAction = draft.trim()
    ? { label: "Keep me going", icon: CornerDownRight }
    : { label: "Help me start", icon: Lightbulb };

  const track = useCallback((
    action: ProductionAssistanceClientAction,
    intent: ProductionAssistanceIntent,
    properties: Record<string, string | number | boolean> = {},
  ) => {
    captureProductionAssistanceEvent({
      action,
      intent,
      surface,
      draftCharacterCount: draftRef.current.length,
      properties,
    });
  }, [surface]);

  const setRequest = useCallback((intent: ProductionAssistanceIntent, state: ProductionAssistanceRequestState) => {
    setRequests((current) => ({ ...current, [intent]: state }));
  }, []);

  const clearActiveTemplate = useCallback((
    outcome?: "completed" | "abandoned" | "replaced_by_ready" | "replaced_by_template" | "context_changed",
  ) => {
    const current = activeTemplateRef.current;
    if (current && outcome) {
      track("template_resolved", current.intent, {
        "template.outcome": outcome,
        "assistance.depth": current.assistanceDepth,
      });
    }
    activeTemplateRef.current = null;
    onActiveTemplateChange(null);
    onSendBlockedChange(false);
  }, [onActiveTemplateChange, onSendBlockedChange, track]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    activeTemplateRef.current = activeTemplate;
  }, [activeTemplate]);

  useEffect(() => {
    meaningRef.current = meaning;
    const meaningKey = productionAssistanceTextKey(meaning);
    if (previousMeaningKey.current === meaningKey) return;
    previousMeaningKey.current = meaningKey;
    requestVersions.current.express_meaning += 1;
    delete assistanceCache.current.express_meaning;
  }, [meaning]);

  const runAssistance = useCallback(async (
    intent: ProductionAssistanceIntent,
    source: "automatic" | "manual",
    statedMeaning?: string,
  ) => {
    const requestDraft = draftRef.current;
    const requestDraftKey = intent === "check"
      ? productionAssistanceCheckKey(requestDraft)
      : productionAssistanceTextKey(requestDraft);
    const requestCacheKey = assistanceCacheKey({
      intent,
      contextKey: assistanceContextKey,
      draft: requestDraft,
      meaning: statedMeaning,
    });
    const cached = assistanceCache.current[intent];
    if (cached?.key === requestCacheKey && cached.state.status === "success") {
      setRequest(intent, { ...cached.state, draft: requestDraft });
      track("cache_hit", intent, { "assistance.source": source });
      return;
    }
    if (inFlightRequestKeys.current[intent] === requestCacheKey) {
      track("request_deduplicated", intent, { "assistance.source": source });
      return;
    }
    const requestId = crypto.randomUUID();
    const version = ++requestVersions.current[intent];
    inFlightRequestKeys.current[intent] = requestCacheKey;
    setRequests((current) => ({
      ...current,
      [intent]: {
        status: "loading",
        result: current[intent].result,
        draft: current[intent].result ? current[intent].draft : requestDraft,
      },
    }));
    track("request", intent, {
      "assistance.source": source,
      "request.id": requestId,
    });

    try {
      const result = await requestAssistance({
        intent,
        draft: requestDraft,
        meaning: statedMeaning,
        requestId,
      });
      const currentDraft = draftRef.current;
      const currentDraftKey = intent === "check"
        ? productionAssistanceCheckKey(currentDraft)
        : productionAssistanceTextKey(currentDraft);
      const draftStillMatches = currentDraftKey === requestDraftKey;
      const meaningStillMatches = intent !== "express_meaning"
        || productionAssistanceTextKey(meaningRef.current)
          === productionAssistanceTextKey(statedMeaning ?? "");
      if (requestVersions.current[intent] !== version || !draftStillMatches || !meaningStillMatches) return;
      const completed = { status: "success", result, draft: currentDraft } as const;
      setRequest(intent, completed);
      assistanceCache.current[intent] = { key: requestCacheKey, state: completed };
      track("response", intent, {
        "assistance.source": source,
        "request.id": requestId,
        "result.option_count": "options" in result ? result.options.length : 0,
        "result.verdict": result.kind === "check" ? result.verdict : "none",
        "result.required_input_count": "options" in result
          ? result.options.filter((option) => option.completion === "requires_input").length
          : 0,
        "result.slot_hint_count": "options" in result
          ? result.options.reduce(
            (total, option) => total + (option.completion === "requires_input" ? option.slot.hints.length : 0),
            0,
          )
          : 0,
      });
      if (source === "manual") {
        if (result.kind === "check" && result.verdict !== "clear") {
          playSound("notification.warning");
        } else if (result.kind === "check") {
          playSound("notification.success");
        } else {
          playSound("notification.info");
        }
      }
    } catch (error) {
      if (requestVersions.current[intent] !== version) return;
      setRequests((current) => ({
        ...current,
        [intent]: {
          ...current[intent],
          status: "error",
          error: errorMessage(error),
        },
      }));
      track("failure", intent, {
        "assistance.source": source,
        "request.id": requestId,
        "error.type": error instanceof Error ? error.name : "UnknownError",
      });
    } finally {
      if (inFlightRequestKeys.current[intent] === requestCacheKey) {
        delete inFlightRequestKeys.current[intent];
      }
    }
  }, [assistanceContextKey, playSound, requestAssistance, setRequest, track]);

  useEffect(() => {
    if (!activeTemplate) {
      onSendBlockedChange(false);
      return;
    }
    if (!draft.trim()) {
      clearActiveTemplate("abandoned");
      return;
    }
    if (!draft.startsWith(activeTemplate.fixedDraft)) {
      clearActiveTemplate("abandoned");
      return;
    }
    if (productionTemplateIsResolved(activeTemplate, draft)) {
      onSendBlockedChange(false);
      return;
    }
    onSendBlockedChange(true);
  }, [activeTemplate, clearActiveTemplate, draft, onSendBlockedChange]);

  useEffect(() => () => onSendBlockedChange(false), [onSendBlockedChange]);

  useEffect(() => () => {
    if (engagementTimerRef.current) window.clearTimeout(engagementTimerRef.current);
  }, []);

  useEffect(() => {
    const contextChanged = previousAssistanceContextKey.current !== assistanceContextKey;
    const draftChanged = previousDraftKey.current !== currentDraftAssistanceKey;
    const priorKey = previousCheckKey.current;
    const checkKeyChanged = priorKey !== currentDraftCheckKey;

    if (contextChanged) {
      clearActiveTemplate("context_changed");
      trustedGeneratedDraftKey.current = "";
      assistanceCache.current = {};
      requestVersions.current.next_step += 1;
      requestVersions.current.check += 1;
      requestVersions.current.express_meaning += 1;
    } else {
      if (draftChanged) {
        delete assistanceCache.current.next_step;
        delete assistanceCache.current.express_meaning;
        requestVersions.current.next_step += 1;
        requestVersions.current.express_meaning += 1;
      }
      if (checkKeyChanged) {
        delete assistanceCache.current.check;
        requestVersions.current.check += 1;
      }
    }

    previousAssistanceContextKey.current = assistanceContextKey;
    previousDraftKey.current = currentDraftAssistanceKey;
    previousCheckKey.current = currentDraftCheckKey;

    setRequests((current) => {
      if (contextChanged) return {
        next_step: { ...EMPTY_REQUEST, draft },
        check: { ...EMPTY_REQUEST, draft },
        express_meaning: { ...EMPTY_REQUEST, draft },
      };
      // Invalidate requests and caches above, but retain the displayed guidance
      // and its original draft while the learner writes from it.
      const next = { ...current };
      for (const intent of ["next_step", "check", "express_meaning"] as const) {
        if (!(intent === "check" ? checkKeyChanged : draftChanged)) continue;
        next[intent] = current[intent].result
          ? { ...current[intent], status: "success", error: undefined }
          : { ...EMPTY_REQUEST, draft };
      }
      return next;
    });
  }, [assistanceContextKey, clearActiveTemplate, currentDraftAssistanceKey, currentDraftCheckKey, draft]);

  useEffect(() => {
    if (!currentAutoCheckCandidate
      || disabled
      || isWaiting
      || activeTemplate
      || trustedGeneratedDraftKey.current === currentDraftCheckKey
      || assistanceCache.current.check?.key === currentCheckCacheKey) return;
    const timer = window.setTimeout(() => {
      if (productionAssistanceAutoCheckCandidate(draftRef.current, autoCheckMinimumWordCount) !== currentAutoCheckCandidate) return;
      track("auto_check", "check");
      void runAssistance("check", "automatic");
    }, 2_400);
    return () => window.clearTimeout(timer);
  }, [activeTemplate, autoCheckMinimumWordCount, currentAutoCheckCandidate, currentCheckCacheKey, currentDraftCheckKey, disabled, isWaiting, runAssistance, track]);

  useEffect(() => {
    setInvitationVisible(Boolean(activeTemplate));
    if (activeTemplate) return;
    if (isWaiting) return;
    const timer = window.setTimeout(() => {
      setInvitationIndex((current) => current + 1);
      setInvitationVisible(true);
    }, draft.trim() ? 1_500 : 1_900);
    return () => window.clearTimeout(timer);
  }, [activeTemplate, draft, isWaiting]);

  useEffect(() => {
    if (recordingError) toast.error(recordingError);
  }, [recordingError]);

  useEffect(() => {
    if (!isWaiting) return;
    setActivePanel(null);
    cancelRecording();
  }, [cancelRecording, isWaiting]);

  useEffect(() => {
    if (mascotMode !== "assistance" || !conversationAction?.openRequestKey) return;
    setActivePanel("express_meaning");
  }, [conversationAction?.openRequestKey, mascotMode]);

  useEffect(() => {
    const requestKey = additionalAction?.openRequestKey;
    if (!requestKey || automaticAdditionalOpenRef.current === requestKey) return;
    automaticAdditionalOpenRef.current = requestKey;
    setActivePanel("secondary");
    additionalAction.onOpen();
  }, [additionalAction]);

  useEffect(() => {
    if (!additionalAction?.closeRequestKey) return;
    setActivePanel((current) => current === "secondary" ? null : current);
  }, [additionalAction?.closeRequestKey]);

  useEffect(() => {
    if (activePanel === "next_step" && !showNextStepAction) setActivePanel(null);
    if (activePanel === "check" && !showCheckAction) setActivePanel(null);
    if (activePanel === "express_meaning" && mascotMode !== "assistance") setActivePanel(null);
  }, [activePanel, mascotMode, showCheckAction, showNextStepAction]);

  const cue = useMemo(() => {
    if (activeTemplate) return activeTemplate.instruction;
    if (conversationCue) return conversationCue;
    if (currentCheckStatus === "issue") {
      const options = ["I found one thing.", "Want to fix one small thing?", "There’s one bit worth a look."];
      return options[invitationIndex % options.length];
    }
    if (currentCheckStatus === "clear") {
      const options = ["This looks ready.", "That works.", "I think you’ve got it."];
      return options[invitationIndex % options.length];
    }
    if (!draft.trim()) {
      const options = targetLabel
        ? [`Want help with ${targetLabel}?`, "Not sure how to start?", "Want some help?"]
        : ["Want some help?", "Not sure how to start?", "Need a little help?"];
      return options[invitationIndex % options.length];
    }
    const options = ["Stuck?", "Want another way to say it?", "Need a small nudge?"];
    return options[invitationIndex % options.length];
  }, [activeTemplate, conversationCue, currentCheckStatus, draft, invitationIndex, targetLabel]);

  const faceExpression: L2Expression = isWaiting || transcribing
    ? "thinking"
    : engaged
      ? "excited"
      : activePanel
        ? "happy"
        : expression;

  const togglePanel = useCallback((intent: ProductionAssistanceIntent) => {
    if (engagementTimerRef.current) window.clearTimeout(engagementTimerRef.current);
    setEngaged(true);
    engagementTimerRef.current = window.setTimeout(() => {
      engagementTimerRef.current = null;
      setEngaged(false);
    }, 420);
    setActivePanel((current) => {
      const next = current === intent ? null : intent;
      playSound(next ? (current ? "navigation.tab" : "overlay.expand") : "overlay.collapse");
      track(next ? "open" : "close", intent);
      return next;
    });
  }, [playSound, track]);

  const openNextStep = () => {
    if (activeTemplate) return;
    const opening = activePanel !== "next_step";
    togglePanel("next_step");
    if (opening && requests.next_step.status !== "loading") {
      void runAssistance("next_step", "manual");
    }
  };

  const openCheck = () => {
    if (activeTemplate) return;
    if (!draft.trim()) {
      setRequest("check", {
        status: "error",
        error: "Write something first.",
        draft,
      });
      if (activePanel !== "check") togglePanel("check");
      return;
    }
    const opening = activePanel !== "check";
    togglePanel("check");
    if (opening && checkRequest.status !== "loading" && (!checkedDraftMatches || checkRequest.status !== "success")) {
      void runAssistance("check", "manual");
    }
  };

  const openExpressionHelp = () => {
    if (mascotMode !== "assistance") return;
    if (entryAction) {
      entryAction.onClick();
      return;
    }
    togglePanel("express_meaning");
  };

  const openSecondary = () => {
    if (!additionalAction) return;
    const opening = activePanel !== "secondary";
    setActivePanel(opening ? "secondary" : null);
    playSound(opening ? (activePanel ? "navigation.tab" : "overlay.expand") : "overlay.collapse");
    if (opening) additionalAction.onOpen();
  };

  const requestExpressionHelp = () => {
    if (!meaning.trim()) return;
    void runAssistance("express_meaning", "manual", meaning.trim());
  };

  const handleMeaningVoice = async () => {
    if (isRecording) {
      setTranscribing(true);
      track("voice_stop", "express_meaning");
      try {
        const audio = await stopRecording();
        if (!audio) return;
        const transcription = await transcribeAudio({
          base64Audio: await convertBlobToBase64(audio),
          mimeType: audio.type,
        });
        setMeaning((current) => current.trim() ? `${current.trim()} ${transcription}` : transcription);
        track("voice_complete", "express_meaning", {
          "transcription.character_count": transcription.length,
        });
      } catch (error) {
        toast.error(errorMessage(error));
        track("voice_failure", "express_meaning");
      } finally {
        setTranscribing(false);
      }
      return;
    }

    try {
      await startRecording();
      track("voice_start", "express_meaning");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const selectSuggestion = (
    intent: "next_step" | "express_meaning",
    option: ProductionSuggestion,
  ) => {
    const normalizedContinuation = option.insertion === "append"
      ? extractProductionContinuation(draftRef.current, option.text)
      : option.text;
    playSound("interaction.confirm");
    track("select", intent, {
      "suggestion.label": option.label,
      "assistance.depth": option.assistanceDepth,
      "suggestion.completion": option.completion,
      "suggestion.insertion": option.insertion,
      "suggestion.repeated_draft_removed": normalizedContinuation !== option.text.trim(),
    });
    const fixedDraft = option.insertion === "append"
      ? appendProductionContinuation(draftRef.current, normalizedContinuation)
      : option.text.trim();
    if (option.completion === "requires_input") {
      onAssistanceUsed?.({ kind: "template", depth: "partial" });
      clearActiveTemplate("replaced_by_template");
      const nextTemplate: ProductionDraftTemplate = {
        intent,
        fixedDraft,
        prompt: option.slot.prompt,
        instruction: option.slot.instruction,
        hints: option.slot.hints ?? [],
        assistanceDepth: option.assistanceDepth,
      };
      activeTemplateRef.current = nextTemplate;
      onActiveTemplateChange(nextTemplate);
      onSendBlockedChange(true);
      onReplaceDraft(fixedDraft);
      track("template_started", intent, {
        "assistance.depth": option.assistanceDepth,
      });
    } else {
      onAssistanceUsed?.({ kind: "generated_answer", depth: "full" });
      clearActiveTemplate("replaced_by_ready");
      trustedGeneratedDraftKey.current = productionAssistanceCheckKey(fixedDraft);
      onReplaceDraft(fixedDraft);
    }
    if (intent === "express_meaning") {
      setMeaning("");
      setRequest("express_meaning", { ...EMPTY_REQUEST, draft: fixedDraft });
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setActivePanel(null);
  };

  const visiblePanel = mascotMode !== "assistance" && activePanel === "express_meaning"
    ? null
    : activePanel;

  return (
    <section aria-label="Production help" className="relative z-10 grid">
      <div className={cn(
        "order-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border/55 px-3 sm:gap-3 sm:px-4",
        activeTemplate ? "min-h-[3.5rem] py-2" : "min-h-[4.35rem] gap-y-2 py-2.5",
      )}>
        <ProductionHelpEntry
          expression={faceExpression}
          status={currentCheckStatus}
          active={!entryAction && visiblePanel === "express_meaning"}
          disabled={busy}
          interactive={mascotMode === "assistance"}
          label={cue}
          ariaLabel={entryAction?.ariaLabel}
          ariaExpanded={entryAction ? undefined : visiblePanel === "express_meaning"}
          labelVisible={mascotMode === "assistance" && showEntryLabel && !entryAction && invitationVisible && !isWaiting}
          templateActive={Boolean(activeTemplate)}
          onClick={openExpressionHelp}
          onEngaged={setEngaged}
        />

        {!activeTemplate && (inlineActions.length > 0 || showNextStepAction || showCheckAction || additionalAction) && (
          <div className="col-span-2 ml-auto flex shrink-0 items-center gap-1 sm:col-auto sm:gap-1.5">
            {inlineActions.map((action) => (
              <ProductionDockAction
                key={action.label}
                label={action.label}
                compactLabel={action.compactLabel}
                icon={action.icon}
                recommended={false}
                loading={false}
                disabled={busy || action.disabled === true}
                onClick={action.onClick}
              />
            ))}
            {showNextStepAction && (
              <ProductionDockAction
                label={nextStepAction.label}
                icon={nextStepAction.icon}
                active={activePanel === "next_step"}
                recommended={!draft.trim()}
                loading={requests.next_step.status === "loading"}
                disabled={busy}
                onClick={openNextStep}
              />
            )}
            {showCheckAction && (
              <ProductionDockAction
                label="Check my words"
                icon={ScanText}
                active={activePanel === "check"}
                recommended={currentCheckStatus === "issue"}
                loading={currentCheckStatus === "checking"}
                issue={currentCheckStatus === "issue"}
                disabled={busy}
                onClick={openCheck}
              />
            )}
            {additionalAction && (
              <ProductionDockAction
                label={additionalAction.label}
                icon={additionalAction.icon}
                active={activePanel === "secondary"}
                recommended={false}
                loading={additionalAction.loading}
                disabled={busy || additionalAction.disabled === true}
                onClick={openSecondary}
              />
            )}
          </div>
        )}
      </div>

      <ConversationDockPanel
        open={Boolean(visiblePanel && !isWaiting)}
        contentKey={visiblePanel ?? undefined}
        rootClassName="order-1"
        className={cn("pb-2.5", panelClassName)}
      >
        {activePanel === "next_step" && (
          <ProductionSuggestionPanel
            state={requests.next_step}
            onRetry={() => void runAssistance("next_step", "manual")}
            onSelect={(option) => selectSuggestion("next_step", option)}
            onEngaged={setEngaged}
          />
        )}
        {activePanel === "check" && (
          <ProductionCheckPanel
            state={requests.check}
            stale={!checkedDraftMatches}
            onRetry={() => void runAssistance("check", "manual")}
            onUse={(replacement) => {
              playSound("interaction.confirm");
              track("select_replacement", "check");
              trustedGeneratedDraftKey.current = productionAssistanceCheckKey(replacement);
              onAssistanceUsed?.({ kind: "correction", depth: "full" });
              onReplaceDraft(replacement);
              setActivePanel(null);
            }}
          />
        )}
        {visiblePanel === "express_meaning" && (conversationAction?.panel ?? (
          <ProductionExpressionPanel
            hasDraft={Boolean(draft.trim())}
            meaning={meaning}
            state={requests.express_meaning}
            recording={isRecording}
            transcribing={transcribing}
            onMeaningChange={setMeaning}
            onVoice={() => void handleMeaningVoice()}
            onRequest={requestExpressionHelp}
            onBack={() => setRequest("express_meaning", { ...EMPTY_REQUEST, draft })}
            onRetry={requestExpressionHelp}
            onSelect={(option) => selectSuggestion("express_meaning", option)}
            onEngaged={setEngaged}
          />
        ))}
        {activePanel === "secondary" && additionalAction?.panel}
      </ConversationDockPanel>
    </section>
  );
}
