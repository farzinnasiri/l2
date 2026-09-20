"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type WheelEvent,
} from "react";
import {
  useAction,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import {
  ChevronRight,
  Layers3,
  RotateCcw,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  X,
} from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LanguageCode } from "@/domains/learning-profile/languages";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
  COMPOSER_MIC_CLASS,
  COMPOSER_SEND_CLASS,
  COMPOSER_SURFACE_CLASS,
  ComposerLanguageCharacters,
  ComposerSendReveal,
} from "@/domains/coaching/ui/composer-parts";
import { CompactCoachMessage } from "@/domains/coaching/ui/compact-coach-message";
import chatStyles from "@/domains/coaching/ui/compact-coach-chat.module.css";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { PlanningDraftView } from "./planning-draft-view";
import { PlanningIdeas } from "./planning-ideas";
import { SavedPlanHistory } from "./saved-plan-history";

type Props = {
  learningProfileId: Id<"learningProfiles">;
  language: LanguageCode;
  languageLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request?: PlanningConversationRequest | null;
  onRequestHandled?: () => void;
};

export type PlanningConversationRequest = {
  key: string;
  learningProfileId: Id<"learningProfiles">;
  goalId?: string;
  commitmentId?: string;
  intent: "conversation" | "check_in" | "report" | "adjust" | "help";
};

export type PlanningCommitmentRequest = PlanningConversationRequest & {
  goalId: string;
  commitmentId: string;
  intent: "check_in" | "report" | "adjust";
};

