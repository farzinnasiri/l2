"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAction } from "convex/react";
import { ArrowUp, CheckCheck, Compass, Loader2, RotateCcw } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { MessageMarkdown } from "@/components/ui/message-markdown";
import { CoachMessageBubble } from "@/domains/coaching/ui/coach-message";
import {
  AdaptiveProductionDock,
} from "@/domains/coaching/ui/adaptive-production-dock";
import {
  COMPOSER_SEND_CLASS,
  COMPOSER_SURFACE_CLASS,
  ComposerLanguageCharacters,
  ComposerSendReveal,
} from "@/domains/coaching/ui/composer-parts";
import { ConversationDockPanel } from "@/domains/coaching/ui/conversation-dock";
import {
  ProductionDockAction,
  ProductionHelpEntry,
} from "@/domains/coaching/ui/production-assistance-view";
import type {
  ProductionDraftTemplate,
} from "@/domains/coaching/production-assistance";
import {
  useRoleplayCoach,
  type RoleplayCoachTool,
} from "@/domains/roleplay/client/use-roleplay-coach";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import type { L2Expression } from "@/platform/sensory/model";
import type { ReadingSelection } from "@/domains/reading/model";
import { cn } from "@/lib/utils";

type DraftSelection = { start: number; end: number };
type SituationRequest =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; content: string }
  | { status: "error"; error: string };

const EMPTY_SITUATION_REQUEST: SituationRequest = { status: "idle" };

export function RoleplayTurnDock({
  learningProfileId,
  roleplaySessionId,
  currentDraft,
  roleplayContext,
  scenarioObjective,
  phase,
  disabled,
  requestedPrompt,
  onRequestedPromptHandled,
  onBusyChange,
  expression,
  activeTemplate,
  onReplaceDraft,
  onActiveTemplateChange,
  onSendBlockedChange,
  onTextSelection,
}: {
  learningProfileId: Id<"learningProfiles">;
  roleplaySessionId: Id<"roleplaySessions">;
  currentDraft: string;
  roleplayContext?: string;
  scenarioObjective?: string;
  phase: "live" | "review";
  disabled: boolean;
  requestedPrompt?: string | null;
  onRequestedPromptHandled?: () => void;
  onBusyChange?: (busy: boolean) => void;
  expression: L2Expression;
  activeTemplate: ProductionDraftTemplate | null;
  onReplaceDraft: (text: string, selection?: DraftSelection) => void;
  onActiveTemplateChange: (template: ProductionDraftTemplate | null) => void;
  onSendBlockedChange: (blocked: boolean) => void;
  onTextSelection: (selection: ReadingSelection) => void;
}) {
  if (phase === "review") {
    return (
      <RoleplayReviewDock
        roleplaySessionId={roleplaySessionId}
        currentDraft={currentDraft}
        disabled={disabled}
        requestedPrompt={requestedPrompt}
        onRequestedPromptHandled={onRequestedPromptHandled}
        onBusyChange={onBusyChange}
        expression={expression}
      />
    );
  }

  return (
    <RoleplayLiveDock
      learningProfileId={learningProfileId}
      roleplaySessionId={roleplaySessionId}
      currentDraft={currentDraft}
      roleplayContext={roleplayContext}
      scenarioObjective={scenarioObjective}
      disabled={disabled}
      requestedPrompt={requestedPrompt}
      onRequestedPromptHandled={onRequestedPromptHandled}
      onBusyChange={onBusyChange}
      expression={expression}
      activeTemplate={activeTemplate}
      onReplaceDraft={onReplaceDraft}
      onActiveTemplateChange={onActiveTemplateChange}
      onSendBlockedChange={onSendBlockedChange}
      onTextSelection={onTextSelection}
    />
  );
}

