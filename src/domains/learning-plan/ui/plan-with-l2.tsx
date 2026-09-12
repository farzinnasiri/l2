"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  useAction,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import {
  ChevronRight,
  History,
  RotateCcw,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Target,
} from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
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
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { PlanningDraftView } from "./planning-draft-view";
import { PlanningIdeas } from "./planning-ideas";
import { PlanningHistory } from "./planning-history";

type Props = {
  learningProfileId: Id<"learningProfiles">;
  language: LanguageCode;
  languageLabel: string;
  launchRequest?: Id<"learningProfiles">;
  onLaunchHandled?: () => void;
  onPlanStatusChange?: (
    learningProfileId: Id<"learningProfiles">,
    hasAgreedPlan: boolean | undefined,
  ) => void;
  commitmentRequest?: PlanningCommitmentRequest | null;
  onCommitmentRequestHandled?: () => void;
};

export type PlanningCommitmentRequest = {
  key: string;
  learningProfileId: Id<"learningProfiles">;
  goalId: string;
  commitmentId: string;
  intent: "check_in" | "report" | "adjust";
};

export function PlanWithL2({
  learningProfileId,
  language,
  languageLabel,
  launchRequest,
  onLaunchHandled,
  onPlanStatusChange,
  commitmentRequest,
  onCommitmentRequestHandled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const snapshot = useQuery(api.domains.learning_plan.planning_interface.get, {
    learningProfileId,
    includeConversation: false,
  });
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
  const previousHistory = usePaginatedQuery(
    api.domains.learning_plan.planning_interface.previousConversations,
    open && showHistory ? { learningProfileId } : "skip",
    { initialNumItems: 30 },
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
  const [openingStep, setOpeningStep] = useState<"choose" | "add">("choose");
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
  const hasAgreedPlan =
    snapshot === undefined ? undefined : Boolean(snapshot.agreement?.agreed);
  const isNewConversation =
    !agreement ||
    Boolean(
      agreement.conversationId &&
      !reply?.understanding.goals.length &&
      !turns.length,
    );
  const agreed = agreement?.agreed;
  const showPending =
    pending && !turns.some((turn) => turn.requestId === pendingRequestId);
  useEffect(() => {
    onPlanStatusChange?.(learningProfileId, hasAgreedPlan);
  }, [hasAgreedPlan, learningProfileId, onPlanStatusChange]);
  useEffect(() => {
    if (launchRequest === undefined || snapshot === undefined) return;
    if (launchRequest === learningProfileId && !agreed) {
      setShowHistory(false);
      setOpen(true);
    }
    onLaunchHandled?.();
  }, [agreed, launchRequest, learningProfileId, onLaunchHandled, snapshot]);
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
      !commitmentRequest ||
      snapshot === undefined ||
      handledCommitmentRequest.current === commitmentRequest.key
    ) {
      return;
    }
    if (commitmentRequest.learningProfileId !== learningProfileId) return;
    handledCommitmentRequest.current = commitmentRequest.key;
    const commitment = agreed?.commitments?.find(
      (item) =>
        item.id === commitmentRequest.commitmentId &&
        item.goalId === commitmentRequest.goalId,
    );
    if (commitment) {
      setShowHistory(false);
      setOpen(true);
      setFocusedCommitmentId(commitment.id);
      setCheckInCommitmentId(
        commitmentRequest.intent === "adjust" ? undefined : commitment.id,
      );
      if (commitmentRequest.intent === "adjust") {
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
    onCommitmentRequestHandled?.();
  }, [agreed, commitmentRequest, learningProfileId, onCommitmentRequestHandled, snapshot]);

  useEffect(() => {
    if (recording.error) toast.error(recording.error);
  }, [recording.error]);
  useLayoutEffect(() => {
    if (!input.current) return;
    input.current.style.height = "0px";
    input.current.style.height = `${Math.min(input.current.scrollHeight, 160)}px`;
  }, [draft, open, openingStep]);

  const latestTurnId = turns.at(-1)?._id;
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
      await sendTurn({
        learningProfileId,
        content,
        expectedRevision: agreement?.revision ?? 0,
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
      setOpen(false);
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
    } catch {
      setError(
        "The date could not be saved. Please try again with the latest proposal.",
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

  function openConversation() {
    setShowHistory(false);
    setOpen(true);
  }

  function reportCommitment(goalId: string, commitmentId?: string) {
    setCheckInCommitmentId(undefined);
    setFocusedCommitmentId(commitmentId);
    setReportedGoalId(goalId);
    setReportedCommitmentId(commitmentId);
    setShowHistory(false);
    setOpen(true);
  }

  function checkInCommitment(goalId: string, commitmentId?: string) {
    setSavedCheckInTitle(undefined);
    setFocusedCommitmentId(commitmentId);
    setCheckInCommitmentId(commitmentId);
    setReportedGoalId(undefined);
    setReportedCommitmentId(undefined);
    setDraft("");
    setShowHistory(false);
    setOpen(true);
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
    setDraft(
      (current) =>
        current ||
        (action
          ? `I need help with this step: ${action}`
          : "I need help with my next step."),
    );
    setShowHistory(false);
    setOpen(true);
  }

  async function startOver() {
    if (!agreement || busy) return;
    setBusy(true);
    try {
      await restartPlanning({
        learningProfileId,
        expectedRevision: agreement.revision,
      });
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
      setOpen(true);
    } catch (failure) {
      toast.error(
        failure instanceof Error
          ? failure.message
          : "Could not start over. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {agreed ? (
        <PlanningDraftView
          plan={agreed}
          mode="home"
          busy={busy}
          onReport={checkInCommitment}
          onNeedHelp={askForHelp}
          onTalk={openConversation}
          attempts={snapshot?.attempts ?? []}
        />
      ) : (
        <section className="border-t border-border/60 px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Target className="size-4 text-primary" />
              {`What should ${languageLabel} make possible?`}
            </h2>
            <Button
              size="sm"
              disabled={!snapshot}
              onClick={() => {
                setShowHistory(false);
                setOpen(true);
              }}
            >
              {agreement ? "Continue planning" : "Plan with L2"}
            </Button>
          </div>
        </section>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!recording.isRecording && !transcribing && !busy) {
            setOpen(next);
            if (!next) {
              setReportedGoalId(undefined);
              setReportedCommitmentId(undefined);
              setCheckInCommitmentId(undefined);
              setFocusedCommitmentId(undefined);
            }
          }
        }}
      >
        <DialogContent
          overlayClassName="z-[69] bg-background/60 backdrop-blur-md"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            requestAnimationFrame(() => {
              const container = messages.current;
              const exchange = latestExchange.current;
              if (container) {
                const top = exchange
                  ? exchange.getBoundingClientRect().top -
                    container.getBoundingClientRect().top +
                    container.scrollTop
                  : 0;
                container.scrollTo({ top, behavior: "instant" });
              }
              followsLatest.current = true;
              setHasNewReply(false);
              input.current?.focus({ preventScroll: true });
            });
          }}
          className="z-[70] grid h-[min(40rem,calc(100dvh-2rem))] max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] max-w-3xl sm:max-w-3xl grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl p-0"
        >
          <DialogHeader className="border-b border-border/60 px-5 py-4 pr-14 text-left">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <L2Face
                  expression={busy ? "thinking" : "happy"}
                  size="card"
                  className="!size-10"
                />
                <DialogTitle>
                  {showHistory ? "Planning history" : "Plan with L2"}
                </DialogTitle>
              </div>
              {!showHistory && (
                <div className="mr-5 flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => setShowHistory(true)}
                  >
                    <History className="size-4" />
                    History
                  </Button>
                  {agreement && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground"
                      aria-label="Start a new planning conversation"
                      title="Start over"
                      disabled={busy}
                      onClick={() => void startOver()}
                    >
                      <RotateCcw className="size-4" />
                    </Button>
                  )}
                </div>
              )}
            </div>
            <DialogDescription className="sr-only">
              Talk through what matters to you and agree on goals and dates.
            </DialogDescription>
          </DialogHeader>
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
              "min-h-0 overflow-y-auto px-5 py-4",
            )}
          >
            {showHistory ? (
              <PlanningHistory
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
                turns={previousHistory.results}
                canLoadMore={previousHistory.status === "CanLoadMore"}
                loading={planHistory === undefined || previousHistory.status === "LoadingFirstPage" || previousHistory.status === "LoadingMore"}
                onLoadMore={() => previousHistory.loadMore(30)}
              />
            ) : (
              <div className="mx-auto w-full max-w-2xl space-y-5">
                {isNewConversation && openingStep === "choose" && (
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
                  ...turns.map((turn) => ({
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
                {!busy && !showPending && reply && !agreement?.proposal && (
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
                {agreement?.proposal && !pending && (
                  <PlanningDraftView
                    plan={agreement.proposal}
                    mode="proposal"
                    busy={busy || recording.isRecording || transcribing}
                    onAgree={() => void accept()}
                    onChangeDate={updateDate}
                  />
                )}
                {!agreement?.proposal &&
                  agreed &&
                  !pending &&
                  !focusedCommitmentId && (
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
          <div className="relative z-[2] min-w-0 bg-background px-3 pb-3 pt-3">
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
            {showHistory ? (
              <Button variant="ghost" onClick={() => setShowHistory(false)}>
                <ChevronRight className="size-4 rotate-180" />
                Back to conversation
              </Button>
            ) : checkInCommitmentId ? null : isNewConversation &&
              openingStep === "choose" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-2">
                <p className="text-xs text-muted-foreground" role="status">
                  {startingGoals.length
                    ? `${startingGoals.length} ${startingGoals.length === 1 ? "goal" : "goals"} selected`
                    : ""}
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
            ) : (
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
        </DialogContent>
      </Dialog>
    </>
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