export function PlanWithL2({
  learningProfileId,
  language,
  languageLabel,
  open,
  onOpenChange,
  request: conversationRequest,
  onRequestHandled,
}: Props) {
  const [showHistory, setShowHistory] = useState(false);
  const snapshot = useQuery(
    api.domains.learning_plan.planning_interface.get,
    open
      ? {
          learningProfileId,
          includeConversation: false,
        }
      : "skip",
  );
  const history = usePaginatedQuery(
    api.domains.learning_plan.planning_interface.conversation,
    !open || snapshot === undefined
      ? "skip"
      : {
          learningProfileId,
          conversationId: snapshot.agreement?.conversationId,
        },
    { initialNumItems: 20 },
  );
  const planHistory = useQuery(
    api.domains.learning_plan.planning_interface.planHistory,
    open && showHistory ? { learningProfileId } : "skip",
  );
  const turns = [...history.results].reverse();
  const sendTurn = useAction(
    api.domains.learning_plan.plan_with_l2_actions_interface.sendDraftTurn,
  );
  const agree = useMutation(api.domains.learning_plan.planning_interface.agree);
  const changeDate = useMutation(
    api.domains.learning_plan.planning_interface.changeDate,
  );
  const restartPlanning = useMutation(
    api.domains.learning_plan.planning_interface.restart,
  );

  const reduceMotion = useReducedMotion();
  const transcribe = useAction(api.platform.ai.interface.transcribe);
  const { profile } = useLanguage();
  const [draft, setDraft] = useState("");
  const [reportedGoalId, setReportedGoalId] = useState<string | undefined>();
  const [reportedCommitmentId, setReportedCommitmentId] = useState<
    string | undefined
  >();
  const [checkInCommitmentId, setCheckInCommitmentId] = useState<
    string | undefined
  >();
  const [savedCheckInTitle, setSavedCheckInTitle] = useState<
    string | undefined
  >();
  const [focusedCommitmentId, setFocusedCommitmentId] = useState<
    string | undefined
  >();
  const [revisingAgreedPlan, setRevisingAgreedPlan] = useState(false);
  const [openingStep, setOpeningStep] = useState<"choose" | "add">("choose");
  const [restartPending, setRestartPending] = useState(false);
  const [selectedIdeas, setSelectedIdeas] = useState<string[]>([]);
  const [customGoals, setCustomGoals] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [pendingAmbitions, setPendingAmbitions] = useState<
    string[] | undefined
  >();
  const [error, setError] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const messages = useRef<HTMLDivElement>(null);
  const latestExchange = useRef<HTMLDivElement>(null);
  const followsLatest = useRef(true);
  const chatWasOpen = useRef(false);
  const lastAutoScrolledRequest = useRef<string | null>(null);
  const [hasNewReply, setHasNewReply] = useState(false);
  const [sentRequestId, setSentRequestId] = useState<string | null>(null);
  const request = useRef<{
    content: string;
    selectedAmbitions?: string[];
    reportedGoalId?: string;
    reportedCommitmentId?: string;
    id: string;
  } | null>(null);
  const handledCommitmentRequest = useRef<string | null>(null);
  const recording = useAudioRecorder();
  const agreement = snapshot?.agreement;
  const reply = agreement?.reply;
  // A stored agreement with an empty current conversation can be left by an
  // older restart. Only a truly new planner should reopen the goal picker.
  const isNewConversation = !agreement;
  const agreed = agreement?.agreed;
  const isChoosingGoals =
    (restartPending || isNewConversation) && openingStep === "choose";
  const currentPlanIsFromThisConversation =
    (agreement?.conversationId ?? null) ===
    (snapshot?.agreedPlanConversationId ?? null);
  const showCurrentPlan =
    !agreement?.proposal &&
    Boolean(agreed) &&
    !pending &&
    !isChoosingGoals &&
    !focusedCommitmentId &&
    (currentPlanIsFromThisConversation || revisingAgreedPlan);
  const visibleTurns = restartPending ? [] : turns;
  const showPending =
    pending && !turns.some((turn) => turn.requestId === pendingRequestId);
  useEffect(() => {
    if (
      pendingRequestId &&
      history.results.some((turn) => turn.requestId === pendingRequestId)
    ) {
      setPending(null);
      setPendingRequestId(null);
    }
  }, [history.results, pendingRequestId]);
  const startingGoals = [...selectedIdeas, ...customGoals];

  useEffect(() => {
    if (
      !conversationRequest ||
      snapshot === undefined ||
      handledCommitmentRequest.current === conversationRequest.key
    ) {
      return;
    }
    if (conversationRequest.learningProfileId !== learningProfileId) return;
    handledCommitmentRequest.current = conversationRequest.key;
    setRestartPending(false);
    setShowHistory(false);
    setRevisingAgreedPlan(conversationRequest.intent === "help");
    if (conversationRequest.intent === "conversation") {
      onRequestHandled?.();
      return;
    }
    const commitment = agreed?.commitments?.find(
      (item) =>
        item.id === conversationRequest.commitmentId &&
        item.goalId === conversationRequest.goalId,
    );
    const goal = agreed?.goals.find(
      (item) => item.id === conversationRequest.goalId,
    );
    if (conversationRequest.intent === "help" && (commitment || goal)) {
      setFocusedCommitmentId(undefined);
      setCheckInCommitmentId(undefined);
      setReportedGoalId(undefined);
      setReportedCommitmentId(undefined);
      setDraft(
        `I need help with this step: ${commitment?.title ?? goal?.title}`,
      );
    } else if (commitment) {
      setFocusedCommitmentId(commitment.id);
      setCheckInCommitmentId(
        conversationRequest.intent === "adjust" ? undefined : commitment.id,
      );
      if (conversationRequest.intent === "adjust") {
        setReportedGoalId(undefined);
        setReportedCommitmentId(undefined);
        setDraft(
          `I didn’t get to this step: ${commitment.title} Help me choose a better date or a smaller step.`,
        );
      } else {
        setReportedGoalId(undefined);
        setReportedCommitmentId(undefined);
        setDraft("");
      }
    } else {
      toast.error("That step is no longer on this plan.");
    }
    onRequestHandled?.();
  }, [agreed, conversationRequest, learningProfileId, onRequestHandled, snapshot]);

  useEffect(() => {
    if (recording.error) toast.error(recording.error);
  }, [recording.error]);
  useEffect(() => {
    if (open) return;
    setRestartPending(false);
    setSelectedIdeas([]);
    setCustomGoals([]);
    setOpeningStep("choose");
    setRevisingAgreedPlan(false);
  }, [open]);
  useLayoutEffect(() => {
    if (!input.current) return;
    input.current.style.height = "0px";
    input.current.style.height = `${Math.min(input.current.scrollHeight, 160)}px`;
  }, [draft, open, openingStep]);
  useEffect(() => {
    if (
      !open ||
      showHistory ||
      checkInCommitmentId ||
      isChoosingGoals
    ) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [checkInCommitmentId, isChoosingGoals, open, showHistory]);

  const latestTurnId = visibleTurns.at(-1)?._id;
  useEffect(() => {
    if (!open) {
      chatWasOpen.current = false;
      return;
    }
    if (messages.current) {
      const justOpened = !chatWasOpen.current;
      chatWasOpen.current = true;
      if (justOpened) {
        followsLatest.current = true;
        setHasNewReply(false);
      }
      const container = messages.current;
      const newSend =
        pendingRequestId &&
        lastAutoScrolledRequest.current !== pendingRequestId;
      if (newSend) lastAutoScrolledRequest.current = pendingRequestId;
      if (!followsLatest.current && !newSend && !justOpened) {
        if (!showPending) setHasNewReply(true);
        return;
      }
      const exchange = latestExchange.current;
      const top = pending
        ? container.scrollHeight
        : exchange
          ? exchange.getBoundingClientRect().top -
            container.getBoundingClientRect().top +
            container.scrollTop
          : 0;
      container.scrollTo({
        top,
        behavior: reduceMotion || justOpened ? "instant" : "smooth",
      });
    }
  }, [
    open,
    openingStep,
    latestTurnId,
    pending,
    pendingRequestId,
    showPending,
    reduceMotion,
  ]);

  async function send(
    event?: FormEvent,
    suggestion?: string,
    selectedAmbitions?: string[],
  ) {
    event?.preventDefault();
    const answer = (suggestion ?? draft).trim();

    const content = answer;
    if (!answer || !snapshot || busy || transcribing || recording.isRecording)
      return;
    if (content.length > 4_000) {
      setError(
        "Please shorten the extra context so your goals and message fit together.",
      );
      return;
    }
    if (
      request.current?.content !== content ||
      request.current?.reportedGoalId !== reportedGoalId ||
      request.current?.reportedCommitmentId !== reportedCommitmentId
    ) {
      request.current = {
        content,
        selectedAmbitions,
        reportedGoalId,
        reportedCommitmentId,
        id: crypto.randomUUID(),
      };
    }
    setError(null);
    setOpeningStep("add");
    setBusy(true);
    setPending(content);
    setPendingRequestId(request.current.id);
    setPendingAmbitions(request.current.selectedAmbitions);
    setSentRequestId(request.current.id);
    followsLatest.current = true;
    setHasNewReply(false);
    setDraft("");
    const submittedCommitment = request.current.reportedCommitmentId
      ? agreed?.commitments?.find(
          (commitment) =>
            commitment.id === request.current?.reportedCommitmentId,
        )
      : undefined;
    try {
      let expectedRevision = agreement?.revision ?? 0;
      if (restartPending) {
        await restartPlanning({
          learningProfileId,
          expectedRevision,
        });
        expectedRevision += 1;
        setRestartPending(false);
      }
      await sendTurn({
        learningProfileId,
        content,
        expectedRevision,
        requestId: request.current.id,
        selectedAmbitions: request.current.selectedAmbitions,
        reportedGoalId: request.current.reportedGoalId,
        reportedCommitmentId: request.current.reportedCommitmentId,
      });
      request.current = null;
      setReportedGoalId(undefined);
      setReportedCommitmentId(undefined);
      setFocusedCommitmentId(undefined);
      if (submittedCommitment) {
        setSavedCheckInTitle(submittedCommitment.title);
      }
    } catch (failure) {
      setDraft((current) => current || answer);
      if (selectedAmbitions?.length) setOpeningStep("choose");
      const message =
        failure instanceof Error ? failure.message : String(failure);
      setError(
        message.includes("PLANNING_REVISION_CONFLICT")
          ? "Your plan changed in another window. Review the latest version, then send again."
          : message.includes("PLANNING_TURN_IN_PROGRESS")
            ? "L2 is still saving a reply. Wait for it to finish before trying again."
            : message.includes("AI_DAILY_LIMIT")
              ? "Planning is unavailable for today. Your saved goals and plan are still here."
              : "L2 could not save that reply. Your message is here to try again.",
      );
    } finally {
      setBusy(false);
      if (request.current) {
        setPending(null);
        setPendingRequestId(null);
      }
    }
  }

  async function accept() {
    if (!agreement || busy) return;
    setBusy(true);
    setError(null);
    try {
      await agree({ learningProfileId, expectedRevision: agreement.revision });
      toast.success("Your goals are saved.");
      onOpenChange(false);
    } catch {
      setError(
        "The plan could not be agreed. Review the latest proposal and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateDate(goalId: string, targetDate: string) {
    if (!agreement || busy) return;
    setBusy(true);
    setError(null);
    try {
      await changeDate({
        learningProfileId,
        goalId,
        targetDate,
        expectedRevision: agreement.revision,
      });
    } catch (failure) {
      const message =
        failure instanceof Error ? failure.message : String(failure);
      setError(
        message.includes("PLANNING_REVISION_CONFLICT")
          ? "Your plan changed in another window. Review the latest version, then try again."
          : message.includes("after its goal date")
            ? "That date is earlier than a step on this goal. Choose a date on or after the last step, or ask L2 to adjust the steps."
            : message.includes("calendar date")
              ? "Choose a valid calendar date."
              : "The date could not be saved. Please try again with the latest proposal.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function voice() {
    if (!recording.isRecording) {
      await recording.startRecording();
      return;
    }
    setTranscribing(true);
    try {
      const audio = await recording.stopRecording();
      if (audio) {
        const text = await transcribe({
          base64Audio: await convertBlobToBase64(audio),
          mimeType: audio.type,
        });
        setDraft((current) =>
          `${current.trim()} ${text}`.trim().slice(0, 4_000),
        );
      }
    } catch {
      toast.error("Could not transcribe that recording.");
    } finally {
      setTranscribing(false);
    }
  }

  function choose(suggestion: string) {
    if (draft.trim())
      setDraft((current) => `${current.trim()} ${suggestion}`.slice(0, 4_000));
    else void send(undefined, suggestion);
  }

  function reportCommitment(goalId: string, commitmentId?: string) {
    setCheckInCommitmentId(undefined);
    setFocusedCommitmentId(commitmentId);
    setReportedGoalId(goalId);
    setReportedCommitmentId(commitmentId);
    setShowHistory(false);
  }

  function checkInCommitment(goalId: string, commitmentId?: string) {
    setSavedCheckInTitle(undefined);
    setFocusedCommitmentId(commitmentId);
    setCheckInCommitmentId(commitmentId);
    setReportedGoalId(undefined);
    setReportedCommitmentId(undefined);
    setDraft("");
    setShowHistory(false);
  }

  function askForHelp(goalId: string, commitmentId?: string) {
    const commitment = agreed?.commitments?.find(
      (item) => item.id === commitmentId,
    );
    const goal = agreed?.goals.find((item) => item.id === goalId);
    const action = commitment?.title ?? goal?.title;
    setReportedGoalId(undefined);
    setReportedCommitmentId(undefined);
    setCheckInCommitmentId(undefined);
    setFocusedCommitmentId(undefined);
    setRevisingAgreedPlan(true);
    setDraft(
      (current) =>
        current ||
        (action
          ? `I need help with this step: ${action}`
          : "I need help with my next step."),
    );
    setShowHistory(false);
  }

  function startOver() {
    if (!agreement || busy) return;
    setRestartPending(true);
    setDraft("");
    setReportedGoalId(undefined);
    setReportedCommitmentId(undefined);
    setSelectedIdeas([]);
    setCustomGoals([]);
    setOpeningStep("choose");
    setPending(null);
    setPendingRequestId(null);
    request.current = null;
    setError(null);
    setShowHistory(false);
    setRevisingAgreedPlan(false);
  }

  if (!open) return null;

  function closeConversation() {
    if (recording.isRecording || transcribing || busy) return;
    setRestartPending(false);
    setSelectedIdeas([]);
    setCustomGoals([]);
    setOpeningStep("choose");
    setReportedGoalId(undefined);
    setReportedCommitmentId(undefined);
    setCheckInCommitmentId(undefined);
    setFocusedCommitmentId(undefined);
    setRevisingAgreedPlan(false);
    onOpenChange(false);
  }

  function forwardScrollToConversation(event: WheelEvent<HTMLElement>) {
    const conversation = messages.current;
    const target = event.target as HTMLElement;
    if (!conversation || conversation.contains(target)) return;

    const textarea = target.closest("textarea");
    if (textarea) {
      const canScrollUp = textarea.scrollTop > 0;
      const canScrollDown =
        textarea.scrollTop + textarea.clientHeight < textarea.scrollHeight;
      if (
        (event.deltaY < 0 && canScrollUp) ||
        (event.deltaY > 0 && canScrollDown)
      ) {
        return;
      }
    }

    conversation.scrollTop += event.deltaY;
  }

  return (
    <section
      aria-label="Plan with L2"
      className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden pt-24 sm:pt-20"
      onWheel={forwardScrollToConversation}
    >
      <header className="mx-auto flex w-full max-w-2xl items-center justify-end gap-3 px-4 py-3 sm:px-6">
        {showHistory ? (
          <div className="flex w-full items-center justify-between gap-3">
            <h1 className="text-sm font-semibold">Saved plans</h1>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => setShowHistory(false)}
            >
              <ChevronRight className="size-4 rotate-180" />
              Back to conversation
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => setShowHistory(true)}
              >
                <Layers3 className="size-4" />
                Saved plans
              </Button>
              {agreement && !isChoosingGoals && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label="Start a new planning conversation"
                  title="Start over"
                  disabled={busy}
                  onClick={startOver}
                >
                  <RotateCcw className="size-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label="Close planning"
                disabled={busy || transcribing || recording.isRecording}
                onClick={closeConversation}
              >
                <X className="size-4" />
              </Button>
          </div>
        )}
      </header>
      <div
        ref={messages}
        role="log"
        aria-label="Planning conversation"
        aria-live="polite"
        onScroll={(event) => {
          const node = event.currentTarget;
          followsLatest.current =
            node.scrollHeight - node.scrollTop - node.clientHeight < 96;
          if (followsLatest.current) setHasNewReply(false);
        }}
        className={cn(
          chatStyles.messages,
          "min-h-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto px-5 pt-4",
          showHistory ? "pb-32" : "pb-64",
        )}
      >
            {showHistory ? (
              <SavedPlanHistory
                plans={
                  planHistory?.length
                    ? planHistory
                    : agreed && agreement
                      ? [
                          {
                            _id: "current-plan",
                            plan: agreed,
                            activatedAt: agreement.updatedAt,
                          },
                        ]
                      : []
                }
                loading={planHistory === undefined}
              />
            ) : (
              <div className="mx-auto w-full max-w-2xl space-y-5">
                {isChoosingGoals && (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-base font-medium">
                        What would you like {languageLabel} to make possible?
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Choose any that fit, then add anything we missed. L2
                        will help you decide where to start.
                      </p>
                    </div>
                    <PlanningIdeas
                      profile={profile ?? null}
                      disabled={busy}
                      selectedIdeas={selectedIdeas}
                      customGoals={customGoals}
                      onAddCustomGoal={(goal) =>
                        setCustomGoals((current) => [...current, goal])
                      }
                      onRemoveCustomGoal={(goal) =>
                        setCustomGoals((current) =>
                          current.filter((item) => item !== goal),
                        )
                      }
                      onSelect={(idea) => {
                        const removing = selectedIdeas.includes(idea);
                        setSelectedIdeas((current) =>
                          removing
                            ? current.filter((item) => item !== idea)
                            : [...current, idea],
                        );
                        if (!removing) {
                          setCustomGoals((custom) =>
                            custom.filter(
                              (item) =>
                                item.toLocaleLowerCase() !==
                                idea.toLocaleLowerCase(),
                            ),
                          );
                        }
                      }}
                    />
                    <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
                      <p className="text-xs text-muted-foreground" role="status">
                        {startingGoals.length
                          ? `${startingGoals.length} ${startingGoals.length === 1 ? "goal" : "goals"} selected`
                          : "Choose at least one starting point"}
                      </p>
                      <Button
                        disabled={!startingGoals.length || busy}
                        onClick={() =>
                          void send(
                            undefined,
                            `I’d like to work on:\n${startingGoals.map((goal) => `• ${goal}`).join("\n")}`,
                            startingGoals,
                          )
                        }
                      >
                        Continue with L2
                        <ChevronRight className="size-4" />
                      </Button>
                    </div>
                  </>
                )}
                {history.status === "CanLoadMore" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => history.loadMore(20)}
                  >
                    Earlier messages
                  </Button>
                )}
                {[
                  ...visibleTurns.map((turn) => ({
                    id: turn.requestId,
                    content: turn.content,
                    selectedAmbitions: turn.selectedAmbitions,
                    response: turn.reply.content,
                    waiting: false,
                  })),
                  ...(showPending
                    ? [
                        {
                          id: pendingRequestId!,
                          content: pending!,
                          selectedAmbitions: pendingAmbitions,
                          response: "",
                          waiting: true,
                        },
                      ]
                    : []),
                ].map((exchange, index, all) => (
                  <div
                    key={exchange.id}
                    ref={index === all.length - 1 ? latestExchange : undefined}
                    className="space-y-2.5"
                  >
                    <PlanningLearnerMessage
                      text={exchange.content}
                      selectedAmbitions={exchange.selectedAmbitions}
                      animateEntrance={exchange.id === sentRequestId}
                    />
                    <CompactCoachMessage
                      speaker="l2"
                      text={exchange.response}
                      pending={exchange.waiting}
                      animateEntrance={exchange.id === sentRequestId}
                      className="max-w-[78%]"
                    />
                  </div>
                ))}
                {!isChoosingGoals && !busy && !showPending && reply && !agreement?.proposal && (
                  <div className="flex flex-wrap items-center gap-2 pl-1">
                    {reply.suggestions.map((suggestion) => (
                      <Button
                        key={suggestion}
                        variant="ghost"
                        size="sm"
                        className="h-auto justify-start whitespace-normal rounded-lg border border-border/70 bg-card px-3 py-2 text-left text-xs font-normal"
                        disabled={transcribing || recording.isRecording}
                        onClick={() => choose(suggestion)}
                      >
                        {suggestion}
                      </Button>
                    ))}
                    {reply.suggestions.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        Or type your own answer.
                      </span>
                    )}
                  </div>
                )}
                {!isChoosingGoals && agreement?.proposal && !pending && (
                  <PlanningDraftView
                    plan={agreement.proposal}
                    mode="proposal"
                    busy={busy || recording.isRecording || transcribing}
                    onAgree={() => void accept()}
                    onChangeDate={updateDate}
                  />
                )}
                {showCurrentPlan && agreed && (
                  <PlanningDraftView
                    plan={agreed}
                    mode="agreed"
                    busy={busy || recording.isRecording || transcribing}
                    onReport={checkInCommitment}
                    onNeedHelp={askForHelp}
                    attempts={snapshot?.attempts ?? []}
                  />
                )}
              </div>
            )}
          </div>
      {!showHistory && !isChoosingGoals && (
        <div className="pointer-events-none fixed bottom-32 left-0 right-0 z-[60] px-4">
          <div className="pointer-events-auto relative mx-auto min-w-0 max-w-3xl">
            {hasNewReply && (
              <div className="absolute -top-10 inset-x-0 flex justify-center">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    followsLatest.current = true;
                    setHasNewReply(false);
                    messages.current?.scrollTo({
                      top: messages.current.scrollHeight,
                      behavior: reduceMotion ? "instant" : "smooth",
                    });
                  }}
                >
                  Latest reply <ArrowUp className="size-3 rotate-180" />
                </Button>
              </div>
            )}
            {checkInCommitmentId && (
              <div className="mb-3 rounded-xl bg-muted/60 px-3 py-3">
                <p className="text-sm font-medium">
                  Did you get a chance to try this step?
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {
                    agreed?.commitments?.find(
                      (commitment) => commitment.id === checkInCommitmentId,
                    )?.title
                  }
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      const commitment = agreed?.commitments?.find(
                        (item) => item.id === checkInCommitmentId,
                      );
                      if (commitment) {
                        reportCommitment(commitment.goalId, commitment.id);
                        window.requestAnimationFrame(() =>
                          input.current?.focus(),
                        );
                      }
                    }}
                  >
                    Yes, I did
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const commitment = agreed?.commitments?.find(
                        (item) => item.id === checkInCommitmentId,
                      );
                      if (!commitment) return;
                      setCheckInCommitmentId(undefined);
                      setDraft(
                        `I didn’t get to this step: ${commitment.title} Help me choose a better date or a smaller step.`,
                      );
                    }}
                  >
                    Not yet · Adjust plan
                  </Button>
                </div>
              </div>
            )}
            {savedCheckInTitle && !checkInCommitmentId && !reportedGoalId && (
              <div
                role="status"
                className="mb-3 flex items-start gap-2 rounded-xl bg-primary/10 px-3 py-3 text-sm"
              >
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-medium">Check-in saved</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    {savedCheckInTitle}
                  </p>
                </div>
              </div>
            )}
            {reportedGoalId && (
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  <span className="font-medium text-foreground">
                    How did it go?
                  </span>{" "}
                  {reportedCommitmentId
                    ? agreed?.commitments?.find(
                        (commitment) => commitment.id === reportedCommitmentId,
                      )?.title
                    : agreed?.goals.find((goal) => goal.id === reportedGoalId)
                        ?.title}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setReportedGoalId(undefined);
                    setReportedCommitmentId(undefined);
                    setFocusedCommitmentId(undefined);
                  }}
                >
                  Cancel update
                </Button>
              </div>
            )}
            {error && (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {error}
              </p>
            )}
            {checkInCommitmentId ? null : (
              <>
                <form
                  onSubmit={send}
                  className={cn(
                    COMPOSER_SURFACE_CLASS,
                    chatStyles.composerSurface,
                  )}
                >
                  {recording.isRecording && recording.audioStream ? (
                    <div className="min-w-0 flex-1 px-3">
                      <LiveWaveform
                        audioStream={recording.audioStream}
                        onStop={() => void voice()}
                        onCancel={recording.cancelRecording}
                        duration={recording.duration}
                      />
                    </div>
                  ) : (
                    <textarea
                      ref={input}
                      value={draft}
                      rows={1}
                      maxLength={4_000}
                      disabled={transcribing}
                      aria-label="Message L2 about your goals"
                      placeholder={
                        reportedCommitmentId
                          ? "Tell L2 what happened…"
                          : agreed
                            ? "Talk to L2 about your goals…"
                            : "Tell me what you have in mind…"
                      }
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      className="min-h-[54px] max-h-40 min-w-0 flex-1 resize-none border-0 bg-transparent px-4 py-[15px] text-base outline-none"
                    />
                  )}
                  <div className="mb-[3px] flex h-12 shrink-0 items-center gap-1 pr-2">
                    <ComposerLanguageCharacters
                      language={language}
                      disabled={busy || transcribing || recording.isRecording}
                      onInsert={(character) => {
                        const start =
                          input.current?.selectionStart ?? draft.length;
                        const end = input.current?.selectionEnd ?? start;
                        setDraft(
                          `${draft.slice(0, start)}${character}${draft.slice(end)}`,
                        );
                        requestAnimationFrame(() => {
                          input.current?.focus({ preventScroll: true });
                          input.current?.setSelectionRange(
                            start + character.length,
                            start + character.length,
                          );
                        });
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className={COMPOSER_MIC_CLASS}
                      disabled={busy || transcribing}
                      onClick={() => void voice()}
                      aria-label={
                        recording.isRecording
                          ? "Stop recording"
                          : "Record voice"
                      }
                    >
                      {transcribing ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : recording.isRecording ? (
                        <Square className="size-4" />
                      ) : (
                        <Mic className="size-5" />
                      )}
                    </Button>
                    <ComposerSendReveal
                      visible={Boolean(draft.trim())}
                      removeFromLayoutOnExit
                    >
                      <Button
                        type="submit"
                        size="icon"
                        className={COMPOSER_SEND_CLASS}
                        disabled={busy || transcribing || recording.isRecording}
                        aria-label="Send to L2"
                      >
                        <ArrowUp className="size-6" />
                      </Button>
                    </ComposerSendReveal>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function PlanningLearnerMessage({
  text,
  selectedAmbitions,
  animateEntrance = false,
}: {
  text: string;
  selectedAmbitions?: string[];
  animateEntrance?: boolean;
}) {
  if (!selectedAmbitions || selectedAmbitions.length <= 3)
    return (
      <CompactCoachMessage
        speaker="learner"
        text={text}
        animateEntrance={animateEntrance}
        className="max-w-[72%]"
      />
    );
  return (
    <details className="ml-auto w-fit max-w-[72%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-primary-foreground">
      <summary className="cursor-pointer">
        {`${selectedAmbitions.length} things I want to work on`}{" "}
        <span className="text-xs opacity-80">Show list</span>
      </summary>
      <p className="mt-2 whitespace-pre-wrap">{text}</p>
    </details>
  );
}