function RoleplayLiveDock({
  learningProfileId,
  roleplaySessionId,
  currentDraft,
  roleplayContext,
  scenarioObjective,
  disabled,
  requestedPrompt,
  onRequestedPromptHandled,
  onBusyChange,
  expression,
  activeTemplate,
  onReplaceDraft,
  onActiveTemplateChange,
  onSendBlockedChange,
  onTextSelection,
}: Omit<Parameters<typeof RoleplayTurnDock>[0], "phase">) {
  const readSituation = useAction(api.domains.roleplay.actions_interface.readSituation);
  const { isSending, messages, sendPrompt } = useRoleplayCoach({
    roleplaySessionId,
    currentDraft,
    blocked: disabled,
  });
  const [situationRequests, setSituationRequests] = useState<Record<string, SituationRequest>>({});
  const [displayedSituation, setDisplayedSituation] = useState<{ context: string; key: string } | null>(null);
  const situationContextKey = JSON.stringify([roleplaySessionId, roleplayContext ?? ""]);
  const situationCacheKey = JSON.stringify([situationContextKey, currentDraft.trim()]);
  const displayedSituationKey = displayedSituation?.context === situationContextKey
    ? displayedSituation.key : situationCacheKey;
  const situationRequest = situationRequests[displayedSituationKey] ?? EMPTY_SITUATION_REQUEST;
  const situationLoading = situationRequest.status === "loading";

  useEffect(() => {
    onBusyChange?.(isSending || situationLoading);
    return () => onBusyChange?.(false);
  }, [isSending, onBusyChange, situationLoading]);

  useEffect(() => {
    if (!requestedPrompt || disabled || isSending) return;
    onRequestedPromptHandled?.();
    void sendPrompt(requestedPrompt);
  }, [disabled, isSending, onRequestedPromptHandled, requestedPrompt, sendPrompt]);

  const requestSituation = useCallback(async () => {
    setDisplayedSituation({ context: situationContextKey, key: situationCacheKey });
    const cached = situationRequests[situationCacheKey];
    if (cached?.status === "success" || cached?.status === "loading") return;
    setSituationRequests((current) => ({
      ...current,
      [situationCacheKey]: { status: "loading" },
    }));
    try {
      const content = await readSituation({
        roleplaySessionId,
        clientRequestId: crypto.randomUUID(),
        ...(currentDraft.trim() ? { currentDraft: currentDraft.trim() } : {}),
      });
      setSituationRequests((current) => ({
        ...current,
        [situationCacheKey]: { status: "success", content },
      }));
    } catch (error) {
      console.error("Failed to read roleplay situation:", error);
      setSituationRequests((current) => ({
        ...current,
        [situationCacheKey]: {
          status: "error",
          error: "L2 could not read this turn just now. Try again in a moment.",
        },
      }));
    }
  }, [currentDraft, readSituation, roleplaySessionId, situationCacheKey, situationContextKey, situationRequests]);

  const situationPanel = (
    <div aria-live="polite" className="min-h-14">
      {situationRequest.status === "loading" ? (
        <div className="flex min-h-14 items-center gap-2 text-sm font-semibold text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin text-primary" />
          L2 is reading this turn…
        </div>
      ) : situationRequest.status === "success" ? (
        <div className="text-sm leading-6 text-foreground sm:text-[15px]">
          <MessageMarkdown>{situationRequest.content}</MessageMarkdown>
        </div>
      ) : situationRequest.status === "error" ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-destructive">{situationRequest.error}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void requestSituation()}>
            Try again
          </Button>
        </div>
      ) : (
        <p className="text-sm leading-6 text-muted-foreground">
          L2 will read the full scene and point out what matters now, with a small example in the language you are practising.
        </p>
      )}
    </div>
  );

  return (
    <AdaptiveProductionDock
      learningProfileId={learningProfileId}
      surface="roleplay"
      expression={expression}
      targetLabel={scenarioObjective}
      conversationContext={roleplayContext}
      draft={currentDraft}
      isWaiting={false}
      disabled={disabled}
      activeTemplate={activeTemplate}
      onReplaceDraft={onReplaceDraft}
      onActiveTemplateChange={onActiveTemplateChange}
      onSendBlockedChange={onSendBlockedChange}
      conversationAction={{
        openRequestKey: requestedPrompt ?? null,
        panel: (
          <RoleplayCoachConversation
            disabled={disabled}
            isSending={isSending}
            messages={messages.filter((message) => !message.toolType)}
            sendPrompt={sendPrompt}
            onTextSelection={onTextSelection}
          />
        ),
      }}
      additionalAction={{
        label: "Read the situation",
        icon: Compass,
        loading: situationLoading,
        panel: situationPanel,
        onOpen: () => void requestSituation(),
      }}
    />
  );
}

function RoleplayCoachConversation({
  disabled,
  isSending,
  messages,
  sendPrompt,
  onTextSelection,
}: {
  disabled: boolean;
  isSending: boolean;
  messages: ReturnType<typeof useRoleplayCoach>["messages"];
  sendPrompt: ReturnType<typeof useRoleplayCoach>["sendPrompt"];
  onTextSelection: (selection: ReadingSelection) => void;
}) {
  const { language } = useLanguage();
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = messagesRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [messages]);

  const insertCharacter = useCallback((character: string) => {
    const textarea = inputRef.current;
    const selectionStart = textarea?.selectionStart ?? input.length;
    const selectionEnd = textarea?.selectionEnd ?? selectionStart;
    const nextValue = `${input.slice(0, selectionStart)}${character}${input.slice(selectionEnd)}`;
    const nextCaret = selectionStart + character.length;
    setInput(nextValue);
    window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextCaret, nextCaret);
    }, 0);
  }, [input]);

  const send = useCallback(async () => {
    const content = input.trim();
    if (!content || disabled || isSending) return;
    setInput("");
    const sent = await sendPrompt(content);
    if (!sent) setInput(content);
  }, [disabled, input, isSending, sendPrompt]);

  return (
    <div className="flex h-[min(36dvh,19rem)] min-h-52 flex-col gap-2.5">
      <div
        ref={messagesRef}
        className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/70 bg-card/60 px-4 py-4 text-center">
            <p className="text-sm font-bold">Ask L2 from outside the scene</p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              Ask what something means, why a phrase works, or how to approach this exact turn. L2 knows the roleplay, but the characters cannot hear this conversation.
            </p>
          </div>
        ) : messages.map((message) => {
          const isUser = message.role === "user";
          return (
            <div key={message.id} className={cn("flex", isUser ? "justify-end" : "justify-start")}>
              <CoachMessageBubble
                content={message.content}
                role={isUser ? "user" : "ai"}
                speakerLabel={isUser ? "You" : "L2"}
                isLoading={message.isLoading}
                className="max-w-[88%] px-3 py-2.5 text-sm shadow-none"
                onTextSelection={!message.isLoading ? onTextSelection : undefined}
              />
            </div>
          );
        })}
      </div>
      <div className={cn(COMPOSER_SURFACE_CLASS, "min-h-[3.5rem] shrink-0 rounded-2xl py-1")}>
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder="Ask L2 about this roleplay…"
          disabled={disabled}
          className="min-h-11 max-h-24 flex-1 resize-none self-center overflow-y-auto border-0 bg-transparent px-4 py-3 text-sm shadow-none outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-0"
        />
        <div className="mb-0.5 flex h-11 shrink-0 items-center gap-1 pr-1.5">
          <ComposerLanguageCharacters
            language={language}
            disabled={disabled || isSending}
            onInsert={insertCharacter}
          />
          <ComposerSendReveal visible={Boolean(input.trim())}>
            <Button
              type="button"
              size="icon"
              className={cn(COMPOSER_SEND_CLASS, "size-10")}
              onClick={() => void send()}
              disabled={disabled || isSending}
            >
              {isSending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-5 stroke-[2.5px]" />}
              <span className="sr-only">Send L2 message</span>
            </Button>
          </ComposerSendReveal>
        </div>
      </div>
    </div>
  );
}

function RoleplayReviewDock({
  roleplaySessionId,
  currentDraft,
  disabled,
  requestedPrompt,
  onRequestedPromptHandled,
  onBusyChange,
  expression,
}: {
  roleplaySessionId: Id<"roleplaySessions">;
  currentDraft: string;
  disabled: boolean;
  requestedPrompt?: string | null;
  onRequestedPromptHandled?: () => void;
  onBusyChange?: (busy: boolean) => void;
  expression: L2Expression;
}) {
  const [activeAction, setActiveAction] = useState<"review_summary" | "retry_plan" | null>(null);
  const { isSending, messages, sendTool, sendPrompt } = useRoleplayCoach({
    roleplaySessionId,
    currentDraft,
    blocked: disabled,
  });
  const latestCoachMessage = [...messages].reverse().find((message) => message.role === "coach");
  const actions = useMemo(() => [
    { id: "review_summary" as const, label: "Explain my review", icon: CheckCheck },
    { id: "retry_plan" as const, label: "Plan a retry", icon: RotateCcw },
  ], []);

  useEffect(() => {
    onBusyChange?.(isSending);
    return () => onBusyChange?.(false);
  }, [isSending, onBusyChange]);

  useEffect(() => {
    if (!requestedPrompt || disabled || isSending) return;
    setActiveAction("review_summary");
    onRequestedPromptHandled?.();
    void sendPrompt(requestedPrompt);
  }, [disabled, isSending, onRequestedPromptHandled, requestedPrompt, sendPrompt]);

  const handleAction = (action: "review_summary" | "retry_plan") => {
    if (disabled || isSending) return;
    if (activeAction === action) {
      setActiveAction(null);
      return;
    }
    setActiveAction(action);
    void sendTool({
      type: action,
      prompt: action === "review_summary"
        ? "Explain my review in plain language and tell me what mattered most."
        : "Help me plan the retry weak moment without writing my answer for me.",
    } satisfies RoleplayCoachTool);
  };

  return (
    <section aria-label="Roleplay review support" className="relative z-10 grid">
      <div className="order-2 grid min-h-[4.35rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border/55 px-3 py-2.5 sm:gap-3 sm:px-4">
        <ProductionHelpEntry
          expression={activeAction ? "happy" : expression}
          status="idle"
          active={false}
          disabled={disabled || isSending}
          label="Ask L2 about your review"
          labelVisible
          templateActive={false}
          onClick={() => handleAction("review_summary")}
          onEngaged={() => undefined}
        />
        <div className="col-span-2 ml-auto flex shrink-0 items-center gap-1 sm:col-auto sm:gap-1.5">
          {actions.map((action) => (
            <ProductionDockAction
              key={action.id}
              label={action.label}
              icon={action.icon}
              active={activeAction === action.id}
              recommended={false}
              loading={isSending && activeAction === action.id}
              disabled={disabled || isSending}
              onClick={() => handleAction(action.id)}
            />
          ))}
        </div>
      </div>
      <ConversationDockPanel open={activeAction !== null} rootClassName="order-1">
        {latestCoachMessage?.isLoading || isSending ? (
          <div className="flex min-h-14 items-center gap-2 text-sm font-semibold text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin text-primary" />
            L2 is reading your review…
          </div>
        ) : latestCoachMessage ? (
          <div className="text-sm leading-6 text-foreground sm:text-[15px]">
            <MessageMarkdown>{latestCoachMessage.content}</MessageMarkdown>
          </div>
        ) : null}
      </ConversationDockPanel>
    </section>
  );
}
