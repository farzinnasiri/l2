"use client";

import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUp, AudioLines, BookOpen, Bookmark, BrainCircuit, ChevronRight, Clock3, Eye, Flag, Image as ImageIcon, Images, Languages, Loader2, MessageCircle, Mic, Plus, RotateCcw, Sparkles, Square, Volume2, VolumeX, Wrench, X } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ChatLearningActions } from "./chat-learning-actions";

import { ChatLearningProgress } from "./chat-learning-progress";
import {
    MessageScroller,
    MessageScrollerButton,
    MessageScrollerContent,
    MessageScrollerItem,
    MessageScrollerProvider,
    MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { useLanguage, LANGUAGES, type LanguageCode } from "@/domains/learning-profile/ui/language-context";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { useRoleplayPace } from "@/domains/roleplay/client/use-roleplay-pace";
import { useRoleplaySession } from "@/domains/roleplay/client/use-roleplay-session";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import type { CoachMessage, CoachMessageImage, CoachSession } from "@/domains/coaching/model";
import type { ChatMessageCardV2 } from "@/domains/vocabulary/phrase-pack";
import type { RoleplayReview, RoleplayReviewTermCandidate } from "@/domains/roleplay/model";
import { CoachMessageBubble } from "@/domains/coaching/ui/coach-message";
import { AdaptiveProductionDock } from "@/domains/coaching/ui/adaptive-production-dock";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { captureProductionAssistanceEvent } from "@/domains/coaching/client/production-assistance-observability";
import { ProductionTemplateField } from "@/domains/coaching/ui/production-template-field";
import {
    composeProductionTemplateDraft,
    productionTemplateSlotValue,
    type ProductionDraftTemplate,
} from "@/domains/coaching/production-assistance";
import { ReadingLabSessionFlow } from "@/domains/reading/ui/reading-lab-session";
import { ReadingLabDock } from "@/domains/reading/ui/reading-lab-dock";
import { RoleplayCompletedResult } from "@/domains/roleplay/ui/roleplay-completed-result";
import { RoleplayFlow } from "@/domains/roleplay/ui/roleplay-flow";
import { RoleplayTurnDock } from "@/domains/roleplay/ui/roleplay-turn-dock";
import { roleplayProductionAssistanceContext } from "@/domains/roleplay/production-assistance-context";
import { GuidedLearningFlow, GuidedLearningReviewCard, GuidedLearningSessionBanner } from "@/domains/guided-learning/ui/guided-learning-flow";
import { SceneDescriptionFlow } from "@/domains/scene-description/ui/scene-description-flow";
import { SceneDescriptionCanvas } from "@/domains/scene-description/ui/scene-description-canvas";
import { SceneDescriptionReviewCard } from "@/domains/scene-description/ui/scene-description-review";
import type { SceneDescriptionReview } from "@/domains/scene-description/model";
import { canFinishSceneDescription, SCENE_DESCRIPTION_MINIMUM_TURNS } from "@/domains/scene-description/policy";
import { RoleplaySceneCard } from "@/domains/roleplay/ui/roleplay-conversation";
import { RoleplayPaceIndicator } from "@/domains/roleplay/ui/roleplay-pace-indicator";
import { CoachActionDock } from "@/domains/coaching/ui/coach-action-dock";
import { ConversationDockSurface } from "@/domains/coaching/ui/conversation-dock";
import { useConversationScroll } from "@/domains/coaching/ui/use-conversation-scroll";
import { ReadingSelectionPopover } from "@/domains/reading/ui/selection-popover";
import { clearSelectionHighlight } from "@/domains/reading/ui/selection-highlight";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

import { useTTS } from "@/platform/audio/tts-context";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import { useAction, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import { withStableRenderKeys, coachMessageFromDoc, coachSessionFromView, shouldKeepLocalCoachMessages } from "@/domains/coaching/client/projections";
import { roleplayMessageFromDoc } from "@/domains/roleplay/client/projections";
import { SURFACE_CARD } from "@/constants/ui";
import {
    COMPOSER_MIC_CLASS,
    COMPOSER_ATTACH_CLASS,
    COMPOSER_SEND_CLASS,
    COMPOSER_SURFACE_CLASS,
    COMPOSER_EMBEDDED_SURFACE_CLASS,
    ComposerIdlePrompt,
    ComposerLanguageCharacters,
    ComposerSendReveal,
} from "@/domains/coaching/ui/composer-parts";
import { cn } from "@/lib/utils";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { calculateRoleplayPaceTargetMs } from "@/domains/roleplay/pace";
import type { LearningActivityLaunch } from "@/domains/learning-plan/model";
import { useL2ExpressionSequence } from "@/platform/sensory/l2-face/use-l2-expression-sequence";
import { triggerL2Expression } from "@/platform/sensory/expression-events";
import type { L2Expression } from "@/platform/sensory/model";
import type { ReadingSelection, SelectedReadingPassage } from "@/domains/reading/model";
import type { LearningTarget } from "@/domains/guided-learning/learning-target";
import type { GuidedLearningReview } from "@/domains/guided-learning/model";
import type { GuidedLearningAssistance } from "@/domains/guided-learning/topic";
import { customLearningTarget } from "@/domains/guided-learning/learning-target-catalog";
import { clearStoredCoachMode, clearStoredCoachSession, getStoredCoachMode, getStoredCoachSession, setStoredCoachMode, setStoredCoachSession, shouldHydrateCoachSessionMode } from "@/domains/coaching/client/session-storage";
import { FEATURES } from "@/constants/features";
import type { ConversationFocusPreview } from "@/domains/coaching/model-focus";
import { ConversationFocusBar } from "@/domains/coaching/ui/conversation-focus-bar";
import { learningActivityEntryDecision, resolveCoachLearningActivityEntry } from "@/domains/coaching/learning-activity-entry";
import { ConversationFocusPicker } from "@/domains/coaching/ui/conversation-focus-picker";
import { PhrasePackCard } from "@/domains/coaching/ui/phrase-pack-card";
import { PhrasePackGathering } from "@/domains/coaching/ui/phrase-pack-gathering";
import { ReadingReader } from "@/domains/reading/ui/reader";
import { readingFromDoc } from "@/domains/reading/client/projections";
import { LanguageGlyphBackground } from "@/components/language-glyph-background";
import { useConversationFocus } from "@/domains/coaching/client/use-conversation-focus";
import {
    finishActionFlight,
    isCoachAllowanceExhausted,
    isCoachTurnConflict,
    runWithOneTransientRetry,
    tryStartActionFlight,
} from "@/domains/coaching/client/transient-action-retry";
import {
    GENERAL_CONVERSATION_QUICK_ACTION_MESSAGES,
    GENERAL_CONVERSATION_QUICK_ACTIONS,
    SCENE_DESCRIPTION_QUICK_ACTION_MESSAGES,
    sceneDescriptionQuickActionState,
    type GeneralConversationQuickAction,
    type SceneDescriptionQuickAction,
} from "@/domains/coaching/quick-actions";
import type { CoachQuickAction } from "@/domains/coaching/model-runtime";
import { capabilityDecisionAllowed } from "@/domains/coach-access/model";
import { shouldClearStructuredSessionAfterAccessChange } from "@/domains/coaching/structured-session-access";
import { getReviewScoreBand, normalizeReviewScore, ReviewScoreGauge } from "@/domains/coaching/ui/review-score-gauge";
import { useReviewPresentationStage } from "@/domains/coaching/ui/use-review-presentation-stage";
import { useProactiveHomeInvitation } from "@/domains/l2-presence/client/use-proactive-home-invitation";
import { selectHomeCompanionExpression } from "@/domains/coaching/chat-home-model";
import { createWideEvent } from "@/platform/observability/wide-events";

import Image from "next/image";
import { firstName, useDashboardData } from "@/domains/coaching/ui/chat-home-data";
import { ChatPracticeOptions, ChatPracticeSheet, ChatProgressLink, ChatWelcome } from "./chat-welcome";
import { ChatHomeHeader } from "./chat-home-header";
import { PartnersExperience } from "@/domains/practice-partners/ui/partners-experience";
import { useHomeProgressSheet } from "./use-home-progress-sheet";
import { useCatchUpLink } from "@/domains/learning-plan/client/use-catch-up-link";
import { useConversationGoalCompletion } from "./use-conversation-goal-completion";
import { useCatchUpClock } from "@/domains/learning-plan/client/use-catch-up-clock";
import { CatchUpJourneyDialog } from "@/domains/learning-plan/ui/catch-up-journey";
import { usePlanCommitmentLink } from "./use-plan-commitment-link";
import { useComposerTypewriter } from "@/domains/coaching/use-composer-typewriter";
import welcomeStyles from "./chat-welcome.module.css";
import { homeComposerHints, latestChatSuggestions } from "../chat-suggestions";
import { useHomeChatSuggestions } from "@/domains/coaching/client/use-home-chat-suggestions";
import { ChatSuggestions } from "./chat-suggestions";
import { TriggerMorph } from "@/components/ui/trigger-morph";
import { ScheduleReviewSurface } from "@/domains/coach-access/ui/schedule-review-experience";
import { localDateContext } from "@/platform/local-date";
import { LearningPlanCompletionCelebration } from "@/domains/learning-plan/ui/learning-plan-completion-celebration";
import { SpeakingExperience } from "@/domains/speaking/ui/speaking-experience";
import {
    PlanWithL2,
    type PlanningConversationRequest,
} from "@/domains/learning-plan/ui/plan-with-l2";
import { compressConversationImage } from "@/domains/coaching/client/conversation-image-compression";
import { ConversationImageDraftTray } from "@/domains/coaching/ui/conversation-images";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

/** Gap between the bubbles of one reply as they appear. */
const REPLY_BUBBLE_STAGGER_MS = 280;

// =============================================================================
// Types
// =============================================================================

interface DisplayMessage {
    id: string;
    renderKey?: string;
    /** Delays the entrance so the bubbles of one reply arrive one after another, like texting. */
    enterDelayMs?: number;
    role: "user" | "ai";
    content: string;
    images?: CoachMessageImage[];
    isError?: boolean;
    isLoading?: boolean;
    clientTurnId?: string;
    expression?: L2Expression;
    ui?: CoachMessage["ui"];
    suggestions?: string[];
    /** True only for messages that arrived during this view, never history. */
    enter?: boolean;
}

type PendingConversationImage = {
    id: string;
    file: File;
    previewUrl: string;
    width: number;
    height: number;
    imageId?: Id<"conversationImages">;
    uploading?: boolean;
};

const chatCardSnapshot = z.object({
    items: z.array(z.object({ itemKey: z.string(), term: z.string(), translation: z.string() })).optional(),
    summary: z.string().optional(),
    report: z.string().optional(),
    situation: z.string().optional(),
    topic: z.string().optional(),
    weeklyRhythm: z.string().optional(),
    goals: z.array(z.object({ id: z.string(), title: z.string() })).optional(),
});
const chatCardResult = z.object({
    savedItemKeys: z.array(z.string()).optional(),
    route: z.string().optional(),
});
const chatCardPrimaryLabel: Record<ChatMessageCardV2["template"], string> = {
    phrase_pack: "Save all",
    plan_proposal: "Agree to plan",
    session_launch: "Open session",
    challenge_card: "Join Challenge",
    attempt_receipt: "Save attempt",
};

function parseChatCardJson<T>(schema: z.ZodType<T>, json: string | undefined) {
    if (!json) return undefined;
    try {
        const value = schema.safeParse(JSON.parse(json));
        return value.success ? value.data : undefined;
    } catch {
        return undefined;
    }
}

function ChatCardV2({ card, messageId, learningProfileId, onOpenRoleplay, onOpenReadingLab }: {
    card: ChatMessageCardV2;
    messageId: Id<"chatMessages">;
    learningProfileId: Id<"learningProfiles"> | null | undefined;
    onOpenRoleplay: () => void;
    onOpenReadingLab: () => void;
}) {
    const router = useRouter();
    const applyCardAction = useMutation(api.domains.coaching.interface.applyCardAction);
    const submission = useRef<{ revision: number; id: string } | null>(null);
    const [pending, setPending] = useState(false);
    const [appliedRevision, setAppliedRevision] = useState<number>();
    const snapshot = parseChatCardJson(chatCardSnapshot, card.snapshotJson);
    const result = parseChatCardJson(chatCardResult, card.lastResultJson);
    const phrases = card.template === "phrase_pack" ? snapshot?.items ?? [] : [];
    const saved = new Set(result?.savedItemKeys);
    const allSaved = phrases.length > 0 && phrases.every(({ itemKey }) => saved.has(itemKey));
    const active = card.phase === "offered" || card.phase === "ready";
    const detail = snapshot?.summary ?? snapshot?.report ?? snapshot?.situation ?? snapshot?.topic ?? snapshot?.weeklyRhythm;

    function openSession(route: string) {
        if (route === "/home?mode=roleplay") return onOpenRoleplay();
        if (route === "/home?mode=reading_lab") return onOpenReadingLab();
        if (/^\/(?:home|feed|practice|life)(?:\?|$)/u.test(route)) router.push(route);
    }

    async function apply() {
        if (!learningProfileId || pending) return;
        setPending(true);
        try {
            if (submission.current?.revision !== card.cardRevision) {
                submission.current = { revision: card.cardRevision, id: crypto.randomUUID() };
            }
            const response = await applyCardAction({
                learningProfileId, messageId, expectedCardRevision: card.cardRevision,
                action: "primary", submissionId: submission.current.id,
            });
            if (response.status !== "applied") {
                toast.error("This card has changed or is no longer available.");
                return;
            }
            setAppliedRevision(response.cardRevision);
            const route = card.template === "session_launch"
                ? parseChatCardJson(chatCardResult, response.resultJson)?.route : undefined;
            if (route) openSession(route);
        } catch {
            toast.error("Couldn’t apply this card. Try again.");
        } finally {
            setPending(false);
        }
    }

    const status = allSaved ? "Saved to Library" : {
        offered: null, ready: null, applied: "Completed", withdrawn: "Dismissed",
        working: "Preparing…", failed: "Unavailable",
    }[card.phase];

    return (
        <div className="space-y-3">
            <div>
                <p className="text-sm font-semibold break-words">{card.title}</p>
                {card.subtitle && <p className="text-xs text-muted-foreground break-words">{card.subtitle}</p>}
            </div>
            {detail && <p className="text-sm break-words">{detail}</p>}
            {card.template === "plan_proposal" && !!snapshot?.goals?.length && (
                <ul className="list-disc space-y-1 pl-5 text-sm break-words">
                    {snapshot.goals.map(({ id, title }) => <li key={id}>{title}</li>)}
                </ul>
            )}
            {phrases.length > 0 && (
                <ul className="divide-y divide-border">
                    {phrases.map(({ itemKey, term, translation }) => (
                        <li key={itemKey} className="py-2 text-sm break-words">
                            <strong>{term}</strong>
                            <p className="text-xs text-muted-foreground">{translation}</p>
                        </li>
                    ))}
                </ul>
            )}
            {status && <p role="status" className="text-xs text-muted-foreground">{status}</p>}
            {active && !allSaved && (card.template !== "phrase_pack" || phrases.length > 0) && (
                <Button type="button" size="sm" variant="outline"
                    disabled={!learningProfileId || pending || (appliedRevision ?? 0) > card.cardRevision}
                    onClick={() => void apply()}
                >
                    {pending ? "Working…" : chatCardPrimaryLabel[card.template]}
                </Button>
            )}
            {card.phase === "applied" && card.template === "session_launch" && result?.route && (
                <Button type="button" size="sm" variant="outline" onClick={() => openSession(result.route!)}>
                    Open session
                </Button>
            )}
        </div>
    );
}

type RoleplayCanvasMessage = {
    id: string;
    role: "user" | "npc" | "scene";
    speakerName?: string;
    content: string;
    translation?: string;
    sceneIndex: number;
    turnIndex: number;
    paceTargetMs?: number;
    createdAt: Date;
    isLoading?: boolean;
    isError?: boolean;
};

const COMPOSER_BOTTOM_OFFSET_PX = 128;
const MESSAGE_COMPOSER_GAP_PX = 32;

// =============================================================================
// Component
// =============================================================================

export function CoachWorkspace() {
    const reduceMotion = useReducedMotion();
    const dashboardData = useDashboardData();
    const [welcomeInteractionExpression, setWelcomeInteractionExpression] = useState<L2Expression | null>(null);
    const [dismissedInvitationId, setDismissedInvitationId] = useState<string | null>(null);
    const [proactiveStarting, setProactiveStarting] = useState(false);
    const [welcomeSurfaceActive, setWelcomeSurfaceActive] = useState(false);
    const [partnerView, setPartnerView] = useState<"overview" | null>(null);
    const [scheduleNeedsReview, setScheduleNeedsReview] = useState(false);
    const [scheduleReviewContainer, setScheduleReviewContainer] = useState<HTMLDivElement | null>(null);
    const trackedInvitationRef = useRef<string | null>(null);
    const router = useRouter();
    const openPartners = useCallback(() => setPartnerView("overview"), []);
    const searchParams = useSearchParams();
    const requestedLearningActivityId = searchParams.get("activity") as Id<"masteryMissions"> | null;
    const { commitmentRequest, openCommitment, onCommitmentRequestHandled } = usePlanCommitmentLink();
    const catchUpLink = useCatchUpLink();
    const { language, learningProfileId, profile } = useLanguage();
    const langConfig = LANGUAGES[language];
    const { user, logout } = useAuth();
    const { learningProfile, learner } = useOnboarding();
    const { playSound } = useSoundEffects();
    const { availability: coachAvailability } = useCoachAccess();
    const fullCoachAccess = coachAvailability === undefined
        || coachAvailability.accessMode === "unrestricted"
        || coachAvailability.state === "available";
    const proactiveInvitation = useProactiveHomeInvitation({
        enabled: FEATURES.PROACTIVE_HOME_INVITATIONS_ENABLED && welcomeSurfaceActive,
        learningProfileId,
        language,
        proficiencyLevel: profile?.proficiencyLevel ?? 1,
        learnerName: learner?.displayName ?? user?.displayName,
    });
    const activeProactiveInvitation = proactiveInvitation?.templateId === dismissedInvitationId
        ? null
        : proactiveInvitation;


    const welcomeSettledExpression: L2Expression = scheduleNeedsReview
        ? "thinking"
        : !fullCoachAccess
        ? "sleepy"
        : dashboardData
            ? selectHomeCompanionExpression({
                battery: dashboardData.learningPlan.languageBattery,
                todayActivity: dashboardData.todayActivity,
                daysSinceActivity: dashboardData.daysSinceActivity,
                termCount: dashboardData.termCount,
                completedPieces: dashboardData.completedPieces,
                unreadDelivered: dashboardData.unreadDelivered,
                localHour: new Date().getHours(),
            })
            : "happy";
    const sequencedWelcomeExpression = useL2ExpressionSequence({
        target: "chat-welcome",
        initialEvent: "home_arrival",
        settleExpression: welcomeSettledExpression,
    });
    const welcomeExpression = welcomeInteractionExpression
        ?? (activeProactiveInvitation ? "happy" : sequencedWelcomeExpression);
    const sceneDescriptionStartAllowed = capabilityDecisionAllowed(
        coachAvailability?.capabilities,
        "scene_description_start",
    );
    const sceneDescriptionWindowTurnAllowed = capabilityDecisionAllowed(
        coachAvailability?.capabilities,
        "scene_description_turn",
    );
    const sendCoachTurn = useAction(api.domains.coaching.actions_interface.sendTurn);
    const sendRoleplayTurn = useAction(api.domains.roleplay.actions_interface.sendRoleplayTurn);
    const sendGuidedLearningTurn = useAction(api.domains.guided_learning.actions_interface.sendTurn);
    const generateGuidedLearningReview = useAction(api.domains.guided_learning.actions_interface.generateReview);
    const generateRoleplayReview = useAction(api.domains.roleplay.actions_interface.generateReview);
    const generateSceneDescriptionReview = useAction(api.domains.scene_description.actions_interface.generateReview);
    const generateRoleplayScenario = useAction(api.domains.roleplay.actions_interface.generateScenario);
    const finishRoleplay = useMutation(api.domains.roleplay.interface.finish);
    const finishGuidedLearning = useMutation(api.domains.guided_learning.interface.finish);
    const pauseGuidedLearning = useMutation(api.domains.guided_learning.interface.pause);
    const resumeGuidedLearning = useMutation(api.domains.guided_learning.interface.resume);
    const startOverGuidedLearning = useMutation(api.domains.guided_learning.interface.startOver);
    const finishSceneDescription = useMutation(api.domains.scene_description.interface.finish);
    const retrySceneDescription = useMutation(api.domains.scene_description.interface.retry);
    const openLearningActivity = useMutation(api.domains.learning_plan.interface.openActivity);
    const startCatchUp = useMutation(api.domains.learning_plan.catch_up_interface.start);
    const createProactiveGeneral = useMutation(api.domains.coaching.interface.createProactiveGeneral);
    const generateConversationImageUploadUrl = useMutation(api.domains.coaching.conversation_images_interface.generateUploadUrl);
    const registerConversationImage = useMutation(api.domains.coaching.conversation_images_interface.register);
    const discardConversationImage = useMutation(api.domains.coaching.conversation_images_interface.discard);
    const translateCoachText = useAction(api.platform.ai.interface.translateCoachText);
    const transcribeAudio = useAction(api.platform.ai.interface.transcribe);

    // Session state
    const [session, setSession] = useState<CoachSession | null>(null);
    const [isLoadingSession, setIsLoadingSession] = useState(false);
    const [turnCount, setTurnCount] = useState(0);
    const [selectedSessionId, setSelectedSessionId] = useState<Id<"coachSessions"> | null>(null);
    const [catchUpRefreshKey, refreshCatchUp] = useState(0);
    const catchUpConversation = useQuery(api.domains.learning_plan.catch_up_interface.forConversation,
        FEATURES.CATCH_UP_JOURNEY_ENABLED && selectedSessionId ? { coachSessionId: selectedSessionId, refreshKey: catchUpRefreshKey } : "skip");
    useCatchUpClock(catchUpConversation?.nextRefreshAt, refreshCatchUp);
    const catchUpActive = catchUpConversation?.active === true;
    const goalCompletion = useConversationGoalCompletion(catchUpConversation ? {
        id: catchUpConversation._id,
        label: "Catch-up",
        status: catchUpConversation.status,
        completionMessage: catchUpConversation.ordinal === 2 ? "Second catch-up complete · Bonus earned" : "Catch-up complete",
    } : null);
    const [focusPickerOpen, setFocusPickerOpen] = useState(false);
    const [progressOpen, setProgressOpen] = useState(false);
    const [planningOpen, setPlanningOpen] = useState(false);
    const [planningStatus, setPlanningStatus] = useState<{
        profileId: Id<"learningProfiles">;
        hasPlan: boolean | undefined;
    } | null>(null);
    const handlePlanStatusChange = useCallback(
        (profileId: Id<"learningProfiles">, hasPlan: boolean | undefined) => {
            setPlanningStatus({ profileId, hasPlan });
        },
        [],
    );
    const [planningRequest, setPlanningRequest] = useState<PlanningConversationRequest | null>(null);
    const openPlanning = useCallback((request: PlanningConversationRequest) => {
        setProgressOpen(false);
        setPlanningRequest(request);
        setPlanningOpen(true);
    }, []);
    const openPlanningConversation = useCallback(() => {
        if (!learningProfileId) return;
        openPlanning({
            key: crypto.randomUUID(),
            learningProfileId,
            intent: "conversation",
        });
    }, [learningProfileId, openPlanning]);
    const activePlanningRequest = planningRequest ?? commitmentRequest;
    const handlePlanningRequestHandled = useCallback(() => {
        setPlanningRequest(null);
        if (commitmentRequest?.key === activePlanningRequest?.key) {
            onCommitmentRequestHandled();
        }
    }, [activePlanningRequest?.key, commitmentRequest?.key, onCommitmentRequestHandled]);
    const [openedFocusReadingId, setOpenedFocusReadingId] = useState<Id<"digestItems"> | null>(null);
    const focusTriggerRef = useRef<HTMLButtonElement>(null);

    // Audio recording
    const {
        isRecording,
        startRecording,
        stopRecording,
        cancelRecording,
        audioStream,
        error: recordingError,
        duration
    } = useAudioRecorder();

    const [isProcessing, setIsProcessing] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [isGeneratingGuidedLearningReview, setIsGeneratingGuidedLearningReview] = useState(false);
    const generalTurnFlightRef = useRef(false);

    // Messages
    const [messages, setMessages] = useState<DisplayMessage[]>([]);
    const [isChooserHandoffActive, setIsChooserHandoffActive] = useState(false);
    const [chatSettledExpression, setChatSettledExpression] = useState<L2Expression>("happy");
    const [optimisticRoleplayMessages, setOptimisticRoleplayMessages] = useState<RoleplayCanvasMessage[]>([]);
    const [optimisticGuidedLearningMessages, setOptimisticGuidedLearningMessages] = useState<DisplayMessage[]>([]);
    const [input, setInput] = useState("");
    const [pendingConversationImages, setPendingConversationImages] = useState<PendingConversationImage[]>([]);
    const [isPreparingConversationImages, setIsPreparingConversationImages] = useState(false);
    const [isDraggingConversationImages, setIsDraggingConversationImages] = useState(false);
    const [productionSendBlocked, setProductionSendBlocked] = useState(false);
    const [productionTemplate, setProductionTemplate] = useState<ProductionDraftTemplate | null>(null);
    const [guidedLearningAssistance, setGuidedLearningAssistance] = useState<GuidedLearningAssistance[]>([]);
    const [isReadingLabActive, setIsReadingLabActive] = useState(false);
    const [isRoleplayActive, setIsRoleplayActive] = useState(false);
    const [isGuidedLearningActive, setIsGuidedLearningActive] = useState(false);
    const [isSceneDescriptionActive, setIsSceneDescriptionActive] = useState(false);
    const [speakingOpen, setSpeakingOpen] = useState(false);
    const [speakingSessionId, setSpeakingSessionId] = useState<Id<"speakingSessions"> | null>(null);
    const [learningActivityId, setLearningActivityId] = useState<Id<"masteryMissions"> | null>(null);
    const [learningActivityLaunch, setLearningActivityLaunch] = useState<LearningActivityLaunch | null>(null);
    const [activityEntryChecked, setActivityEntryChecked] = useState(false);
    const resolvedLearningActivityIdRef = useRef<string | null>(null);
    const [isFinishingRoleplay, setIsFinishingRoleplay] = useState(false);
    const [isFinishingGuidedLearning, setIsFinishingGuidedLearning] = useState(false);
    const [isFinishingSceneDescription, setIsFinishingSceneDescription] = useState(false);
    const [isRetryingSceneDescription, setIsRetryingSceneDescription] = useState(false);
    const [isGeneratingSceneDescriptionReview, setIsGeneratingSceneDescriptionReview] = useState(false);
    const [guidedLearningFinishDialogOpen, setGuidedLearningFinishDialogOpen] = useState(false);
    const [activeRoleplaySessionId, setActiveRoleplaySessionId] = useState<Id<"roleplaySessions"> | null>(null);
    const [pendingRoleplayLearningFocus, setPendingRoleplayLearningFocus] = useState<LearningTarget | null>(null);
    const [activeGuidedLearningSessionId, setActiveGuidedLearningSessionId] = useState<Id<"guidedLearningSessions"> | null>(null);
    const [activeSceneDescriptionSessionId, setActiveSceneDescriptionSessionId] = useState<Id<"sceneDescriptionSessions"> | null>(null);
    const [pendingGuidedLearningTarget, setPendingGuidedLearningTarget] = useState<LearningTarget | null>(null);
    const [pendingCoachPrompt, setPendingCoachPrompt] = useState<string | null>(null);
    const [roleplayTextSelection, setRoleplayTextSelection] = useState<ReadingSelection | null>(null);
    const [chatTextSelection, setChatTextSelection] = useState<ReadingSelection | null>(null);
    const clearRoleplayTextSelection = useCallback(() => {
        clearSelectionHighlight();
        setRoleplayTextSelection(null);
        window.getSelection()?.removeAllRanges();
    }, []);
    const clearChatTextSelection = useCallback(() => {
        clearSelectionHighlight();
        setChatTextSelection(null);
        window.getSelection()?.removeAllRanges();
    }, []);
    const [readingDockPassage, setReadingDockPassage] = useState<SelectedReadingPassage | null>(null);
    const [quickActionsOpen, setQuickActionsOpen] = useState(true);
    const [historyOpen, setHistoryOpen] = useState(false);
    const historyTriggerRef = useRef<HTMLButtonElement>(null);
    const historyMorphAnchorRef = useRef<HTMLElement>(null);
    const [composerClearance, setComposerClearance] = useState(320);
    const [shouldResumeSessionArtifact, setShouldResumeSessionArtifact] = useState(false);
    const [hydratedModeSessionId, setHydratedModeSessionId] = useState<string | null>(null);
    const shouldResumeSessionArtifactRef = useRef(false);
    const [openedReadingLabSession, setOpenedReadingLabSession] = useState<Doc<"readingLabPieces"> | null>(null);
    const sessionProfileRef = useRef<string | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const pendingConversationImagesRef = useRef<PendingConversationImage[]>([]);
    const conversationImageTurnIdRef = useRef<string | null>(null);
    const imageDragDepthRef = useRef(0);
    const productionSlotRef = useRef<HTMLInputElement>(null);
    const previousProductionTemplateRef = useRef<ProductionDraftTemplate | null>(null);
    const composerAreaRef = useRef<HTMLDivElement>(null);
    const landingRef = useRef<HTMLDivElement>(null);
    const composerClearanceTimerRef = useRef<number | null>(null);
    const { messageViewportRef, setMessageViewport, followLatestMessagesRef, scrollMessagesToLatest, handleMessageScroll } = useConversationScroll();

    useEffect(() => {
        shouldResumeSessionArtifactRef.current = shouldResumeSessionArtifact;
    }, [shouldResumeSessionArtifact]);

    useEffect(() => {
        pendingConversationImagesRef.current = pendingConversationImages;
    }, [pendingConversationImages]);

    useEffect(() => () => {
        for (const image of pendingConversationImagesRef.current) URL.revokeObjectURL(image.previewUrl);
    }, []);

    useEffect(() => {
        if (!learningProfileId) return;
        const nextProfileId = String(learningProfileId);
        if (sessionProfileRef.current && sessionProfileRef.current !== nextProfileId) {
            clearStoredCoachSession();
            clearStoredCoachMode();
            setHydratedModeSessionId(null);
            setSelectedSessionId(null);
            setSession(null);
            setMessages([]);
            setTurnCount(0);
            setIsReadingLabActive(false);
            setIsRoleplayActive(false);
            setIsGuidedLearningActive(false);
            setIsSceneDescriptionActive(false);
            setSpeakingOpen(false);
            setSpeakingSessionId(null);
            setActiveRoleplaySessionId(null);
            setActiveGuidedLearningSessionId(null);
            setActiveSceneDescriptionSessionId(null);
            setOpenedFocusReadingId(null);
            setOpenedReadingLabSession(null);
            setLearningActivityId(null);
            setLearningActivityLaunch(null);
            resolvedLearningActivityIdRef.current = null;
            setActivityEntryChecked(false);
            setHistoryOpen(false);
            setPlanningOpen(false);
            setPlanningRequest(null);
            setShouldResumeSessionArtifact(false);
            setIsLoadingSession(false);
        }
        sessionProfileRef.current = nextProfileId;
    }, [learningProfileId]);
    const restingBetweenAppointments = !fullCoachAccess
        && turnCount === 0
        && messages.length === 0
        && !isReadingLabActive
        && !isRoleplayActive
        && !isGuidedLearningActive
        && !isSceneDescriptionActive;
    const chatFaceExpression = useL2ExpressionSequence({
        target: "main-chat",
        settleExpression: restingBetweenAppointments ? "sleepy" : chatSettledExpression,
    });

    // TTS
    const { play: playTTS, stop: stopTTS, isPlaying: isTTSPlaying, isLoading: isTTSLoading, currentText: currentTTSText } = useTTS();

    // Abort controller for cancelling requests
    const abortControllerRef = useRef<AbortController | null>(null);
    const chooserHandoffTimerRef = useRef<number | null>(null);
    const isMountedRef = useRef(true);
    const syncedMessageSessionIdRef = useRef<string | null>(null);
    const guidedReviewGenerationSessionRef = useRef<string | null>(null);
    const sceneReviewGenerationSessionRef = useRef<string | null>(null);
    const selectedSessionDoc = useQuery(
        api.domains.coaching.interface.get,
        user && selectedSessionId && learningProfileId
            ? { coachSessionId: selectedSessionId, learningProfileId }
            : "skip",
    );
    const structuredSessionStarted = Boolean(
        session?.readingLabSessionId
        || session?.roleplaySessionId
        || session?.guidedLearningSessionId
        || session?.sceneDescriptionSessionId
        || openedReadingLabSession
        || activeRoleplaySessionId
        || activeGuidedLearningSessionId
        || activeSceneDescriptionSessionId
    );
    const sceneDescriptionTurnAllowed = sceneDescriptionWindowTurnAllowed
        || (session?.mode === "scene_description" && structuredSessionStarted);

    useEffect(() => {
        if (!shouldClearStructuredSessionAfterAccessChange({
            hasAvailabilitySnapshot: Boolean(coachAvailability),
            fullCoachAccess,
            structuredSessionActive: isReadingLabActive || isRoleplayActive || isGuidedLearningActive || isSceneDescriptionActive,
            structuredSessionStarted,
        })) return;

        abortControllerRef.current?.abort();
        stopTTS();
        clearStoredCoachMode();
        clearStoredCoachSession();
        setHydratedModeSessionId(null);
        setSelectedSessionId(null);
        setSession(null);
        setMessages([]);
        setTurnCount(0);
        setIsReadingLabActive(false);
        setIsRoleplayActive(false);
        setIsGuidedLearningActive(false);
        setIsSceneDescriptionActive(false);
        setActiveRoleplaySessionId(null);
        setActiveGuidedLearningSessionId(null);
        setActiveSceneDescriptionSessionId(null);
        setOpenedReadingLabSession(null);
        setShouldResumeSessionArtifact(false);
        setIsLoadingSession(false);
    }, [
        coachAvailability,
        fullCoachAccess,
        isGuidedLearningActive,
        isReadingLabActive,
        isRoleplayActive,
        isSceneDescriptionActive,
        structuredSessionStarted,
        stopTTS,
    ]);
    useEffect(() => {
        if (!coachAvailability || !isSceneDescriptionActive || sceneDescriptionStartAllowed) return;
        if (structuredSessionStarted) return;
        setStoredCoachMode("general");
        setShouldResumeSessionArtifact(false);
        setIsSceneDescriptionActive(false);
        setActiveSceneDescriptionSessionId(null);
    }, [coachAvailability, isSceneDescriptionActive, sceneDescriptionStartAllowed, structuredSessionStarted]);
    const sessionBelongsToActiveProfile = Boolean(
        learningProfileId && session?.learningProfileId === learningProfileId,
    );
    const {
        focus: conversationFocus,
        activeFocus: activeConversationFocus,
        busy: focusMutationBusy,
        remove: removeConversationFocus,
        set: setConversationFocus,
        dismissOpening: dismissFocusedOpening,
        retryOpening: retryFocusedOpening,
    } = useConversationFocus({
        authenticated: Boolean(user),
        coachSessionId: selectedSessionId,
        belongsToActiveProfile: sessionBelongsToActiveProfile,
        coachAvailable: fullCoachAccess,
    });
    const effectiveLanguage = activeConversationFocus?.language ?? language;
    const effectiveLangConfig = LANGUAGES[effectiveLanguage];
    const openedFocusReadingDoc = useQuery(
        api.domains.reading.interface.get,
        openedFocusReadingId && learningProfileId
            ? { id: openedFocusReadingId, learningProfileId }
            : "skip",
    );
    const messageDocs = useQuery(
        api.domains.coaching.interface.listTurns,
        session && sessionBelongsToActiveProfile
            ? { coachSessionId: session.id }
            : "skip",
    );
    const sessionReadingPiece = useQuery(
        api.domains.reading.lab_interface.getForConversation,
        session?.generalConversationId && sessionBelongsToActiveProfile
            ? { generalConversationId: session.generalConversationId }
            : "skip",
    );
    const sessionRoleplay = useRoleplaySession(
        sessionBelongsToActiveProfile ? activeRoleplaySessionId : null,
    );
    const sessionRoleplayReview = sessionRoleplay
        ? (sessionRoleplay as { review?: RoleplayReview }).review
        : undefined;
    const roleplayMessageDocs = useQuery(
        api.domains.roleplay.interface.listMessages,
        activeRoleplaySessionId && sessionBelongsToActiveProfile
            ? { roleplaySessionId: activeRoleplaySessionId }
            : "skip",
    );
    const roleplayHasConfirmedReplies = roleplayMessageDocs?.some(
        (message) => message.role === "user" && Boolean(message.content.trim()),
    ) === true;
    const resumableGuidedLearningSession = useQuery(
        api.domains.guided_learning.interface.getForCoachSession,
        isGuidedLearningActive && shouldResumeSessionArtifact && session?.id && sessionBelongsToActiveProfile
            ? { coachSessionId: session.id }
            : "skip",
    );
    const guidedLearningSession = useQuery(
        api.domains.guided_learning.interface.get,
        activeGuidedLearningSessionId && sessionBelongsToActiveProfile
            ? { sessionId: activeGuidedLearningSessionId }
            : "skip",
    );
    const guidedLearningReview = guidedLearningSession
        ? (guidedLearningSession as { review?: GuidedLearningReview }).review
        : undefined;
    const guidedLearningStatus = guidedLearningSession?.status;
    const guidedLearningMessageDocs = useQuery(
        api.domains.guided_learning.interface.listMessages,
        activeGuidedLearningSessionId && sessionBelongsToActiveProfile
            ? { sessionId: activeGuidedLearningSessionId }
            : "skip",
    );
    const sceneDescriptionSession = useQuery(
        api.domains.scene_description.interface.get,
        activeSceneDescriptionSessionId && sessionBelongsToActiveProfile
            ? { sceneDescriptionSessionId: activeSceneDescriptionSessionId }
            : "skip",
    );
    const sceneDescriptionReview = sceneDescriptionSession
        ? (sceneDescriptionSession as { review?: SceneDescriptionReview }).review
        : undefined;
    const guidedReviewPresentationStage = useReviewPresentationStage(
        activeGuidedLearningSessionId ? String(activeGuidedLearningSessionId) : null,
        guidedLearningStatus && ["reviewing", "completed", "ended_incomplete"].includes(guidedLearningStatus)
            ? "completed"
            : guidedLearningStatus,
    );
    const sceneReviewPresentationStage = useReviewPresentationStage(
        activeSceneDescriptionSessionId ? String(activeSceneDescriptionSessionId) : null,
        sceneDescriptionSession?.status,
    );
    const guidedLearningMessages: DisplayMessage[] = [
        ...(guidedLearningMessageDocs ?? []).map((message) => ({
            id: message._id,
            renderKey: message._id,
            role: message.role === "user" ? "user" as const : "ai" as const,
            content: message.content,
        })),
        ...optimisticGuidedLearningMessages,
    ];
    const roleplayCanvasMessages: RoleplayCanvasMessage[] = [
        ...(roleplayMessageDocs ?? []).map(roleplayMessageFromDoc),
        ...optimisticRoleplayMessages,
    ];
    const isRoleplayConversationActive = activityEntryChecked && isRoleplayActive && Boolean(activeRoleplaySessionId);
    const isGuidedLearningConversationActive = activityEntryChecked && isGuidedLearningActive && Boolean(activeGuidedLearningSessionId);
    const lastStableRoleplayPrompt = [...roleplayCanvasMessages]
        .reverse()
        .find((message) => (message.role === "npc" || message.role === "scene") && !message.isLoading && !message.isError);
    const lastStableRoleplayPromptId = lastStableRoleplayPrompt?.id;
    const scenarioPaceTargetMs = sessionRoleplay?.scenario && lastStableRoleplayPrompt
        ? calculateRoleplayPaceTargetMs({
            baseSeconds: sessionRoleplay.scenario.turnTimeLimitSeconds,
            promptText: lastStableRoleplayPrompt.content,
            pressure: sessionRoleplay.request.pressure,
            difficulty: sessionRoleplay.request.difficulty,
        })
        : undefined;
    const {
        view: roleplayPaceView,
        capture: captureRoleplayPace,
        resume: resumeRoleplayPace,
        markTranslationUsed: markRoleplayTranslationUsed,
        setSystemWaiting: setRoleplaySystemWaiting,
    } = useRoleplayPace({
        enabled: isRoleplayConversationActive && sessionRoleplay?.status === "active",
        promptId: lastStableRoleplayPromptId,
        targetMs: lastStableRoleplayPrompt?.paceTargetMs ?? scenarioPaceTargetMs,
    });
    const sessionHistory = usePaginatedQuery(
        api.domains.coaching.interface.listHistory,
        user && historyOpen && learningProfileId ? { learningProfileId } : "skip",
        { initialNumItems: 12 },
    );
    const createSession = useMutation(api.domains.coaching.interface.createGeneral);
    const startRoleplay = useMutation(api.domains.roleplay.interface.start);

    const trackProactiveInvitation = useCallback((
        action: "shown" | "dismissed" | "superseded" | "accepted" | "accept_failed",
        source?: "dismiss_button" | "mascot_open",
    ) => {
        const event = createWideEvent("proactive_l2_invitation")
            .set("proactive_invitation.action", action)
            .set("proactive_invitation.template_id", activeProactiveInvitation?.templateId ?? proactiveInvitation?.templateId ?? "none")
            .set("surface.kind", "chat");
        if (source) event.set("proactive_invitation.disposition_source", source);
        if (learningProfileId) event.setUser(learningProfileId);
        if (action === "accept_failed") event.failure("Proactive conversation could not start");
        else event.success();
        event.emit();
    }, [activeProactiveInvitation?.templateId, learningProfileId, proactiveInvitation?.templateId]);

    useEffect(() => {
        if (!activeProactiveInvitation || trackedInvitationRef.current === activeProactiveInvitation.templateId) return;
        let timer: number | null = null;
        const show = () => {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", show);
            trackedInvitationRef.current = activeProactiveInvitation.templateId;
            trackProactiveInvitation("shown");
            playSound("notification.companion");
        };
        timer = window.setTimeout(() => {
            timer = null;
            if (document.visibilityState === "visible") show();
            else document.addEventListener("visibilitychange", show);
        }, reduceMotion ? 0 : 260);
        return () => {
            if (timer !== null) window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", show);
        };
    }, [activeProactiveInvitation, playSound, reduceMotion, trackProactiveInvitation]);

    const dismissProactiveInvitation = useCallback(() => {
        if (!activeProactiveInvitation) return;
        setDismissedInvitationId(activeProactiveInvitation.templateId);
        trackProactiveInvitation("dismissed", "dismiss_button");
    }, [activeProactiveInvitation, trackProactiveInvitation]);

    const supersedeProactiveInvitation = useCallback(() => {
        if (!activeProactiveInvitation) return;
        setDismissedInvitationId(activeProactiveInvitation.templateId);
        trackProactiveInvitation("superseded", "mascot_open");
    }, [activeProactiveInvitation, trackProactiveInvitation]);

    // ==========================================================================
    // Session Initialization
    // ==========================================================================

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            // Cancel any pending request on unmount
            abortControllerRef.current?.abort();
            if (chooserHandoffTimerRef.current) window.clearTimeout(chooserHandoffTimerRef.current);
            if (!shouldResumeSessionArtifactRef.current) clearStoredCoachMode();
        };
    }, []);

    useEffect(() => {
        if (!user?.uid) {
            setHydratedModeSessionId(null);
            setSelectedSessionId(null);
            setSession(null);
            setMessages([]);
            setIsChooserHandoffActive(false);
            setChatSettledExpression("happy");
            setTurnCount(0);
            clearStoredCoachMode();
            setShouldResumeSessionArtifact(false);
            setIsLoadingSession(false);
            return;
        }

        const cachedSessionId = getStoredCoachSession();
        if (cachedSessionId) {
            setSelectedSessionId(cachedSessionId);
        } else {
            setIsLoadingSession(false);
        }
    }, [user?.uid]);

    useEffect(() => {
        if (!user?.uid || !selectedSessionId) {
            if (user?.uid) setIsLoadingSession(false);
            return;
        }
        if (selectedSessionDoc === undefined) {
            return;
        }

        if (!selectedSessionDoc) {
            clearStoredCoachSession();
            setHydratedModeSessionId(null);
            setSelectedSessionId(null);
            setSession(null);
            setMessages([]);
            setChatSettledExpression("happy");
            setTurnCount(0);
            setIsReadingLabActive(false);
            setIsRoleplayActive(false);
            setIsGuidedLearningActive(false);
            setIsSceneDescriptionActive(false);
            setActiveRoleplaySessionId(null);
            setActiveGuidedLearningSessionId(null);
            setActiveSceneDescriptionSessionId(null);
            setOpenedReadingLabSession(null);
            setShouldResumeSessionArtifact(false);
            setIsLoadingSession(false);
            return;
        }

        const nextSession = coachSessionFromView(selectedSessionDoc);
        setSession(nextSession);
        setTurnCount(nextSession.turnCount);
        if (shouldHydrateCoachSessionMode(hydratedModeSessionId, nextSession.id)) {
            const storedMode = nextSession.mode === "general" ? getStoredCoachMode() : nextSession.mode;
            setIsReadingLabActive(storedMode === "reading_lab");
            setIsRoleplayActive(storedMode === "roleplay");
            setIsGuidedLearningActive(storedMode === "guided_learning");
            setIsSceneDescriptionActive(storedMode === "scene_description");
            if (storedMode === "roleplay" && nextSession.roleplaySessionId) {
                setActiveRoleplaySessionId(nextSession.roleplaySessionId);
            }
            if (storedMode === "scene_description" && nextSession.sceneDescriptionSessionId) {
                setActiveSceneDescriptionSessionId(nextSession.sceneDescriptionSessionId);
            }
            setShouldResumeSessionArtifact(storedMode !== "general");
            setHydratedModeSessionId(nextSession.id);
        }
        setIsLoadingSession(false);
    }, [hydratedModeSessionId, selectedSessionDoc, selectedSessionId, user?.uid]);

    const ensureSession = useCallback(async () => {
        if (session && sessionBelongsToActiveProfile) return session;
        if (!learningProfileId) return null;
        const requestedProfileId = String(learningProfileId);
        const baseSessionDoc = await createSession({ learningProfileId });
        if (sessionProfileRef.current !== requestedProfileId) return null;
        if (!baseSessionDoc) return null;
        const nextSession = coachSessionFromView(baseSessionDoc);
        setStoredCoachSession(nextSession.id);
        setHydratedModeSessionId(nextSession.id);
        setSelectedSessionId(nextSession.id);
        setSession(nextSession);
        setTurnCount(nextSession.turnCount);
        return nextSession;
    }, [createSession, learningProfileId, session, sessionBelongsToActiveProfile, setHydratedModeSessionId]);

    const openCatchUpConversation = useCallback((id: Id<"coachSessions">, requestedProfileId: Id<"learningProfiles">) => {
        if (sessionProfileRef.current !== String(requestedProfileId)) return;
        abortControllerRef.current?.abort();
        stopTTS();
        setStoredCoachMode("general");
        setStoredCoachSession(id);
        setHydratedModeSessionId(null);
        setSelectedSessionId(id);
        setSession(null);
        setMessages([]);
        setTurnCount(0);
        setIsLoadingSession(true);
        setIsReadingLabActive(false);
        setIsRoleplayActive(false);
        setIsGuidedLearningActive(false);
        setIsSceneDescriptionActive(false);
        setShouldResumeSessionArtifact(false);
        setActiveRoleplaySessionId(null);
        setActiveGuidedLearningSessionId(null);
        setActiveSceneDescriptionSessionId(null);
        setOpenedReadingLabSession(null);
        setPartnerView(null);
        setPlanningOpen(false);
        setProgressOpen(false);
        setSpeakingOpen(false);
    }, [stopTTS]);

    const startProactiveConversation = useCallback(async () => {
        if (!learningProfileId || !activeProactiveInvitation || proactiveStarting) return;
        setProactiveStarting(true);
        try {
            const sessionView = await createProactiveGeneral({
                learningProfileId,
                templateId: activeProactiveInvitation.templateId,
            });
            const nextSession = coachSessionFromView(sessionView);
            trackProactiveInvitation("accepted");
            setDismissedInvitationId(activeProactiveInvitation.templateId);
            syncedMessageSessionIdRef.current = null;
            setStoredCoachSession(nextSession.id);
            setStoredCoachMode("general");
            setHydratedModeSessionId(nextSession.id);
            setSelectedSessionId(nextSession.id);
            setSession(nextSession);
            setMessages([]);
            setTurnCount(nextSession.turnCount);
            setShouldResumeSessionArtifact(false);
            setIsChooserHandoffActive(false);
            setChatSettledExpression("happy");
            setIsReadingLabActive(false);
            setIsRoleplayActive(false);
            setIsGuidedLearningActive(false);
            setIsSceneDescriptionActive(false);
            setActiveRoleplaySessionId(null);
            setActiveGuidedLearningSessionId(null);
            setActiveSceneDescriptionSessionId(null);
            setOpenedReadingLabSession(null);
            setHistoryOpen(false);
            setIsLoadingSession(false);
        } catch (error) {
            console.error("Failed to start proactive conversation:", error);
            trackProactiveInvitation("accept_failed");
            toast.error("Could not start that conversation. Try again.");
        } finally {
            if (isMountedRef.current) setProactiveStarting(false);
        }
    }, [activeProactiveInvitation, createProactiveGeneral, learningProfileId, proactiveStarting, setHydratedModeSessionId, trackProactiveInvitation]);

    const clearLearningActivityEntry = useCallback(() => {
        setLearningActivityId(null);
        setLearningActivityLaunch(null);
        resolvedLearningActivityIdRef.current = requestedLearningActivityId;
        setActivityEntryChecked(true);

        const url = new URL(window.location.href);
        if (!url.searchParams.has("activity")) return;
        url.searchParams.delete("activity");
        router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
    }, [requestedLearningActivityId, router]);

    const handleOpenSpeaking = useCallback(() => {
        abortControllerRef.current?.abort();
        stopTTS();
        if (isRecording) cancelRecording();
        setSpeakingSessionId(null);
        setSpeakingOpen(true);
        setHistoryOpen(false);
    }, [cancelRecording, isRecording, stopTTS]);

    const handleExitSpeaking = useCallback(() => {
        setSpeakingOpen(false);
        setSpeakingSessionId(null);
        if (learningActivityLaunch?.kind === "speaking") clearLearningActivityEntry();
        window.requestAnimationFrame(() => textareaRef.current?.focus());
    }, [clearLearningActivityEntry, learningActivityLaunch?.kind]);

    useEffect(() => {
        if (!messageDocs || !session) return;
        const currentSessionId = session.id;
        const isDifferentSession = syncedMessageSessionIdRef.current !== currentSessionId;
        const existingMessages = messageDocs.map(coachMessageFromDoc);
        const nextMessages = existingMessages.map((m: CoachMessage) => ({
            id: m.id,
            renderKey: m.id,
            role: m.role === 'user' ? 'user' as const : 'ai' as const,
            content: m.content,
            images: m.images,
            expression: m.expression,
            ui: m.ui,
            suggestions: m.suggestions,
            clientTurnId: m.clientTurnId,
        }));
        const lastExpression = [...existingMessages].reverse().find((message) => message.role === "assistant" && message.expression)?.expression;
        if (lastExpression) setChatSettledExpression(lastExpression);
        setMessages((prev) => {
            if (shouldKeepLocalCoachMessages(prev, nextMessages, isDifferentSession)) {
                return prev;
            }
            const isSame =
                nextMessages.length === prev.length &&
                nextMessages.every((message, index) => (
                    message.id === prev[index]?.id &&
                    message.role === prev[index]?.role &&
                    message.content === prev[index]?.content
                    && message.images === prev[index]?.images
                    && message.ui === prev[index]?.ui
                    && message.suggestions === prev[index]?.suggestions
                ));
            if (isSame) return prev;
            const keyed = withStableRenderKeys(isDifferentSession ? [] : prev, nextMessages);
            const prevByKey = new Map(prev.map((message) => [message.renderKey ?? message.id, message]));
            const freshCount = keyed.filter((message) => !prevByKey.has(message.renderKey ?? message.id)).length;
            // A turn adds a few messages; a history load or new session adds many.
            const animateFresh = !isDifferentSession && prev.length > 0 && freshCount <= 3;
            let freshIndex = 0;
            return keyed.map((message) => {
                const before = prevByKey.get(message.renderKey ?? message.id);
                if (before) return before.enter ? { ...message, enter: true, enterDelayMs: before.enterDelayMs } : message;
                if (!animateFresh) return message;
                // The reply's first bubble replaces the typing bubble in place; later ones follow it.
                freshIndex += 1;
                return { ...message, enter: true, enterDelayMs: message.role === "ai" ? freshIndex * REPLY_BUBBLE_STAGGER_MS : 0 };
            });
        });
        syncedMessageSessionIdRef.current = currentSessionId;
    }, [messageDocs, session]);

    useEffect(() => {
        setOptimisticRoleplayMessages([]);
        setPendingCoachPrompt(null);
        clearRoleplayTextSelection();
    }, [activeRoleplaySessionId, clearRoleplayTextSelection]);

    useEffect(() => {
        setOptimisticGuidedLearningMessages([]);
        clearChatTextSelection();
    }, [activeGuidedLearningSessionId, clearChatTextSelection]);

    const roleplayResumeState = sessionRoleplay === undefined
        ? "loading"
        : sessionRoleplay?._id ?? null;

    useEffect(() => {
        if (!shouldResumeSessionArtifact || !session?.id || getStoredCoachMode() !== "roleplay") return;
        if (roleplayResumeState === "loading") return;
        if (!roleplayResumeState) {
            setIsRoleplayActive(false);
            setActiveRoleplaySessionId(null);
            setStoredCoachMode("general");
            setShouldResumeSessionArtifact(false);
            return;
        }
        setIsRoleplayActive(true);
        setIsReadingLabActive(false);
        setIsGuidedLearningActive(false);
        setActiveGuidedLearningSessionId(null);
        setOpenedReadingLabSession(null);
        setActiveRoleplaySessionId(roleplayResumeState);
    }, [roleplayResumeState, session?.id, shouldResumeSessionArtifact]);

    useEffect(() => {
        if (!shouldResumeSessionArtifact || !session?.id || getStoredCoachMode() !== "guided_learning") return;
        if (resumableGuidedLearningSession === undefined) return;
        if (!resumableGuidedLearningSession || resumableGuidedLearningSession.status === "failed") {
            setIsGuidedLearningActive(false);
            setActiveGuidedLearningSessionId(null);
            setStoredCoachMode("general");
            setShouldResumeSessionArtifact(false);
            return;
        }
        setIsGuidedLearningActive(true);
        setIsReadingLabActive(false);
        setIsRoleplayActive(false);
        setActiveRoleplaySessionId(null);
        setActiveGuidedLearningSessionId(resumableGuidedLearningSession._id);
    }, [resumableGuidedLearningSession, session?.id, shouldResumeSessionArtifact]);

    useEffect(() => {
        if (isReadingLabActive && sessionReadingPiece?.status === "ready") {
            setShouldResumeSessionArtifact(true);
        }
    }, [isReadingLabActive, sessionReadingPiece?.status]);

    const requestGuidedLearningReview = useCallback(async (sessionId: Id<"guidedLearningSessions">) => {
        guidedReviewGenerationSessionRef.current = sessionId;
        setIsGeneratingGuidedLearningReview(true);
        try {
            await generateGuidedLearningReview({ sessionId });
        } catch (error) {
            console.error("Failed to generate guided learning review:", error);
            guidedReviewGenerationSessionRef.current = null;
        } finally {
            setIsGeneratingGuidedLearningReview(false);
        }
    }, [generateGuidedLearningReview]);

    useEffect(() => {
        if (!activeGuidedLearningSessionId
            || !["reviewing", "completed", "ended_incomplete"].includes(guidedLearningSession?.status ?? "")
            || guidedLearningReview) return;
        const reviewStatus = (guidedLearningSession as { reviewStatus?: string }).reviewStatus;
        if (reviewStatus === "failed" || guidedReviewGenerationSessionRef.current === activeGuidedLearningSessionId) return;
        void requestGuidedLearningReview(activeGuidedLearningSessionId);
    }, [
        activeGuidedLearningSessionId,
        guidedLearningReview,
        guidedLearningSession,
        requestGuidedLearningReview,
    ]);

    const requestSceneDescriptionReview = useCallback(async (sessionId: Id<"sceneDescriptionSessions">) => {
        sceneReviewGenerationSessionRef.current = sessionId;
        setIsGeneratingSceneDescriptionReview(true);
        try {
            await generateSceneDescriptionReview({ sceneDescriptionSessionId: sessionId });
        } catch (error) {
            console.error("Failed to generate Scene Description review:", error);
            sceneReviewGenerationSessionRef.current = null;
        } finally {
            setIsGeneratingSceneDescriptionReview(false);
        }
    }, [generateSceneDescriptionReview]);

    useEffect(() => {
        if (!activeSceneDescriptionSessionId || sceneDescriptionSession?.status !== "completed" || sceneDescriptionReview) return;
        const reviewStatus = (sceneDescriptionSession as { reviewStatus?: string }).reviewStatus;
        if (reviewStatus === "failed" || sceneReviewGenerationSessionRef.current === activeSceneDescriptionSessionId) return;
        void requestSceneDescriptionReview(activeSceneDescriptionSessionId);
    }, [
        activeSceneDescriptionSessionId,
        requestSceneDescriptionReview,
        sceneDescriptionReview,
        sceneDescriptionSession,
    ]);

    // ==========================================================================
    // New Session
    // ==========================================================================

    const handleNewGeneralConversation = useCallback(async () => {
        if (!user?.uid) return;

        abortControllerRef.current?.abort();
        stopTTS();
        playSound("interaction.tap");
        syncedMessageSessionIdRef.current = null;
        if (chooserHandoffTimerRef.current) window.clearTimeout(chooserHandoffTimerRef.current);
        chooserHandoffTimerRef.current = null;
        setHydratedModeSessionId(null);
        setStoredCoachMode("general");
        setShouldResumeSessionArtifact(false);
        setSelectedSessionId(null);
        setSession(null);
        setMessages([]);
        setIsChooserHandoffActive(false);
        setChatSettledExpression("happy");
        setTurnCount(0);
        setIsReadingLabActive(false);
        setIsRoleplayActive(false);
        setIsGuidedLearningActive(false);
        setIsSceneDescriptionActive(false);
        setActiveRoleplaySessionId(null);
        setActiveGuidedLearningSessionId(null);
        setActiveSceneDescriptionSessionId(null);
        setOpenedReadingLabSession(null);
        setHistoryOpen(false);
        setPlanningOpen(false);
        setIsLoadingSession(false);
        if (!learningProfileId) return;
        try {
            const created = await createSession({ learningProfileId });
            if (!created || !isMountedRef.current) return;
            const newSession = coachSessionFromView(created);
            setHydratedModeSessionId(newSession.id);
            setStoredCoachSession(newSession.id);
            setSelectedSessionId(newSession.id);
            setSession(newSession);
            setTurnCount(newSession.turnCount);
        } catch (error) {
            console.error('Failed to create new session:', error);
        }
    }, [createSession, learningProfileId, playSound, setHydratedModeSessionId, stopTTS, user?.uid]);

    // ==========================================================================
    // CoachMessageBubble Action Handlers
    // ==========================================================================

    const handleSpeak = useCallback((text: string) => {
        playTTS(text, { languageOverride: effectiveLangConfig.label });
    }, [effectiveLangConfig.label, playTTS]);

    const handleStopSpeak = useCallback(() => {
        stopTTS();
    }, [stopTTS]);

    const handleTranslate = useCallback(async (text: string): Promise<string> => {
        return await translateCoachText({ text });
    }, [translateCoachText]);

    // ==========================================================================
    // Send Message
    // ==========================================================================

    const handleConversationImageFiles = useCallback(async (files: File[]) => {
        if (!files.length || isPreparingConversationImages) return;
        const available = 4 - pendingConversationImagesRef.current.length;
        if (available <= 0) {
            toast.error("You can add up to 4 images to one message.");
            return;
        }
        const selected = files.slice(0, available);
        if (files.length > available) toast.info(`Only the first ${available} image${available === 1 ? "" : "s"} were added.`);
        setIsPreparingConversationImages(true);
        if (!conversationImageTurnIdRef.current) conversationImageTurnIdRef.current = crypto.randomUUID();
        const results = await Promise.allSettled(selected.map(compressConversationImage));
        const prepared: PendingConversationImage[] = [];
        for (const result of results) {
            if (result.status === "fulfilled") {
                prepared.push({
                    id: crypto.randomUUID(),
                    file: result.value.file,
                    previewUrl: URL.createObjectURL(result.value.file),
                    width: result.value.width,
                    height: result.value.height,
                });
            } else {
                toast.error(result.reason instanceof Error ? result.reason.message : "That image could not be prepared.");
            }
        }
        setPendingConversationImages((current) => [...current, ...prepared].slice(0, 4));
        setIsPreparingConversationImages(false);
    }, [isPreparingConversationImages]);

    const removePendingConversationImage = useCallback((id: string) => {
        const image = pendingConversationImagesRef.current.find((item) => item.id === id);
        if (!image) return;
        setPendingConversationImages((current) => current.filter((item) => item.id !== id));
        URL.revokeObjectURL(image.previewUrl);
        if (image.imageId) void discardConversationImage({ imageId: image.imageId }).catch(() => {
            toast.error("The uploaded image could not be removed. It will not be sent.");
        });
        if (pendingConversationImagesRef.current.length === 1) conversationImageTurnIdRef.current = null;
    }, [discardConversationImage]);

    const uploadPendingConversationImages = useCallback(async (clientTurnId: string) => {
        if (!learningProfileId) throw new Error("Choose a learning profile first");
        const snapshot = pendingConversationImagesRef.current;
        setPendingConversationImages((current) => current.map((image) => ({ ...image, uploading: !image.imageId })));
        const uploaded: PendingConversationImage[] = [];
        try {
            for (const image of snapshot) {
                if (image.imageId) {
                    uploaded.push(image);
                    continue;
                }
                const uploadUrl = await generateConversationImageUploadUrl({ learningProfileId });
                const response = await fetch(uploadUrl, {
                    method: "POST",
                    headers: { "Content-Type": image.file.type },
                    body: image.file,
                });
                if (!response.ok) throw new Error("An image upload failed");
                const result = await response.json() as { storageId?: Id<"_storage"> };
                if (!result.storageId) throw new Error("An image upload failed");
                const imageId = await registerConversationImage({
                    learningProfileId,
                    storageId: result.storageId,
                    clientTurnId,
                    fileName: image.file.name,
                    width: image.width,
                    height: image.height,
                });
                const saved = { ...image, imageId, uploading: false };
                uploaded.push(saved);
                setPendingConversationImages((current) => current.map((item) => item.id === image.id ? saved : item));
            }
            return uploaded;
        } catch (error) {
            setPendingConversationImages((current) => current.map((image) => ({ ...image, uploading: false })));
            throw error;
        }
    }, [generateConversationImageUploadUrl, learningProfileId, registerConversationImage]);

    const clearSentConversationImages = useCallback(() => {
        const previewUrls = pendingConversationImagesRef.current.map((image) => image.previewUrl);
        window.setTimeout(() => {
            for (const previewUrl of previewUrls) URL.revokeObjectURL(previewUrl);
        }, 10_000);
        pendingConversationImagesRef.current = [];
        setPendingConversationImages([]);
        conversationImageTurnIdRef.current = null;
        if (imageInputRef.current) imageInputRef.current.value = "";
    }, []);

    const sendGeneralTurn = useCallback(async (
        messageText: string,
        quickAction?: CoachQuickAction,
        imageTurn?: { clientTurnId: string; images: PendingConversationImage[] },
    ) => {
        const hasReachedLimit = isSceneDescriptionActive
            ? !sceneDescriptionTurnAllowed
            : isReadingLabActive && structuredSessionStarted
            ? false
            : !catchUpActive && coachAvailability?.capabilities.general_conversation.allowed === false;
        const trimmedMessage = messageText.trim();
        if (!trimmedMessage || !user?.uid || !learningProfile || isSending || hasReachedLimit) return false;
        if (!tryStartActionFlight(generalTurnFlightRef)) return false;

        // Sending a turn is an explicit request to follow its reply, even when
        // the learner triggered it from the fixed dock while reading above.
        followLatestMessagesRef.current = true;

        // Acknowledge the turn before session creation or model work. The optimistic
        // pair is also the single UI signal that hands the chooser into chat.
        const tempUserId = `temp-user-${Date.now()}`;
        const tempAiId = `temp-ai-${Date.now()}`;
        const clientTurnId = imageTurn?.clientTurnId ?? crypto.randomUUID();
        const isFirstGeneralTurn = messages.length === 0;

        setIsSending(true);
        playSound("interaction.confirm");
        if (isFirstGeneralTurn) {
            setIsChooserHandoffActive(true);
            if (chooserHandoffTimerRef.current) window.clearTimeout(chooserHandoffTimerRef.current);
            chooserHandoffTimerRef.current = window.setTimeout(() => {
                setIsChooserHandoffActive(false);
                chooserHandoffTimerRef.current = null;
            }, 260);
        }
        setMessages(prev => [
            ...prev,
            {
                id: tempUserId,
                renderKey: tempUserId,
                role: 'user',
                content: trimmedMessage,
                clientTurnId,
                enter: true,
                images: imageTurn?.images.map((image) => ({
                    id: image.imageId!,
                    fileName: image.file.name,
                    mediaType: image.file.type,
                    sizeBytes: image.file.size,
                    width: image.width,
                    height: image.height,
                    url: image.previewUrl,
                })),
            },
            {
                id: tempAiId,
                renderKey: tempAiId,
                role: 'ai',
                content: '',
                isLoading: true,
                clientTurnId,
                enter: true,
            },
        ]);

        // Create new abort controller for this request
        abortControllerRef.current = new AbortController();

        try {
            const activeSession = await ensureSession();
            if (!activeSession) throw new Error("Failed to create coach session");

            const completedTurn = await runWithOneTransientRetry(
                () => sendCoachTurn({
                    coachSessionId: activeSession.id,
                    clientTurnId,
                    expectedTurnCount: turnCount,
                    content: trimmedMessage,
                    ...(imageTurn?.images.length ? { imageIds: imageTurn.images.map((image) => image.imageId!) } : {}),
                    ...(quickAction ? { quickAction } : {}),
                    ...(quickAction === "home_next" || quickAction === "home_minimum"
                        ? { homeContext: localDateContext() }
                        : {}),
                    ...(readingDockPassage ? {
                        readingLabSelection: {
                            text: readingDockPassage.text,
                            context: readingDockPassage.context,
                        },
                    } : {}),
                }),
            );
            const userMessageDoc = completedTurn.userMessage;
            const aiMessageDoc = completedTurn.assistantMessage;
            if (!userMessageDoc) throw new Error("Failed to save user message");
            if (!aiMessageDoc) throw new Error("Failed to save AI message");
            const userMessage = coachMessageFromDoc(userMessageDoc);
            const aiMessage = coachMessageFromDoc(aiMessageDoc);

            // Check if we should update state
            if (!isMountedRef.current) return;

            // Replace temp messages with real ones
            setMessages(prev => prev.map(m => {
                if (m.id === tempUserId) {
                    return { ...m, id: userMessage.id };
                }
                if (m.id === tempAiId) {
                    // Keep the typing bubble's render key so the reply replaces
                    // its content in place instead of remounting the message.
                    return {
                        ...m,
                        id: aiMessage.id,
                        content: aiMessage.content,
                        isLoading: false,
                        expression: aiMessage.expression,
                        ui: aiMessage.ui,
                        suggestions: aiMessage.suggestions,
                    };
                }
                return m;
            }));
            if (aiMessage.expression) {
                setChatSettledExpression(aiMessage.expression);
                triggerL2Expression("chat_response", {
                    target: "main-chat",
                    settleExpression: aiMessage.expression,
                });
            }
            playSound("notification.info");
            setTurnCount(completedTurn.turnCount);
            return true;
        } catch (error) {
            if (!isCoachTurnConflict(error)) {
                console.error('Failed to send message:', error);
            }

            if (!isMountedRef.current) return;

            setMessages(prev => prev.filter(m => m.id !== tempUserId && m.id !== tempAiId));
            // Restore the failed message ahead of anything drafted meanwhile.
            setInput((current) => current.trim() ? `${trimmedMessage} ${current.trim()}` : trimmedMessage);
            if (isCoachAllowanceExhausted(error)) {
                // Retrying cannot help; say why and keep the draft.
                playSound("notification.warning");
                toast("Your time with L2 is used up for today", {
                    description: "Your message is still in the box. Your Readings and Library stay open.",
                });
            } else {
                playSound("notification.error");
                toast.error("Your message was not sent. It has been restored so you can retry.");
            }
            return false;
        } finally {
            finishActionFlight(generalTurnFlightRef);
            if (isMountedRef.current) {
                setIsSending(false);
            }
        }
    }, [catchUpActive, followLatestMessagesRef, coachAvailability?.capabilities.general_conversation.allowed, ensureSession, isReadingLabActive, isSceneDescriptionActive, learningProfile, isSending, messages.length, playSound, readingDockPassage, sceneDescriptionTurnAllowed, sendCoachTurn, structuredSessionStarted, turnCount, user?.uid]);

    const trackProductionTemplateInteraction = useCallback((
        action: "slot_hints_reveal" | "template_resolved",
        outcome?: "completed" | "sent" | "abandoned",
    ) => {
        if (!productionTemplate) return;
        captureProductionAssistanceEvent({
            action,
            intent: productionTemplate.intent,
            surface: isGuidedLearningConversationActive ? "guided_learning" : isReadingLabActive ? "reading_lab" : "general_chat",
            draftCharacterCount: input.length,
            properties: {
                "assistance.depth": productionTemplate.assistanceDepth,
                "template.hint_count": productionTemplate.hints.length,
                ...(outcome ? { "template.outcome": outcome } : {}),
            },
        });
    }, [input.length, isGuidedLearningConversationActive, isReadingLabActive, productionTemplate]);

    const handleSend = useCallback(async () => {
        const messageText = input.trim();
        if (!messageText) return;
        // The learner may keep drafting while L2 replies; sending waits for it.
        if (isSending) return;
        if (isPreparingConversationImages || pendingConversationImagesRef.current.some((image) => image.uploading)) return;
        if (productionSendBlocked) {
            playSound("interaction.tap");
            return;
        }
        if (productionTemplate) {
            trackProductionTemplateInteraction("template_resolved", "sent");
            setProductionTemplate(null);
            setProductionSendBlocked(false);
        }
        followLatestMessagesRef.current = true;
        if (isGuidedLearningActive) {
            if (!activeGuidedLearningSessionId || !guidedLearningSession || guidedLearningSession.status !== "active" || isSending) return;
            const tempUserId = `temp-guided-user-${Date.now()}`;
            const tempAiId = `temp-guided-ai-${Date.now()}`;
            setInput("");
            setOptimisticGuidedLearningMessages([
                { id: tempUserId, renderKey: tempUserId, role: "user", content: messageText, enter: true },
                { id: tempAiId, renderKey: tempAiId, role: "ai", content: "", isLoading: true, enter: true },
            ]);
            setIsSending(true);
            playSound("interaction.confirm");
            try {
                await sendGuidedLearningTurn({
                    sessionId: activeGuidedLearningSessionId,
                    clientTurnId: crypto.randomUUID(),
                    expectedTurnCount: guidedLearningSession.turnCount,
                    content: messageText,
                    inputMode: "text",
                    assistance: guidedLearningAssistance,
                    audioEvidence: [],
                });
                setGuidedLearningAssistance([]);
                playSound("notification.info");
            } catch (error) {
                console.error("Failed to send guided learning turn:", error);
                setInput((current) => current.trim() ? current : messageText);
                playSound("notification.error");
                toast.error("Your response was not sent. It has been restored so you can retry.");
            } finally {
                if (isMountedRef.current) {
                    setIsSending(false);
                    setOptimisticGuidedLearningMessages([]);
                }
            }
            return;
        }
        if (isRoleplayActive) {
            if (activeRoleplaySessionId) {
                const trimmedMessage = messageText.trim();
                if (!trimmedMessage || isSending) return;
                setInput("");
                const now = new Date();
                setOptimisticRoleplayMessages([
                    {
                        id: `temp-roleplay-user-${Date.now()}`,
                        role: "user",
                        speakerName: "You",
                        content: trimmedMessage,
                        sceneIndex: sessionRoleplay?.currentSceneIndex ?? 0,
                        turnIndex: (sessionRoleplay?.turnCount ?? 0) + 1,
                        createdAt: now,
                    },
                    {
                        id: `temp-roleplay-ai-${Date.now()}`,
                        role: "npc",
                        speakerName: sessionRoleplay?.scenario?.characters[0]?.name ?? "NPC",
                        content: "",
                        sceneIndex: sessionRoleplay?.currentSceneIndex ?? 0,
                        turnIndex: (sessionRoleplay?.turnCount ?? 0) + 1,
                        createdAt: now,
                        isLoading: true,
                    },
                ]);
                setIsSending(true);
                playSound("interaction.confirm");
                try {
                    const paceTiming = captureRoleplayPace();
                    await sendRoleplayTurn({
                        roleplaySessionId: activeRoleplaySessionId,
                        clientTurnId: crypto.randomUUID(),
                        expectedTurnCount: sessionRoleplay?.turnCount ?? 0,
                        content: trimmedMessage,
                        ...(paceTiming ?? {}),
                    });
                    playSound("notification.info");
                } catch (error) {
                    console.error("Failed to send roleplay turn:", error);
                    resumeRoleplayPace();
                    setInput((current) => current.trim() ? current : trimmedMessage);
                    playSound("notification.error");
                    toast.error("Your reply was not sent. It has been restored so you can retry.");
                } finally {
                    if (isMountedRef.current) {
                        setIsSending(false);
                        setOptimisticRoleplayMessages([]);
                    }
                }
            }
            if (!activeRoleplaySessionId) setInput("");
            return;
        }
        const imageDraft = pendingConversationImagesRef.current;
        if (imageDraft.length) {
            const clientTurnId = conversationImageTurnIdRef.current ?? crypto.randomUUID();
            conversationImageTurnIdRef.current = clientTurnId;
            try {
                const images = await uploadPendingConversationImages(clientTurnId);
                setInput("");
                const sent = await sendGeneralTurn(messageText, undefined, { clientTurnId, images });
                if (sent) clearSentConversationImages();
            } catch (error) {
                console.error("Failed to upload conversation images:", error);
                playSound("notification.error");
                toast.error(error instanceof Error ? error.message : "The images could not be uploaded.");
            }
            return;
        }
        setInput("");
        void sendGeneralTurn(messageText);
    }, [followLatestMessagesRef, input, isPreparingConversationImages, productionSendBlocked, productionTemplate, trackProductionTemplateInteraction, isGuidedLearningActive, activeGuidedLearningSessionId, guidedLearningSession, guidedLearningAssistance, isSending, playSound, sendGuidedLearningTurn, isRoleplayActive, activeRoleplaySessionId, sessionRoleplay, sendRoleplayTurn, sendGeneralTurn, captureRoleplayPace, resumeRoleplayPace, uploadPendingConversationImages, clearSentConversationImages]);

    const handleGeneralConversationQuickAction = useCallback((action: GeneralConversationQuickAction) => {
        void sendGeneralTurn(GENERAL_CONVERSATION_QUICK_ACTION_MESSAGES[action], action);
    }, [sendGeneralTurn]);

    const handleSceneQuickAction = useCallback((action: SceneDescriptionQuickAction) => {
        void sendGeneralTurn(SCENE_DESCRIPTION_QUICK_ACTION_MESSAGES[action], action);
    }, [sendGeneralTurn]);

    const handleRemoveFocus = removeConversationFocus;

    const handleExplainRoleplayResponse = useCallback((text: string) => {
        setPendingCoachPrompt([
            "Teach me what I should take away from this response as my L2 teacher:",
            "",
            `\"${text}\"`,
        ].join("\n"));
    }, []);

    const handleCoachPromptHandled = useCallback(() => {
        setPendingCoachPrompt(null);
    }, []);

    useEffect(() => {
        clearChatTextSelection();
    }, [clearChatTextSelection, isReadingLabActive, isRoleplayActive, session?.id]);

    const handleSelectionAskAI = useCallback((selection: { text: string; context: string }) => {
        setReadingDockPassage({
            text: selection.text,
            context: selection.context,
        });
    }, []);

    useEffect(() => {
        setReadingDockPassage(null);
    }, [isReadingLabActive, session?.id]);

    // ==========================================================================
    // Voice Recording
    // ==========================================================================

    const handleVoiceClick = async () => {
        if (isRecording) {
            await handleStopRecording();
        } else if (!isProcessing) {
            await handleStartRecording();
        }
    };

    const handleStartRecording = async () => {
        try {
            await startRecording();
        } catch (error) {
            console.error('Failed to start recording:', error);
            playSound("notification.warning");
            toast.error("Dictation couldn’t start", {
                description: "Allow microphone access for this site, then try again. Your draft is safe.",
                action: { label: "Try again", onClick: () => void handleStartRecording() },
            });
        }
    };

    const handleStopRecording = async () => {
        setIsProcessing(true);
        try {
            const audioBlob = await stopRecording();

            if (!audioBlob) {
                setIsProcessing(false);
                return;
            }

            const base64Audio = await convertBlobToBase64(audioBlob);
            const mimeType = audioBlob.type;

            const transcription = await transcribeAudio({
                base64Audio,
                mimeType,
            });

            setInput(prev => {
                const trimmed = prev.trim();
                if (!trimmed) return transcription;
                const needsSpace = !/[\s\.,!?;:]$/.test(trimmed);
                return trimmed + (needsSpace ? ' ' : '') + transcription;
            });
        } catch (error) {
            console.error('Transcription failed:', error);
            playSound("notification.warning");
            toast.error("I couldn’t catch that recording", {
                description: "Your draft is unchanged. Try dictating again or type instead.",
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCancelRecording = () => {
        cancelRecording();
    };

    useEffect(() => {
        if (!recordingError) return;
        playSound("notification.warning");
        toast.error("Dictation stopped", { description: recordingError });
    }, [playSound, recordingError]);

    const handleStartReadingLab = useCallback(() => {
        clearLearningActivityEntry();
        setStoredCoachMode("reading_lab");
        setOpenedReadingLabSession(null);
        setIsReadingLabActive(true);
        setIsRoleplayActive(false);
        setIsGuidedLearningActive(false);
        setActiveRoleplaySessionId(null);
        setActiveGuidedLearningSessionId(null);
        setHistoryOpen(false);
        void (async () => {
            const activeSession = await ensureSession();
            if (!activeSession) {
                setStoredCoachMode("general");
                setIsReadingLabActive(false);
                return;
            }
            setShouldResumeSessionArtifact(false);
        })();
    }, [clearLearningActivityEntry, ensureSession]);

    const handleStartRoleplay = useCallback(() => {
        clearLearningActivityEntry();
        setStoredCoachMode("roleplay");
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.forward");
        setShouldResumeSessionArtifact(false);
        setIsRoleplayActive(true);
        setPendingRoleplayLearningFocus(null);
        setActiveRoleplaySessionId(null);
        setIsReadingLabActive(false);
        setIsGuidedLearningActive(false);
        setActiveGuidedLearningSessionId(null);
        setOpenedReadingLabSession(null);
        setHistoryOpen(false);
        void (async () => {
            const activeSession = await ensureSession();
            if (!activeSession) {
                setStoredCoachMode("general");
                setIsRoleplayActive(false);
                return;
            }
        })();
    }, [clearLearningActivityEntry, ensureSession, playSound, stopTTS]);

    const handleStartFocusedRoleplay = useCallback((learningFocus: LearningTarget) => {
        clearLearningActivityEntry();
        void (async () => {
            const activeSession = await ensureSession();
            if (!activeSession) return;
            abortControllerRef.current?.abort();
            stopTTS();
            playSound("navigation.forward");
            setStoredCoachMode("roleplay");
            setShouldResumeSessionArtifact(false);
            setPendingRoleplayLearningFocus(learningFocus);
            setIsRoleplayActive(true);
            setActiveRoleplaySessionId(null);
            setIsReadingLabActive(false);
            setIsGuidedLearningActive(false);
            setActiveGuidedLearningSessionId(null);
            setHistoryOpen(false);
        })();
    }, [clearLearningActivityEntry, ensureSession, playSound, stopTTS]);

    const handleStartGuidedLearning = useCallback(() => {
        clearLearningActivityEntry();
        setStoredCoachMode("guided_learning");
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.forward");
        setShouldResumeSessionArtifact(false);
        setIsGuidedLearningActive(true);
        setPendingGuidedLearningTarget(null);
        setActiveGuidedLearningSessionId(null);
        setIsReadingLabActive(false);
        setOpenedReadingLabSession(null);
        setIsRoleplayActive(false);
        setActiveRoleplaySessionId(null);
        setHistoryOpen(false);
        void (async () => {
            const activeSession = await ensureSession();
            if (!activeSession) {
                setStoredCoachMode("general");
                setIsGuidedLearningActive(false);
                return;
            }
        })();
    }, [clearLearningActivityEntry, ensureSession, playSound, stopTTS]);

    const handleStartSceneDescription = useCallback(() => {
        clearLearningActivityEntry();
        setStoredCoachMode("scene_description");
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.forward");
        setShouldResumeSessionArtifact(false);
        setIsSceneDescriptionActive(true);
        setActiveSceneDescriptionSessionId(null);
        setIsReadingLabActive(false);
        setOpenedReadingLabSession(null);
        setIsRoleplayActive(false);
        setActiveRoleplaySessionId(null);
        setIsGuidedLearningActive(false);
        setActiveGuidedLearningSessionId(null);
        setHistoryOpen(false);
        void (async () => {
            const activeSession = await ensureSession();
            if (!activeSession) {
                setStoredCoachMode("general");
                setIsSceneDescriptionActive(false);
            }
        })();
    }, [clearLearningActivityEntry, ensureSession, playSound, stopTTS]);

    const handleExitSceneDescription = useCallback(() => {
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.backward");
        clearStoredCoachSession();
        setHydratedModeSessionId(null);
        setStoredCoachMode("general");
        setShouldResumeSessionArtifact(false);
        syncedMessageSessionIdRef.current = null;
        setSelectedSessionId(null);
        setSession(null);
        setMessages([]);
        setTurnCount(0);
        setInput("");
        setIsSceneDescriptionActive(false);
        setActiveSceneDescriptionSessionId(null);
        setHistoryOpen(false);
        setIsLoadingSession(false);
        clearLearningActivityEntry();
    }, [clearLearningActivityEntry, playSound, setHydratedModeSessionId, stopTTS]);

    const handleFinishSceneDescription = useCallback(async () => {
        if (!activeSceneDescriptionSessionId || isFinishingSceneDescription || isSending) return;
        setIsFinishingSceneDescription(true);
        stopTTS();
        try {
            await finishSceneDescription({ sceneDescriptionSessionId: activeSceneDescriptionSessionId });
            playSound("hero.complete");
        } catch (error) {
            console.error("Failed to finish Scene Description Session:", error);
            toast.error("The session could not be finished");
        } finally {
            setIsFinishingSceneDescription(false);
        }
    }, [activeSceneDescriptionSessionId, finishSceneDescription, isFinishingSceneDescription, isSending, playSound, stopTTS]);

    const handleRetrySceneDescription = useCallback(async () => {
        if (!activeSceneDescriptionSessionId || isRetryingSceneDescription) return;
        setIsRetryingSceneDescription(true);
        stopTTS();
        try {
            const result = await retrySceneDescription({ sceneDescriptionSessionId: activeSceneDescriptionSessionId });
            if (!result.coachSession || !result.sceneDescriptionSession) throw new Error("Scene retry was not created");
            const nextSession = coachSessionFromView(result.coachSession);
            syncedMessageSessionIdRef.current = null;
            sceneReviewGenerationSessionRef.current = null;
            setStoredCoachSession(nextSession.id);
            setStoredCoachMode("scene_description");
            setHydratedModeSessionId(nextSession.id);
            setSelectedSessionId(nextSession.id);
            setSession(nextSession);
            setMessages([]);
            setTurnCount(nextSession.turnCount);
            setShouldResumeSessionArtifact(true);
            setIsSceneDescriptionActive(true);
            setActiveSceneDescriptionSessionId(result.sceneDescriptionSession._id);
            setInput("");
            playSound("navigation.forward");
        } catch (error) {
            console.error("Failed to retry Scene Description Session:", error);
            toast.error("The scene could not be restarted");
        } finally {
            setIsRetryingSceneDescription(false);
        }
    }, [activeSceneDescriptionSessionId, isRetryingSceneDescription, playSound, retrySceneDescription, setHydratedModeSessionId, stopTTS]);

    const handleNewScene = useCallback(async () => {
        if (!learningProfileId) return;
        abortControllerRef.current?.abort();
        stopTTS();
        setIsLoadingSession(true);
        try {
            const created = await createSession({ learningProfileId });
            if (!created) throw new Error("Coach Session was not created");
            const nextSession = coachSessionFromView(created);
            syncedMessageSessionIdRef.current = null;
            sceneReviewGenerationSessionRef.current = null;
            setStoredCoachSession(nextSession.id);
            setStoredCoachMode("scene_description");
            setHydratedModeSessionId(nextSession.id);
            setSelectedSessionId(nextSession.id);
            setSession(nextSession);
            setMessages([]);
            setTurnCount(0);
            setShouldResumeSessionArtifact(false);
            setIsSceneDescriptionActive(true);
            setActiveSceneDescriptionSessionId(null);
            setInput("");
            setHistoryOpen(false);
            playSound("navigation.forward");
        } catch (error) {
            console.error("Failed to start a new Scene Description Session:", error);
            toast.error("A new scene could not be started");
        } finally {
            setIsLoadingSession(false);
        }
    }, [createSession, learningProfileId, playSound, setHydratedModeSessionId, stopTTS]);

    const handleStartFocusedGuidedLearning = useCallback((learningTarget: LearningTarget) => {
        clearLearningActivityEntry();
        void (async () => {
            const activeSession = await ensureSession();
            if (!activeSession) return;
            abortControllerRef.current?.abort();
            stopTTS();
            playSound("navigation.forward");
            setStoredCoachMode("guided_learning");
            setShouldResumeSessionArtifact(false);
            setPendingGuidedLearningTarget(learningTarget);
            setIsGuidedLearningActive(true);
            setActiveGuidedLearningSessionId(null);
            setIsReadingLabActive(false);
            setIsRoleplayActive(false);
            setActiveRoleplaySessionId(null);
            setHistoryOpen(false);
        })();
    }, [clearLearningActivityEntry, ensureSession, playSound, stopTTS]);

    const handleExitGuidedLearning = useCallback(() => {
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.backward");
        clearStoredCoachSession();
        setHydratedModeSessionId(null);
        setStoredCoachMode("general");
        setShouldResumeSessionArtifact(false);
        syncedMessageSessionIdRef.current = null;
        setSelectedSessionId(null);
        setSession(null);
        setMessages([]);
        setTurnCount(0);
        setIsGuidedLearningActive(false);
        setActiveGuidedLearningSessionId(null);
        setOptimisticGuidedLearningMessages([]);
        setIsLoadingSession(false);
        clearLearningActivityEntry();
        if (activeGuidedLearningSessionId && guidedLearningSession?.status === "active") {
            void pauseGuidedLearning({ sessionId: activeGuidedLearningSessionId });
        }
    }, [activeGuidedLearningSessionId, clearLearningActivityEntry, guidedLearningSession?.status, pauseGuidedLearning, playSound, setHydratedModeSessionId, stopTTS]);

    const handleFinishGuidedLearning = useCallback(async () => {
        if (!activeGuidedLearningSessionId || isFinishingGuidedLearning || isSending) return;
        setIsFinishingGuidedLearning(true);
        stopTTS();
        try {
            await finishGuidedLearning({ sessionId: activeGuidedLearningSessionId });
            void requestGuidedLearningReview(activeGuidedLearningSessionId);
            setGuidedLearningFinishDialogOpen(false);
        } catch (error) {
            console.error("Failed to finish guided learning:", error);
            toast.error("Could not finish this session. Please try again.");
        } finally {
            setIsFinishingGuidedLearning(false);
        }
    }, [activeGuidedLearningSessionId, finishGuidedLearning, isFinishingGuidedLearning, isSending, requestGuidedLearningReview, stopTTS]);

    const handleStartOverGuidedLearning = useCallback(async () => {
        if (!activeGuidedLearningSessionId || isFinishingGuidedLearning || isSending) return;
        setIsFinishingGuidedLearning(true);
        try {
            await startOverGuidedLearning({ sessionId: activeGuidedLearningSessionId });
            void requestGuidedLearningReview(activeGuidedLearningSessionId);
            setActiveGuidedLearningSessionId(null);
            setOptimisticGuidedLearningMessages([]);
            setGuidedLearningAssistance([]);
            setGuidedLearningFinishDialogOpen(false);
        } catch (error) {
            console.error("Failed to restart guided learning:", error);
            toast.error("Could not start over. Please try again.");
        } finally {
            setIsFinishingGuidedLearning(false);
        }
    }, [activeGuidedLearningSessionId, isFinishingGuidedLearning, isSending, requestGuidedLearningReview, startOverGuidedLearning]);

    useEffect(() => {
        const decision = learningActivityEntryDecision({
            requestedActivityId: requestedLearningActivityId,
            resolvedActivityId: resolvedLearningActivityIdRef.current,
            loading: isLoadingSession,
        });
        if (decision.kind === "wait" || decision.kind === "handled") return;
        if (decision.kind === "idle") {
            resolvedLearningActivityIdRef.current = null;
            setActivityEntryChecked(true);
            return;
        }
        const activityId = decision.resolvedActivityId as Id<"masteryMissions">;
        if (!learningProfileId) return;
        resolvedLearningActivityIdRef.current = activityId;
        setActivityEntryChecked(false);
        void (async () => {
            try {
                if (!learningProfileId) throw new Error("No active learning profile");
                const launch = await openLearningActivity({ learningProfileId, activityId }) as LearningActivityLaunch;
                if (sessionProfileRef.current !== String(learningProfileId)) return;
                if (launch.kind === "catch_up") {
                    const id = await startCatchUp({ learningProfileId });
                    if (sessionProfileRef.current !== String(learningProfileId)) return;
                    openCatchUpConversation(id, learningProfileId);
                    clearLearningActivityEntry();
                    return;
                }
                const coachLaunch = resolveCoachLearningActivityEntry(launch);
                if (!coachLaunch) throw new Error("This Activity opens elsewhere.");
                setLearningActivityId(activityId);
                setLearningActivityLaunch(coachLaunch);
                setShouldResumeSessionArtifact(false);
                setOpenedReadingLabSession(null);
                setActiveRoleplaySessionId(null);
                setActiveGuidedLearningSessionId(null);
                setPendingGuidedLearningTarget(coachLaunch.kind === "guided_learning" ? coachLaunch.target : null);
                setIsReadingLabActive(coachLaunch.kind === "reading_lab");
                setIsRoleplayActive(coachLaunch.kind === "roleplay");
                setIsSceneDescriptionActive(coachLaunch.kind === "scene_description");
                setIsGuidedLearningActive(coachLaunch.kind === "guided_learning");
                if (coachLaunch.kind === "speaking") {
                    abortControllerRef.current?.abort();
                    stopTTS();
                    if (isRecording) cancelRecording();
                    setSpeakingSessionId(null);
                    setSpeakingOpen(true);
                    return;
                }
                const activeSession = session ?? await ensureSession();
                if (!activeSession) throw new Error("Could not open this Activity.");
                setStoredCoachMode(coachLaunch.kind);
            } catch (error) {
                if (sessionProfileRef.current !== String(learningProfileId)) return;
                toast.error(error instanceof Error ? error.message : "Could not open this Activity.");
                clearLearningActivityEntry();
            } finally {
                if (sessionProfileRef.current === String(learningProfileId)) setActivityEntryChecked(true);
            }
        })();
    }, [cancelRecording, clearLearningActivityEntry, ensureSession, isLoadingSession, isRecording, learningProfileId, openLearningActivity, requestedLearningActivityId, session, stopTTS, startCatchUp, openCatchUpConversation]);

    const handleExitRoleplay = useCallback(() => {
        playSound("navigation.backward");
        clearStoredCoachSession();
        setHydratedModeSessionId(null);
        setStoredCoachMode("general");
        setShouldResumeSessionArtifact(false);
        syncedMessageSessionIdRef.current = null;
        setSelectedSessionId(null);
        setSession(null);
        setMessages([]);
        setTurnCount(0);
        setIsRoleplayActive(false);
        setActiveRoleplaySessionId(null);
        setIsLoadingSession(false);
        clearLearningActivityEntry();
    }, [clearLearningActivityEntry, playSound, setHydratedModeSessionId]);

    const handleFinishRoleplay = useCallback(async () => {
        if (!activeRoleplaySessionId || isFinishingRoleplay || isSending) return;
        setIsFinishingRoleplay(true);
        stopTTS();
        try {
            await finishRoleplay({ roleplaySessionId: activeRoleplaySessionId });
            toast.success("Roleplay finished. Building your review...");
        } catch (error) {
            console.error("Failed to finish roleplay:", error);
            toast.error("Could not finish the roleplay. Please try again.");
        } finally {
            setIsFinishingRoleplay(false);
        }
    }, [activeRoleplaySessionId, finishRoleplay, isFinishingRoleplay, isSending, stopTTS]);

    const handleOpenHistoryItem = useCallback((item: CoachSessionHistoryItem) => {
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.forward");
        if (item.speakingSession) {
            setSpeakingSessionId(item.speakingSession._id);
            setSpeakingOpen(true);
            setHistoryOpen(false);
            return;
        }
        const nextSession = coachSessionFromView(item.coachSession);
        syncedMessageSessionIdRef.current = null;
        setHydratedModeSessionId(nextSession.id);
        setStoredCoachSession(nextSession.id);
        setStoredCoachMode(item.readingLabSession ? "reading_lab" : item.roleplaySession ? "roleplay" : item.guidedLearningSession ? "guided_learning" : item.sceneDescriptionSession ? "scene_description" : "general");
        setShouldResumeSessionArtifact(Boolean(item.readingLabSession || item.roleplaySession || item.guidedLearningSession || item.sceneDescriptionSession));
        setSelectedSessionId(nextSession.id);
        setSession(nextSession);
        setTurnCount(nextSession.turnCount);
        setMessages([]);
        setInput("");
        setOpenedReadingLabSession(null);
        setIsReadingLabActive(Boolean(item.readingLabSession));
        setIsRoleplayActive(Boolean(item.roleplaySession));
        setIsGuidedLearningActive(Boolean(item.guidedLearningSession));
        setIsSceneDescriptionActive(Boolean(item.sceneDescriptionSession));
        setActiveRoleplaySessionId(item.roleplaySession?._id ?? null);
        setActiveGuidedLearningSessionId(item.guidedLearningSession?._id ?? null);
        setActiveSceneDescriptionSessionId(item.sceneDescriptionSession?._id ?? null);
        setHistoryOpen(false);
    }, [playSound, setHydratedModeSessionId, stopTTS]);

    const handleExitReadingLab = useCallback(() => {
        abortControllerRef.current?.abort();
        stopTTS();
        playSound("navigation.backward");
        clearStoredCoachSession();
        setHydratedModeSessionId(null);
        setStoredCoachMode("general");
        setShouldResumeSessionArtifact(false);
        syncedMessageSessionIdRef.current = null;
        setSelectedSessionId(null);
        setSession(null);
        setMessages([]);
        setTurnCount(0);
        setInput("");
        setIsReadingLabActive(false);
        setIsRoleplayActive(false);
        setIsGuidedLearningActive(false);
        setActiveRoleplaySessionId(null);
        setActiveGuidedLearningSessionId(null);
        setOpenedReadingLabSession(null);
        setHistoryOpen(false);
        setIsLoadingSession(false);
        clearLearningActivityEntry();
    }, [clearLearningActivityEntry, playSound, setHydratedModeSessionId, stopTTS]);

    const handleBackToHome = useCallback(() => {
        if (planningOpen) {
            setPlanningOpen(false);
            setPlanningRequest(null);
            return;
        }
        if (speakingOpen) {
            handleExitSpeaking();
            return;
        }
        if (isGuidedLearningActive) {
            handleExitGuidedLearning();
            return;
        }
        if (isRoleplayActive) {
            handleExitRoleplay();
            return;
        }
        if (isReadingLabActive) {
            handleExitReadingLab();
            return;
        }
        if (isSceneDescriptionActive) {
            handleExitSceneDescription();
            return;
        }
        void handleNewGeneralConversation();
    }, [
        handleExitGuidedLearning,
        handleExitReadingLab,
        handleExitRoleplay,
        handleExitSceneDescription,
        handleExitSpeaking,
        handleNewGeneralConversation,
        isGuidedLearningActive,
        isReadingLabActive,
        isRoleplayActive,
        isSceneDescriptionActive,
        planningOpen,
        speakingOpen,
    ]);

    const handleRetryWeakMoment = useCallback(async () => {
        if (!session || !sessionRoleplay || !sessionRoleplayReview || isSending) return;
        const review = sessionRoleplayReview;
        const scenario = sessionRoleplay.scenario;
        const retrySituation = [
            "Create a short focused retry roleplay from a weak moment in a previous simulation.",
            `Original situation: ${scenario?.title ?? sessionRoleplay.request.situation}`,
            `Original objective: ${scenario?.objective ?? "survive the situation"}`,
            `Weak moment: ${review.repairMoment ?? review.weakPoints[0] ?? "the learner had trouble repairing or answering clearly"}`,
            `Priority: ${review.priority ?? review.weakPoints[0] ?? "one useful phrase pattern"}`,
            `Retry drill: ${review.retryDrill ?? review.suggestedDrills[0] ?? "repeat the hard exchange with a clearer reply"}`,
            "Keep it brief: one focused exchange, same world if possible, but do not repeat the whole scenario.",
        ].join("\n");

        setIsSending(true);
        try {
            const generated = await generateRoleplayScenario({
                clientRequestId: crypto.randomUUID(),
                coachSessionId: session.id,
                situation: retrySituation,
                pressure: "gentle",
                difficulty: "simple",
                castMode: "one",
            });
            if (!generated) throw new Error("Could not create retry roleplay.");
            if (!generated.coachSessionId) throw new Error("Could not establish the coach session.");
            const started = await startRoleplay({ roleplaySessionId: generated._id });
            if (!started) throw new Error("Could not start retry roleplay.");
            setStoredCoachSession(generated.coachSessionId);
            setSelectedSessionId(generated.coachSessionId);
            setStoredCoachMode("roleplay");
            setShouldResumeSessionArtifact(true);
            setIsRoleplayActive(true);
            setIsReadingLabActive(false);
            setIsGuidedLearningActive(false);
            setActiveGuidedLearningSessionId(null);
            setOpenedReadingLabSession(null);
            setActiveRoleplaySessionId(generated._id);
            setInput("");
            setOptimisticRoleplayMessages([]);
        } catch (error) {
            console.error("Failed to retry weak moment:", error);
        } finally {
            if (isMountedRef.current) {
                setIsSending(false);
            }
        }
    }, [generateRoleplayScenario, isSending, session, sessionRoleplay, sessionRoleplayReview, startRoleplay]);

    const handleLearnRoleplayWeakPoint = useCallback(() => {
        if (!sessionRoleplayReview) return;
        const focus = sessionRoleplayReview.priority
            ?? sessionRoleplayReview.weakPoints[0]
            ?? sessionRoleplayReview.retryDrill
            ?? "repair a difficult conversation moment";
        handleStartFocusedGuidedLearning(customLearningTarget(focus));
    }, [handleStartFocusedGuidedLearning, sessionRoleplayReview]);

    const handleInsertProductionText = useCallback((text: string, separateWords = true) => {
        const editor = productionTemplate ? productionSlotRef.current : textareaRef.current;
        const templateOffset = productionTemplate
            ? input.length - productionTemplateSlotValue(productionTemplate, input).length
            : 0;
        const renderedSelectionStart = editor?.selectionStart
            ?? (productionTemplate ? input.length - templateOffset : input.length);
        const renderedSelectionEnd = editor?.selectionEnd ?? renderedSelectionStart;
        const selectionStart = renderedSelectionStart + templateOffset;
        const selectionEnd = renderedSelectionEnd + templateOffset;
        const leadingSpace = separateWords
            && selectionStart > 0
            && !/\s$/.test(input.slice(0, selectionStart))
            && !/^\s/.test(text)
            ? " "
            : "";
        const insertedText = `${leadingSpace}${text}`;
        const nextValue = `${input.slice(0, selectionStart)}${insertedText}${input.slice(selectionEnd)}`;
        const nextCaret = selectionStart + insertedText.length;

        setInput(nextValue);
        window.setTimeout(() => {
            const nextEditor = productionTemplate ? productionSlotRef.current : textareaRef.current;
            if (!nextEditor) return;
            nextEditor.focus();
            const renderedCaret = productionTemplate
                ? Math.max(0, nextCaret - productionTemplate.fixedDraft.length)
                : nextCaret;
            nextEditor.setSelectionRange(renderedCaret, renderedCaret);
        }, 0);
    }, [input, productionTemplate]);

    const handleProductionSlotChange = useCallback((slotValue: string) => {
        if (!productionTemplate) return;
        setInput(composeProductionTemplateDraft(productionTemplate.fixedDraft, slotValue));
    }, [productionTemplate]);

    const handleProductionTemplateTakeOver = useCallback(() => {
        trackProductionTemplateInteraction("template_resolved", "abandoned");
        setProductionTemplate(null);
        setProductionSendBlocked(false);
        window.setTimeout(() => {
            const textarea = textareaRef.current;
            if (!textarea) return;
            textarea.focus();
            textarea.setSelectionRange(input.length, input.length);
        }, 0);
    }, [input.length, trackProductionTemplateInteraction]);

    const handleProductionTemplateComplete = useCallback(() => {
        if (!productionTemplate
            || !/[\p{L}\p{N}]/u.test(productionTemplateSlotValue(productionTemplate, input))) return;
        trackProductionTemplateInteraction("template_resolved", "completed");
        setProductionTemplate(null);
        setProductionSendBlocked(false);
        window.setTimeout(() => {
            const textarea = textareaRef.current;
            if (!textarea) return;
            textarea.focus();
            textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        }, 0);
    }, [input, productionTemplate, trackProductionTemplateInteraction]);

    const handleProductionTemplateHintsShown = useCallback(() => {
        trackProductionTemplateInteraction("slot_hints_reveal");
        if (isGuidedLearningConversationActive) {
            setGuidedLearningAssistance((current) => [
                ...current,
                { kind: "hint", depth: "partial", source: "production_dock" },
            ]);
        }
    }, [isGuidedLearningConversationActive, trackProductionTemplateInteraction]);

    const handleReplaceProductionDraft = useCallback((
        draft: string,
        selection?: { start: number; end: number },
    ) => {
        setInput(draft);
        window.setTimeout(() => {
            const textarea = textareaRef.current;
            if (!textarea) return;
            textarea.focus();
            textarea.setSelectionRange(
                selection?.start ?? draft.length,
                selection?.end ?? draft.length,
            );
        }, 0);
    }, []);

    // Keep textarea height stable across input/value/layout changes
    const resizeTextarea = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;

        const maxHeight = 200;
        el.style.height = "0px";
        const nextHeight = Math.min(el.scrollHeight, maxHeight);
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    }, []);

    useLayoutEffect(() => {
        resizeTextarea();
    }, [input, productionTemplate, resizeTextarea]);

    useEffect(() => {
        const previousTemplate = previousProductionTemplateRef.current;
        previousProductionTemplateRef.current = productionTemplate;
        if (previousTemplate === productionTemplate) return;

        const timer = window.setTimeout(() => {
            const editor = productionTemplate ? productionSlotRef.current : textareaRef.current;
            if (!editor) return;
            const caret = editor.value.length;
            editor.focus();
            editor.setSelectionRange(caret, caret);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [productionTemplate]);

    useEffect(() => {
        const el = textareaRef.current;
        if (!el || typeof ResizeObserver === "undefined") return;

        const observer = new ResizeObserver(() => resizeTextarea());
        observer.observe(el);
        return () => observer.disconnect();
    }, [resizeTextarea]);

    // ==========================================================================
    // Render
    // ==========================================================================

    const activeReadingLabSession = openedReadingLabSession ?? (shouldResumeSessionArtifact && isReadingLabActive && sessionReadingPiece?.status === "ready" ? sessionReadingPiece : null);
    const isReadingLabSurfaceActive = activityEntryChecked && (isReadingLabActive || Boolean(activeReadingLabSession));
    const conversationImagesAllowed = !isReadingLabSurfaceActive
        && !isRoleplayConversationActive
        && !isGuidedLearningActive
        && !isSceneDescriptionActive
        && !speakingOpen;
    const hasRoleplayTurnLimit = isRoleplayConversationActive && typeof sessionRoleplay?.maxTurns === "number";
    const maxTurns = hasRoleplayTurnLimit
        ? sessionRoleplay.maxTurns
        : coachAvailability?.limitedChat.limit ?? 0;
    const displayedTurnCount = hasRoleplayTurnLimit
        ? sessionRoleplay.turnCount
        : coachAvailability?.limitedChat.used ?? 0;
    const showTurnCounter = !catchUpActive && !isGuidedLearningActive && (
        hasRoleplayTurnLimit
        || (!isRoleplayActive && coachAvailability?.accessMode === "limited")
    );
    const hasReachedLimit = isGuidedLearningActive
        ? guidedLearningSession?.status !== "active"
        : hasRoleplayTurnLimit
        ? sessionRoleplay.status === "completed"
        : isSceneDescriptionActive
        ? sceneDescriptionSession?.status === "completed" || !sceneDescriptionTurnAllowed
        : isReadingLabSurfaceActive && structuredSessionStarted
        ? false
        : !catchUpActive && !isRoleplayActive && coachAvailability?.capabilities.general_conversation.allowed === false;
    const hasStartedGeneralConversation = messages.length > 0;
    const hasStartedGuidedLearningConversation = guidedLearningMessages.length > 0;
    const isProductionDockWaiting = isSending && (
        (isGuidedLearningConversationActive && guidedLearningMessages.some((message) => message.isLoading))
        || (!isGuidedLearningActive && messages.some((message) => message.isLoading))
    );
    const productionAssistanceContext = [...(
        isGuidedLearningConversationActive ? guidedLearningMessages : messages
    )].reverse().find((message) => message.role === "ai" && !message.isLoading && !message.isError)?.content;
    const roleplayAssistanceContext = roleplayProductionAssistanceContext({
        scenario: sessionRoleplay?.scenario,
        currentSceneIndex: sessionRoleplay?.currentSceneIndex ?? 0,
        messages: roleplayCanvasMessages,
    });
    const showAdaptiveProductionDock = FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED
        && activityEntryChecked
        && Boolean(learningProfileId)
        && !hasReachedLimit
        && !isReadingLabSurfaceActive
        && !isRoleplayActive
        && !isSceneDescriptionActive
        && !activeConversationFocus
        && (
            (isGuidedLearningConversationActive && hasStartedGuidedLearningConversation)
            || (!isGuidedLearningActive && hasStartedGeneralConversation)
        );
    const roleplayProductionDockActive = isRoleplayConversationActive
        && sessionRoleplay?.status !== "completed";
    const readingLabDockActive = isReadingLabSurfaceActive
        && activeReadingLabSession?.status === "ready"
        && Boolean(learningProfileId);
    const sceneDescriptionSurfaceActive = isSceneDescriptionActive
        && (sceneDescriptionSession?.status === "ready" || sceneDescriptionSession?.status === "completed");
    const sceneDescriptionDockActive = sceneDescriptionSurfaceActive
        && sceneDescriptionSession?.status === "ready";
    const sceneOpeningMessageIndex = sceneDescriptionSession?.plan
        ? messages
            .map((message) => message.role === "ai" ? message.content : null)
            .lastIndexOf(sceneDescriptionSession.plan.openingQuestion)
        : -1;
    const sceneQuickActions = sceneDescriptionQuickActionState(
        sceneOpeningMessageIndex >= 0
            ? messages.slice(sceneOpeningMessageIndex + 1).filter((message) => message.role === "user").length
            : 0,
    );
    useEffect(() => {
        if (showAdaptiveProductionDock || roleplayProductionDockActive || readingLabDockActive || sceneDescriptionDockActive || !productionTemplate) return;
        setProductionTemplate(null);
        setProductionSendBlocked(false);
    }, [productionTemplate, readingLabDockActive, roleplayProductionDockActive, sceneDescriptionDockActive, showAdaptiveProductionDock]);
    const showPracticeChooser = activityEntryChecked
        && (messages.length === 0 || isChooserHandoffActive)
        && !isReadingLabSurfaceActive
        && !isRoleplayActive
        && !isGuidedLearningActive
        && !isSceneDescriptionActive;
    const isWelcome = showPracticeChooser && messages.length === 0 && !isSending;
    const homeSuggestions = useHomeChatSuggestions({
        learningProfileId,
        language,
        proficiencyLevel: learningProfile?.proficiencyLevel,
        interests: learningProfile?.interests,
    });
    const canShowSuggestions = activityEntryChecked && !isRoleplayActive
        && !isGuidedLearningActive && !isReadingLabSurfaceActive && !isSceneDescriptionActive
        && !speakingOpen && !planningOpen && !input.trim() && !productionTemplate
        && !isSending && !isProcessing && !isRecording && !isLoadingSession && !hasReachedLimit;
    const replySuggestions = canShowSuggestions && !isWelcome ? latestChatSuggestions(messages) : [];
    const selectChatSuggestion = (message: string, index: number) => {
        if (!canShowSuggestions || generalTurnFlightRef.current) return;
        const event = createWideEvent("chat_suggestion_select")
            .set("suggestion.source", isWelcome ? "home" : "reply")
            .set("suggestion.index", index)
            .set("coach.session_id", session?.id ?? "new");
        if (learningProfileId) event.setUser(learningProfileId);
        event.success().emit();
        void sendGeneralTurn(message);
    };
    const idlePrompt = useComposerTypewriter(homeComposerHints(language), isWelcome && !input.trim(), Boolean(reduceMotion));
    useEffect(() => {
        setWelcomeSurfaceActive(isWelcome && !speakingOpen);
    }, [isWelcome, speakingOpen]);

    const { activeSheet, openProgress, openPractice, closeSheet, closeSheetThen } = useHomeProgressSheet(
        isWelcome && !partnerView && !speakingOpen && !planningOpen,
        landingRef,
    );
    useEffect(() => {
        if (commitmentRequest && !isLoadingSession && activityEntryChecked) {
            setProgressOpen(false);
            setPlanningOpen(true);
        }
    }, [activityEntryChecked, commitmentRequest, isLoadingSession]);
    const shouldShowChatMessages = activityEntryChecked
        && !isReadingLabSurfaceActive
        && !isRoleplayActive
        && !isGuidedLearningActive;
    const isRoleplayLanding = isRoleplayConversationActive
        && sessionRoleplay?.status === "active"
        && typeof sessionRoleplay.maxTurns === "number"
        && sessionRoleplay.turnCount >= sessionRoleplay.maxTurns;
    const isFocusedStructuredSetup = (isReadingLabSurfaceActive && !readingLabDockActive)
        || (isRoleplayActive && !activeRoleplaySessionId)
        || (isGuidedLearningActive && !activeGuidedLearningSessionId)
        || (isSceneDescriptionActive && !sceneDescriptionSurfaceActive);
    const isStructuredSetupSurface = isFocusedStructuredSetup;
    const suppressComposerForSetup = isFocusedStructuredSetup
        || (isReadingLabSurfaceActive && !readingLabDockActive)
        || (isSceneDescriptionActive && !sceneDescriptionDockActive)
        || speakingOpen;

    const measureComposerClearance = useCallback(() => {
        const composerArea = composerAreaRef.current;
        if (!composerArea) return;
        const nextClearance = Math.ceil(
            composerArea.getBoundingClientRect().height
            + COMPOSER_BOTTOM_OFFSET_PX
            + MESSAGE_COMPOSER_GAP_PX,
        );
        setComposerClearance((current) => current === nextClearance ? current : nextClearance);
    }, []);

    useLayoutEffect(() => {
        measureComposerClearance();
    }, [isRoleplayConversationActive, measureComposerClearance, readingLabDockActive, showAdaptiveProductionDock]);

    useEffect(() => {
        const composerArea = composerAreaRef.current;
        if (!composerArea || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => {
            if (composerClearanceTimerRef.current) {
                window.clearTimeout(composerClearanceTimerRef.current);
            }
            composerClearanceTimerRef.current = window.setTimeout(() => {
                composerClearanceTimerRef.current = null;
                measureComposerClearance();
            }, 48);
        });
        observer.observe(composerArea);
        return () => {
            observer.disconnect();
            if (composerClearanceTimerRef.current) {
                window.clearTimeout(composerClearanceTimerRef.current);
                composerClearanceTimerRef.current = null;
            }
        };
    }, [measureComposerClearance]);

    const latestRenderedMessage = isRoleplayConversationActive
        ? roleplayCanvasMessages.at(-1)
        : isGuidedLearningConversationActive
          ? guidedLearningMessages.at(-1)
          : messages.at(-1);

    const latestRenderedKey = latestRenderedMessage
        ? ("renderKey" in latestRenderedMessage && latestRenderedMessage.renderKey) || latestRenderedMessage.id
        : undefined;
    const latestRenderedLoading = Boolean(latestRenderedMessage && "isLoading" in latestRenderedMessage && latestRenderedMessage.isLoading);
    // A new message glides the list up to it; growth inside a bubble pins in the same frame, since
    // waiting a frame paints the grown bubble below the fold and then jumps the whole list.
    const followedLatestKeyRef = useRef(latestRenderedKey);
    useLayoutEffect(() => {
        const appended = followedLatestKeyRef.current !== undefined && followedLatestKeyRef.current !== latestRenderedKey;
        followedLatestKeyRef.current = latestRenderedKey;
        if (isStructuredSetupSurface || !followLatestMessagesRef.current) return;
        scrollMessagesToLatest(appended && !reduceMotion ? "smooth" : "instant");
    }, [
        reduceMotion,
        composerClearance,
        latestRenderedMessage?.content,
        latestRenderedKey,
        latestRenderedLoading,
        isStructuredSetupSurface,
        scrollMessagesToLatest,
        followLatestMessagesRef,
    ]);

    useLayoutEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            const viewport = messageViewportRef.current;
            if (!viewport) return;
            followLatestMessagesRef.current = true;
            if (isStructuredSetupSurface) {
                viewport.scrollTop = 0;
                return;
            }
            scrollMessagesToLatest();
        });
        return () => window.cancelAnimationFrame(frame);
    }, [
        activeGuidedLearningSessionId,
        activeRoleplaySessionId,
        isGuidedLearningActive,
        isReadingLabSurfaceActive,
        isRoleplayActive,
        isStructuredSetupSurface,
        scrollMessagesToLatest,
        followLatestMessagesRef,
        messageViewportRef,
    ]);

    return (
        <div ref={landingRef} data-chat-landing={isWelcome && !partnerView && !speakingOpen && !planningOpen ? "" : undefined} data-home-practice={fullCoachAccess ? "visible" : "hidden"} className={cn("relative isolate flex h-dvh flex-col overflow-hidden bg-background", isWelcome && !partnerView && !speakingOpen && !planningOpen && welcomeStyles.landing)}>
            <LanguageGlyphBackground />
            {FEATURES.CATCH_UP_JOURNEY_ENABLED && learningProfileId && catchUpLink.mode && <CatchUpJourneyDialog key={learningProfileId} learningProfileId={learningProfileId} mode={catchUpLink.mode} onClose={catchUpLink.close} onOpenConversation={id => openCatchUpConversation(id, learningProfileId)} />}
            <LearningPlanCompletionCelebration plan={dashboardData?.learningPlan.plan ?? null} expressionTarget="chat-welcome" />
            <AnimatePresence>
                {isWelcome && !partnerView && !speakingOpen && !planningOpen && <motion.div key={language} className={welcomeStyles.art} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <Image src={`/images/chat/${language}-village.png`} alt="" width={1536} height={1024} sizes="(max-width: 639px) 70vw, 34vw" className="h-auto w-full" priority />
                </motion.div>}
            </AnimatePresence>
            <ScheduleReviewSurface
                learningProfileId={learningProfileId}
                learnerName={firstName(learner?.displayName) ?? firstName(user?.displayName)}
                enabled={Boolean(user)}
                cueContainer={scheduleReviewContainer}
                onRecommendationChange={setScheduleNeedsReview}
            />
            {isWelcome && !partnerView && !speakingOpen && !planningOpen && (
                <section id="chat-learning-progress" className={welcomeStyles.progressPage} data-home-sheet-page="" aria-label={activeSheet === "practice" ? "Practice" : "Learning progress"} aria-hidden="true" inert onKeyDown={(event) => { if (event.key === "Escape") closeSheet(); }}>
                    <div className={welcomeStyles.progressSheetGrabber} data-home-sheet-grabber="" role="button" aria-label={activeSheet === "practice" ? "Close Practice" : "Close learning progress"} tabIndex={0} onClick={closeSheet} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); closeSheet(); } }}>
                        <span className={welcomeStyles.progressHandleBar} />
                    </div>
                    <button type="button" className={welcomeStyles.sheetClose} aria-label={activeSheet === "practice" ? "Close Practice" : "Close learning progress"} onClick={closeSheet}>
                        <X className="size-5" aria-hidden="true" />
                    </button>
                    <div className={welcomeStyles.progressBody} data-home-sheet-body="">
                        {activeSheet === "practice" ? (
                            <ChatPracticeSheet
                                onStart={handleStartReadingLab}
                                onStartRoleplay={handleStartRoleplay}
                                onStartGuidedLearning={handleStartGuidedLearning}
                                onStartSceneDescription={FEATURES.SCENE_DESCRIPTION_ENABLED && sceneDescriptionStartAllowed ? handleStartSceneDescription : undefined}
                                onOpenPartners={() => openPartners()}
                                onClose={closeSheetThen}
                            />
                        ) : (
                            <div className={welcomeStyles.progressAnchor}>
                                <ChatLearningProgress
                                    data={dashboardData}
                                    onOpenPlanning={openPlanning}
                                    onPlanStatusChange={handlePlanStatusChange}
                                    showScheduleReview={false}
                                    onScheduleReviewContainer={setScheduleReviewContainer}
                                />
                            </div>
                        )}
                    </div>
                </section>
            )}
            <ChatHomeHeader
                goalCompletion={goalCompletion}
                conversationLabel={catchUpConversation && !isWelcome && !isReadingLabSurfaceActive && !isRoleplayConversationActive && !isGuidedLearningActive && !isSceneDescriptionActive ? "Catch-up" : undefined}
                dashboardData={dashboardData}
                identity={{
                    imageUrl: user?.imageUrl,
                    name: learner?.displayName ?? user?.displayName,
                    email: user?.email,
                }}
                coachAvailable={fullCoachAccess}
                nextCoachAt={coachAvailability?.nextAppointment?.startAt}
                isWelcome={isWelcome}
                isLoadingSession={isLoadingSession}
                onReportCommitment={(goalId, commitmentId) => { setPartnerView(null); openCommitment(goalId, commitmentId, "check_in"); }}
                onAdjustCommitment={(goalId, commitmentId) => { setPartnerView(null); openCommitment(goalId, commitmentId, "adjust"); }}
                onHistory={(anchor) => {
                    setPartnerView(null);
                    historyMorphAnchorRef.current = anchor;
                    setHistoryOpen(true);
                }}
                onToggleHistory={() => {
                    setPartnerView(null);
                    historyMorphAnchorRef.current = historyTriggerRef.current;
                    setHistoryOpen((open) => !open);
                }}
                homeAction={
                    partnerView || speakingOpen || planningOpen || isReadingLabActive || isRoleplayActive || isGuidedLearningActive || isSceneDescriptionActive
                        ? { kind: "home", onClick: partnerView ? () => setPartnerView(null) : handleBackToHome }
                        : !isWelcome && fullCoachAccess
                            ? { kind: "new-chat", onClick: handleNewGeneralConversation }
                            : undefined
                }
                onProgress={() => { setPartnerView(null); setProgressOpen(true); }}
                onSignOut={() => void logout()}
                historyOpen={historyOpen}
                historyTriggerRef={historyTriggerRef}
                sessionStatus={showTurnCounter ? (
                    <div className={cn("flex items-center gap-2", welcomeStyles.headerSessionStatus)}>
                        <div className={`hidden rounded-full px-3 py-1 text-xs font-semibold sm:block ${hasReachedLimit ? 'bg-destructive/10 text-destructive' : 'bg-primary-soft text-primary-soft-foreground'}`}>
                            {displayedTurnCount}/{maxTurns}
                        </div>
                    </div>
                ) : null}
            />
            {partnerView ? <PartnersExperience onExit={() => setPartnerView(null)} /> : <>

            {learningProfileId && (
                <PlanWithL2
                    learningProfileId={learningProfileId}
                    language={language}
                    languageLabel={langConfig.label}
                    open={planningOpen}
                    onOpenChange={setPlanningOpen}
                    request={activePlanningRequest}
                    onRequestHandled={handlePlanningRequestHandled}
                />
            )}

            <AnimatePresence>
                {historyOpen && (
                    <SessionHistoryDialog
                        anchor={historyMorphAnchorRef}
                        items={sessionHistory.results}
                        status={sessionHistory.status}
                        currentLanguage={language}
                        onLoadMore={() => sessionHistory.loadMore(12)}
                        onClose={() => setHistoryOpen(false)}
                        onOpenItem={handleOpenHistoryItem}
                    />
                )}
            </AnimatePresence>

            <AnimatePresence>
                {speakingOpen && learningProfileId && (
                    <SpeakingExperience
                        key={speakingSessionId ?? learningActivityId ?? "new-speaking-session"}
                        learningProfileId={learningProfileId}
                        voice={learningProfile?.voice === "male-1" ? "meridian" : "gleam"}
                        learningActivityId={learningActivityLaunch?.kind === "speaking" ? learningActivityId ?? undefined : undefined}
                        activityAim={learningActivityLaunch?.kind === "speaking" ? learningActivityLaunch.communicationAim : undefined}
                        existingSessionId={speakingSessionId ?? undefined}
                        onExit={handleExitSpeaking}
                    />
                )}
            </AnimatePresence>

            {isFocusedStructuredSetup && !planningOpen && (
                <div className="relative z-10 flex h-full min-h-0 flex-1 flex-col overflow-hidden px-4 pb-32 pt-36 sm:px-6 sm:pt-40">
                    {activityEntryChecked && isSceneDescriptionActive && !sceneDescriptionSurfaceActive && session && (
                        <SceneDescriptionFlow
                            coachSessionId={session.id}
                            preset={learningActivityLaunch?.kind === "scene_description" ? learningActivityLaunch : undefined}
                            learningActivityId={learningActivityId ?? undefined}
                            interestAreas={learningProfile?.interestAreas}
                            interests={learningProfile?.interests}
                            generationSession={sceneDescriptionSession}
                            onExit={handleExitSceneDescription}
                            onStarted={(sceneDescriptionSessionId) => {
                                setStoredCoachMode("scene_description");
                                setShouldResumeSessionArtifact(true);
                                setActiveSceneDescriptionSessionId(sceneDescriptionSessionId);
                            }}
                            onRetryGeneration={() => setActiveSceneDescriptionSessionId(null)}
                        />
                    )}
                    {activityEntryChecked && isGuidedLearningActive && !activeGuidedLearningSessionId && session && (
                        <GuidedLearningFlow
                            coachSessionId={session.id}
                            initialTarget={pendingGuidedLearningTarget ?? undefined}
                            initialSelection={learningActivityLaunch?.kind === "guided_learning" ? learningActivityLaunch.selection : undefined}
                            initialDifficulty={learningActivityLaunch?.kind === "guided_learning" ? learningActivityLaunch.difficulty : undefined}
                            learningActivityId={learningActivityId ?? undefined}
                            onExit={handleExitGuidedLearning}
                            onStarted={(guidedLearningSessionId, coachSessionId) => {
                                setStoredCoachSession(coachSessionId);
                                setSelectedSessionId(coachSessionId);
                                setShouldResumeSessionArtifact(true);
                                setActiveGuidedLearningSessionId(guidedLearningSessionId);
                            }}
                        />
                    )}
                    {activityEntryChecked && isRoleplayActive && !activeRoleplaySessionId && session && (
                        <RoleplayFlow
                            coachSessionId={session.id}
                            preset={learningActivityLaunch?.kind === "roleplay" ? learningActivityLaunch : undefined}
                            learningActivityId={learningActivityId ?? undefined}
                            initialLearningFocus={pendingRoleplayLearningFocus ?? undefined}
                            onExit={handleExitRoleplay}
                            onStarted={(roleplaySessionId, coachSessionId) => {
                                setStoredCoachSession(coachSessionId);
                                setSelectedSessionId(coachSessionId);
                                setShouldResumeSessionArtifact(true);
                                setActiveRoleplaySessionId(roleplaySessionId);
                            }}
                        />
                    )}
                    {!isLoadingSession && activityEntryChecked && session?.generalConversationId && isReadingLabSurfaceActive && !readingLabDockActive && (
                        <ReadingLabSessionFlow
                            generalConversationId={session.generalConversationId}
                            profile={learningProfile}
                            onExit={handleExitReadingLab}
                            onAskAI={handleSelectionAskAI}
                            initialSession={activeReadingLabSession}
                            preset={learningActivityLaunch?.kind === "reading_lab" ? learningActivityLaunch : undefined}
                            learningActivityId={learningActivityId ?? undefined}
                        />
                    )}
                </div>
            )}

            {/* Chat Area */}
            {/* useConversationScroll owns following (glide to new messages, same-frame pin as bubbles grow).
                The primitive's own autoScroll followed instantly too, and the two fought. */}
            <MessageScrollerProvider autoScroll={false} defaultScrollPosition="end" scrollEdgeThreshold={32}>
                <MessageScroller className={cn("relative z-10 h-full w-full flex-1", (isWelcome || isFocusedStructuredSetup || speakingOpen || planningOpen) && "hidden")}>
                    <MessageScrollerViewport
                        ref={setMessageViewport}
                        onScroll={handleMessageScroll}
                        style={isReadingLabSurfaceActive || isSceneDescriptionActive ? undefined : {
                            WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 120px, black calc(100% - 250px), transparent calc(100% - 140px))',
                            maskImage: 'linear-gradient(to bottom, transparent, black 120px, black calc(100% - 250px), transparent calc(100% - 140px))'
                        }}
                    >
                        <MessageScrollerContent
                            data-reading-workspace-content={readingLabDockActive ? "true" : undefined}
                            style={{ paddingBottom: composerClearance }}
                            className={cn(
                                "gap-6 px-4 sm:px-6 min-h-full mx-auto pt-36 sm:pt-28 before:block before:min-h-0 before:flex-1 before:content-['']",
                                readingLabDockActive || sceneDescriptionDockActive ? "max-w-3xl before:hidden" : "max-w-2xl",
                            )}
                        >
                            {sceneDescriptionSurfaceActive && sceneDescriptionSession && (
                                <MessageScrollerItem>
                                    <SceneDescriptionCanvas session={sceneDescriptionSession} />
                                </MessageScrollerItem>
                            )}

                            {!isLoadingSession && activityEntryChecked && session?.generalConversationId && readingLabDockActive && (
                                <MessageScrollerItem>
                                    <ReadingLabSessionFlow
                                        generalConversationId={session.generalConversationId}
                                        profile={learningProfile}
                                        onExit={handleExitReadingLab}
                                        onAskAI={handleSelectionAskAI}
                                        initialSession={activeReadingLabSession}
                                        preset={learningActivityLaunch?.kind === "reading_lab" ? learningActivityLaunch : undefined}
                                        learningActivityId={learningActivityId ?? undefined}
                                    />
                                </MessageScrollerItem>
                            )}

                            {isGuidedLearningConversationActive && guidedLearningSession && (
                                <MessageScrollerItem>
                                    <GuidedLearningSessionBanner session={guidedLearningSession} />
                                </MessageScrollerItem>
                            )}

                            {/* Messages */}
                            <>
                                {isRoleplayConversationActive && roleplayCanvasMessages.map((msg) => (
                                    <MessageScrollerItem
                                        key={msg.id}
                                        messageId={msg.id}
                                    >
                                        {msg.role === "scene" ? (
                                            <motion.div
                                                initial={{ opacity: 0, y: 6 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                                            >
                                                <RoleplaySceneCard
                                                    message={msg}
                                                    isLoading={isTTSLoading && currentTTSText === msg.content}
                                                    isSpeaking={isTTSPlaying && currentTTSText === msg.content}
                                                    onSpeak={handleSpeak}
                                                    onStopSpeak={handleStopSpeak}
                                                />
                                            </motion.div>
                                        ) : (
                                            <motion.div
                                                initial={{ opacity: 0, y: 6 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
                                                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                                            >
                                                <div className={`flex gap-3 max-w-[85%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                                                    {msg.role === "npc" && (
                                                        <div className="shrink-0 mt-1">
                                                            <div className="h-8 w-8 rounded-full bg-card shadow-sm border border-border/50 flex items-center justify-center">
                                                                <span className="font-serif font-black text-base tracking-tighter text-foreground">L<span className="text-[8px] align-top">2</span></span>
                                                            </div>
                                                        </div>
                                                    )}
                                                    <CoachMessageBubble
                                                        content={msg.content}
                                                        role={msg.role === "user" ? "user" : "ai"}
                                                        speakerLabel={msg.role === "user" ? "You" : msg.speakerName ?? "NPC"}
                                                        translation={msg.translation}
                                                        isLoading={msg.isLoading}
                                                        isError={msg.isError}
                                                        onSpeak={msg.role === "npc" && !msg.isLoading && !msg.isError ? handleSpeak : undefined}
                                                        onStopSpeak={msg.role === "npc" && !msg.isLoading && !msg.isError ? handleStopSpeak : undefined}
                                                        onTranslate={msg.role === "npc" && !msg.isLoading && !msg.isError && msg.translation ? async () => {
                                                            if (msg.id === lastStableRoleplayPromptId) markRoleplayTranslationUsed();
                                                            return msg.translation ?? "";
                                                        } : undefined}
                                                        onExplainWithCoach={msg.role === "npc" && !msg.isLoading && !msg.isError ? handleExplainRoleplayResponse : undefined}
                                                        isSpeaking={msg.role === "npc" && isTTSPlaying && currentTTSText === msg.content}
                                                        ttsSpeedControls={msg.role === "npc"}
                                                        onTextSelection={!msg.isLoading && !msg.isError ? setRoleplayTextSelection : undefined}
                                                    />
                                                </div>
                                            </motion.div>
                                        )}
                                    </MessageScrollerItem>
                                ))}

                                {isRoleplayConversationActive && sessionRoleplay?.status === "completed" && (
                                    <MessageScrollerItem scrollAnchor>
                                        <RoleplayCompletedResult key={activeRoleplaySessionId}
                                            messages={roleplayMessageDocs} hasReview={Boolean(sessionRoleplayReview)}
                                            generateReview={() => generateRoleplayReview({ roleplaySessionId: activeRoleplaySessionId! })}
                                            onRetry={handleStartRoleplay}>
                                        <RoleplayReviewCard
                                            review={sessionRoleplayReview}
                                            isLoading={!sessionRoleplayReview}
                                            isRetrying={isSending}
                                            onRetry={handleRetryWeakMoment}
                                            onLearnWeakPoint={handleLearnRoleplayWeakPoint}
                                            onSpeak={handleSpeak}
                                            onStopSpeak={handleStopSpeak}
                                            currentTTSText={currentTTSText}
                                            isTTSPlaying={isTTSPlaying}
                                        />
                                        </RoleplayCompletedResult>
                                    </MessageScrollerItem>
                                )}

                                {isGuidedLearningConversationActive && guidedLearningMessages.map((msg) => (
                                    <MessageScrollerItem
                                        key={msg.renderKey ?? msg.id}
                                        messageId={msg.id}
                                    >
                                        <motion.div
                                            layout="position"
                                            initial={{ opacity: 0, y: 10, scale: 0.97 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            transition={{ duration: 0.25, ease: "easeOut" }}
                                            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                                        >
                                            <div className={`flex max-w-[85%] gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                                                {msg.role === "ai" && !FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && (
                                                    <div className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border border-border/50 bg-card shadow-sm">
                                                        <span className="font-serif text-base font-black tracking-tighter text-foreground">L<span className="align-top text-[8px]">2</span></span>
                                                    </div>
                                                )}
                                                <CoachMessageBubble
                                                    content={msg.content}
                                                    images={msg.images}
                                                    role={msg.role === "user" ? "user" : "ai"}
                                                    isLoading={msg.isLoading}
                                                    isError={msg.isError}
                                                    onSpeak={msg.role === "ai" && !msg.isLoading ? handleSpeak : undefined}
                                                    onStopSpeak={msg.role === "ai" && !msg.isLoading ? handleStopSpeak : undefined}
                                                    onTranslate={msg.role === "ai" && !msg.isLoading ? handleTranslate : undefined}
                                                    isSpeaking={isTTSPlaying && currentTTSText === msg.content}
                                                    onTextSelection={!msg.isLoading && !msg.isError ? setChatTextSelection : undefined}
                                                />
                                            </div>
                                        </motion.div>
                                    </MessageScrollerItem>
                                ))}

                                {isGuidedLearningConversationActive
                                    && guidedLearningSession
                                    && ["reviewing", "completed", "ended_incomplete"].includes(guidedLearningSession.status)
                                    && guidedReviewPresentationStage !== "hidden" && (
                                    <MessageScrollerItem scrollAnchor>
                                        <GuidedLearningReviewCard
                                            sessionId={guidedLearningSession._id}
                                            review={guidedReviewPresentationStage === "ready" ? guidedLearningReview : undefined}
                                            failed={(guidedLearningSession as { reviewStatus?: string }).reviewStatus === "failed"}
                                            retrying={isGeneratingGuidedLearningReview}
                                            settling={guidedReviewPresentationStage === "settling"}
                                            onTranslate={handleTranslate}
                                            onRetry={() => {
                                                if (!activeGuidedLearningSessionId) return;
                                                void requestGuidedLearningReview(activeGuidedLearningSessionId);
                                            }}
                                        />
                                    </MessageScrollerItem>
                                )}

                                {shouldShowChatMessages && messages.map((msg, messageIndex) => (
                                    <MessageScrollerItem
                                        key={msg.renderKey ?? msg.id}
                                        messageId={msg.id}
                                        className={sceneDescriptionSurfaceActive ? "mx-auto w-full max-w-2xl px-4 sm:px-6" : undefined}
                                    >
                                        <div
                                            className={cn("flex", msg.enter && "animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ease-[var(--ease-out-quint)] motion-reduce:slide-in-from-bottom-0", msg.role === "user" ? "justify-end" : "justify-start")}
                                            style={msg.enterDelayMs ? { animationDelay: `${msg.enterDelayMs}ms`, animationFillMode: "backwards" } : undefined}
                                        >
                                            <div className={`flex gap-3 max-w-[85%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>

                                                {/* Avatar (AI Only) */}
                                                {msg.role === "ai" && !(FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && !activeConversationFocus) && (
                                                    <div className="shrink-0 mt-1">
                                                        <div className="h-8 w-8 rounded-full bg-card shadow-sm border border-border/50 flex items-center justify-center">
                                                            <span className="font-serif font-black text-base tracking-tighter text-foreground">L<span className="text-[8px] align-top">2</span></span>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="min-w-0">
                                                {msg.ui?.kind === "phrase_pack_gathering" || msg.ui?.kind === "phrase_pack" || msg.ui?.kind === "card_v2" ? (
                                                    <>
                                                    {msg.content && (
                                                        <div className="mb-3">
                                                            <CoachMessageBubble content={msg.content} role="ai" />
                                                        </div>
                                                    )}
                                                    <motion.div
                                                        layout="position"
                                                        initial={msg.enter ? { opacity: 0, y: 6 } : false}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                                                        className="w-full max-w-md rounded-2xl border border-border bg-card p-4 shadow-[0_3px_10px_#1118270b]"
                                                    >
                                                        {msg.ui.kind === "phrase_pack_gathering" ? (
                                                            <PhrasePackGathering place={msg.ui.place} />
                                                        ) : msg.ui.kind === "card_v2" ? (
                                                            <ChatCardV2 card={msg.ui} messageId={msg.id as Id<"chatMessages">}
                                                                learningProfileId={learningProfileId}
                                                                onOpenRoleplay={handleStartRoleplay} onOpenReadingLab={handleStartReadingLab}
                                                            />
                                                        ) : (
                                                            <PhrasePackCard pack={msg.ui.pack} messageId={msg.id as Id<"chatMessages">} />
                                                        )}
                                                    </motion.div>
                                                    </>
                                                ) : (
                                                <CoachMessageBubble
                                                    content={msg.content}
                                                    images={msg.images}
                                                    role={msg.role === "user" ? "user" : "ai"}
                                                    isLoading={msg.isLoading}
                                                    isError={msg.isError}
                                                    onSpeak={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleSpeak : undefined}
                                                    onStopSpeak={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleStopSpeak : undefined}
                                                    onTranslate={msg.role === "ai" && !msg.isLoading && !msg.isError ? handleTranslate : undefined}
                                                    isSpeaking={isTTSPlaying && currentTTSText === msg.content}
                                                    selectionContext={messages
                                                        .slice(Math.max(0, messageIndex - 1), messageIndex + 1)
                                                        .map((message) => `${message.role === "user" ? "Learner" : "L2"}: ${message.content}`)
                                                        .join("\n")}
                                                    onTextSelection={!msg.isLoading && !msg.isError ? setChatTextSelection : undefined}
                                                />
                                                )}
                                                </div>
                                            </div>
                                        </div>
                                    </MessageScrollerItem>
                                ))}

                                {sceneDescriptionSurfaceActive && sceneDescriptionSession?.status === "completed" && sceneReviewPresentationStage !== "hidden" && (
                                    <MessageScrollerItem scrollAnchor className="mx-auto w-full max-w-2xl px-4 sm:px-6">
                                        <SceneDescriptionReviewCard
                                            review={sceneReviewPresentationStage === "ready" ? sceneDescriptionReview : undefined}
                                            failed={(sceneDescriptionSession as { reviewStatus?: string }).reviewStatus === "failed"}
                                            retrying={isGeneratingSceneDescriptionReview || isRetryingSceneDescription}
                                            settling={sceneReviewPresentationStage === "settling"}
                                            onRetryReview={() => {
                                                if (!activeSceneDescriptionSessionId) return;
                                                void requestSceneDescriptionReview(activeSceneDescriptionSessionId);
                                            }}
                                            onRetryScene={() => void handleRetrySceneDescription()}
                                            onNewScene={() => void handleNewScene()}
                                            onBackToChat={() => void handleNewGeneralConversation()}
                                            onSpeak={handleSpeak}
                                            onStopSpeak={handleStopSpeak}
                                            currentTTSText={currentTTSText}
                                            isTTSPlaying={isTTSPlaying}
                                        />
                                    </MessageScrollerItem>
                                )}
                            </>
                        </MessageScrollerContent>
                    </MessageScrollerViewport>
                    {!isReadingLabSurfaceActive && !isFocusedStructuredSetup && (
                        <MessageScrollerButton
                            style={{ bottom: Math.max(144, composerClearance - 16) }}
                            onClick={() => {
                                followLatestMessagesRef.current = true;
                                scrollMessagesToLatest(reduceMotion ? "instant" : "smooth");
                            }}
                        />
                    )}
                </MessageScroller>
            </MessageScrollerProvider>

            <Dialog open={progressOpen} onOpenChange={setProgressOpen}><DialogContent aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl"><DialogTitle className="sr-only">Your learning progress</DialogTitle><ChatLearningProgress data={dashboardData} onOpenPlanning={openPlanning} onPlanStatusChange={handlePlanStatusChange} showScheduleReview={false} onScheduleReviewContainer={setScheduleReviewContainer} /></DialogContent></Dialog>

            {/* Input Area */}
            <motion.div
                data-home-entry-scroll={isWelcome ? "" : undefined}
                layout={reduceMotion ? false : "position"}
                layoutDependency={isWelcome}
                initial={false}
                aria-hidden={suppressComposerForSetup || planningOpen}
                inert={suppressComposerForSetup || planningOpen}
                animate={suppressComposerForSetup || planningOpen
                    ? { opacity: 0, transform: reduceMotion ? "translateY(0px)" : "translateY(12px)" }
                    : { opacity: 1, transform: "translateY(0px)" }}
                transition={{ duration: suppressComposerForSetup ? 0.14 : 0.2, ease: MOTION_EASE_OUT, layout: { duration: 0.28, ease: MOTION_EASE_OUT } }}
                className={cn(
                "fixed bottom-32 left-0 right-0 z-[60] px-4 pointer-events-none",
                isWelcome && welcomeStyles.composerLanding,
                (suppressComposerForSetup || planningOpen) && "pointer-events-none",
            )}>
                {isWelcome && !speakingOpen && (
                    <div className={welcomeStyles.welcomeLead}>
                        <ChatWelcome
                            data={dashboardData}
                            expression={welcomeExpression}
                            proactiveInvitation={activeProactiveInvitation}
                            proactiveStarting={proactiveStarting}
                            onAcceptProactive={() => void startProactiveConversation()}
                            onDismissProactive={dismissProactiveInvitation}
                            onSupersedeProactive={supersedeProactiveInvitation}
                            showPlanningInvitation={Boolean(dashboardData)
                                && FEATURES.COORDINATED_LEARNING_PLAN_ENABLED
                                && planningStatus?.profileId === learningProfileId
                                && planningStatus.hasPlan === false}
                            onOpenPlanning={openPlanningConversation}
                            onPrompt={(message, quickAction) => void sendGeneralTurn(message, quickAction)}
                        />
                    </div>
                )}
                {isWelcome && !speakingOpen && (
                    <div data-home-actions-scroll="" className={cn("mx-auto max-w-3xl", welcomeStyles.homeBelowComposer)}>
                        {canShowSuggestions && (
                            <ChatSuggestions
                                suggestions={homeSuggestions.map((suggestion) => suggestion.message)}
                                home
                                disabled={false}
                                onSelect={selectChatSuggestion}
                            />
                        )}
                        <ChatLearningActions data={dashboardData} />
                        {fullCoachAccess && <ChatPracticeOptions
                            onStart={handleStartReadingLab}
                            onStartRoleplay={handleStartRoleplay}
                            onStartGuidedLearning={handleStartGuidedLearning}
                            onStartSceneDescription={FEATURES.SCENE_DESCRIPTION_ENABLED && sceneDescriptionStartAllowed ? handleStartSceneDescription : undefined}
                            onOpenPartners={() => openPartners()}
                            onOpenPractice={openPractice}
                            onExpressionChange={setWelcomeInteractionExpression}
                        />}
                        <ChatProgressLink onOpen={openProgress} />
                    </div>
                )}
                <div
                    ref={composerAreaRef}
                    className={cn("mx-auto max-w-3xl relative pointer-events-auto", isWelcome && welcomeStyles.homeComposerArea, (suppressComposerForSetup || planningOpen) && "pointer-events-none")}
                    onDragEnter={(event) => {
                        if (!conversationImagesAllowed || !event.dataTransfer.types.includes("Files")) return;
                        event.preventDefault();
                        imageDragDepthRef.current += 1;
                        setIsDraggingConversationImages(true);
                    }}
                    onDragOver={(event) => {
                        if (!conversationImagesAllowed || !event.dataTransfer.types.includes("Files")) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "copy";
                    }}
                    onDragLeave={(event) => {
                        if (!conversationImagesAllowed) return;
                        event.preventDefault();
                        imageDragDepthRef.current = Math.max(0, imageDragDepthRef.current - 1);
                        if (imageDragDepthRef.current === 0) setIsDraggingConversationImages(false);
                    }}
                    onDrop={(event) => {
                        if (!conversationImagesAllowed) return;
                        event.preventDefault();
                        imageDragDepthRef.current = 0;
                        setIsDraggingConversationImages(false);
                        void handleConversationImageFiles(Array.from(event.dataTransfer.files));
                    }}
                >
                    <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="sr-only"
                        tabIndex={-1}
                        onChange={(event) => {
                            void handleConversationImageFiles(Array.from(event.target.files ?? []));
                            event.currentTarget.value = "";
                        }}
                    />
                    {isDraggingConversationImages && (
                        <div className="absolute inset-0 z-[80] grid place-items-center rounded-[32px] border-2 border-dashed border-primary/50 bg-background/90 text-sm font-semibold text-foreground shadow-xl backdrop-blur-xl">
                            Drop up to 4 images here
                        </div>
                    )}
                    {/* Limit Reached Notification */}
                    {hasReachedLimit && !isRoleplayConversationActive && !isSceneDescriptionActive && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mb-3 px-4 py-3 rounded-2xl bg-learning-warning-soft border border-learning-warning/40 text-learning-warning-foreground text-sm text-center"
                        >
                            {isGuidedLearningConversationActive && guidedLearningSession ? (
                                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                                    <span className="font-medium">You reached this session&apos;s takeaway.</span>
                                    <button
                                        onClick={() => handleStartFocusedRoleplay(guidedLearningSession.request.target)}
                                        className="font-semibold underline underline-offset-2 transition-colors hover:text-foreground"
                                    >
                                        Use it in roleplay
                                    </button>
                                    <button
                                        onClick={handleExitGuidedLearning}
                                        className="underline underline-offset-2 transition-colors hover:text-foreground"
                                    >
                                        Leave
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <span className="font-medium">Session limit reached.</span>{" "}
                                    <button onClick={handleNewGeneralConversation} className="underline underline-offset-2 transition-colors hover:text-foreground">Start a new conversation</button>{" "}
                                    to continue practicing.
                                </>
                            )}
                        </motion.div>
                    )}
                    {!FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && !isReadingLabSurfaceActive && !isRoleplayConversationActive && !isGuidedLearningActive && !activeConversationFocus && !hasReachedLimit && messages.some((message) => message.role === "ai" && !message.isLoading) && (
                        <GeneralConversationQuickActionDock
                            open={quickActionsOpen}
                            disabled={isSending || isProcessing || isLoadingSession}
                            onToggle={() => setQuickActionsOpen((open) => !open)}
                            onAction={handleGeneralConversationQuickAction}
                        />
                    )}
                    {isRoleplayConversationActive && !hasReachedLimit && (
                        <div className="mb-2 flex items-end justify-end gap-3">
                            <div className="flex shrink-0 items-center gap-2">
                                {roleplayPaceView && (
                                    <RoleplayPaceIndicator
                                        elapsedMs={roleplayPaceView.elapsedMs}
                                        targetMs={roleplayPaceView.targetMs}
                                        submitted={roleplayPaceView.submitted}
                                    />
                                )}
                                <TooltipProvider delayDuration={300}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button
                                                type="button"
                                                onClick={() => void handleFinishRoleplay()}
                                                disabled={isFinishingRoleplay || isSending || isProcessing}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border/70 bg-background/90 px-3 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur-xl transition-colors hover:border-primary/30 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {isFinishingRoleplay ? <Loader2 className="size-3.5 animate-spin" /> : <Flag className="size-3.5" />}
                                                <span className="hidden sm:inline">Finish</span>
                                                <span className="sr-only sm:hidden">Finish roleplay</span>
                                            </button>
                                        </TooltipTrigger>
                                        <TooltipContent side="top">Finish now and review this attempt</TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            </div>
                        </div>
                    )}
                    {isGuidedLearningConversationActive && guidedLearningSession?.status === "active" && (
                        <div className="mb-2 flex justify-end">
                            <TooltipProvider delayDuration={300}>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            onClick={() => setGuidedLearningFinishDialogOpen(true)}
                                            disabled={isFinishingGuidedLearning || isSending || isProcessing}
                                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border/70 bg-background/90 px-3 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur-xl transition-colors hover:border-primary/30 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <Flag className="size-3.5" />
                                            <span>Finish</span>
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top">Finish now and review what you practiced</TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        </div>
                    )}
                    {isGuidedLearningConversationActive && guidedLearningSession?.status === "paused" && (
                        <div className="mb-2 flex justify-end">
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => void resumeGuidedLearning({ sessionId: guidedLearningSession._id })}
                            >
                                Continue session
                            </Button>
                        </div>
                    )}
                    {sceneDescriptionDockActive && sceneDescriptionSession && (
                        <div className="mb-2 flex justify-end">
                            <TooltipProvider delayDuration={300}>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!canFinishSceneDescription(sceneDescriptionSession.turnCount ?? 0)) return;
                                                void handleFinishSceneDescription();
                                            }}
                                            // Stays focusable while locked so its reason is reachable
                                            // by keyboard and screen readers, not only by hover.
                                            aria-disabled={!canFinishSceneDescription(sceneDescriptionSession.turnCount ?? 0)}
                                            aria-label={canFinishSceneDescription(sceneDescriptionSession.turnCount ?? 0)
                                                ? "Finish and review this scene"
                                                : `Finish, available after ${SCENE_DESCRIPTION_MINIMUM_TURNS} replies from L2. ${sceneDescriptionSession.turnCount ?? 0} so far.`}
                                            disabled={isFinishingSceneDescription || isSending || isProcessing}
                                            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border/70 bg-background/90 px-3 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur-xl transition-colors hover:border-primary/30 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:border-border/70 aria-disabled:hover:text-muted-foreground"
                                        >
                                            {isFinishingSceneDescription ? <Loader2 className="size-3.5 animate-spin" /> : <Flag className="size-3.5" />}
                                            <span>Finish</span>
                                            {!canFinishSceneDescription(sceneDescriptionSession.turnCount ?? 0) && (
                                                <span className="tabular-nums">{sceneDescriptionSession.turnCount ?? 0}/{SCENE_DESCRIPTION_MINIMUM_TURNS}</span>
                                            )}
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top">
                                        {canFinishSceneDescription(sceneDescriptionSession.turnCount ?? 0)
                                            ? "Finish now and review this scene"
                                            : `A scene review needs at least ${SCENE_DESCRIPTION_MINIMUM_TURNS} replies from L2`}
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        </div>
                    )}
                    {isRoleplayLanding && (
                        <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mb-3 rounded-2xl border border-primary/20 bg-primary/10 px-4 py-2 text-center text-xs font-bold text-primary"
                        >
                            Time to land the conversation.
                        </motion.div>
                    )}
                    {activeConversationFocus && !isReadingLabSurfaceActive && !isRoleplayConversationActive && !isGuidedLearningActive && (
                        <>
                            <ConversationFocusBar
                                focus={activeConversationFocus}
                                busy={focusMutationBusy}
                                onChange={() => setFocusPickerOpen(true)}
                                onRemove={() => void handleRemoveFocus()}
                                onOpenReading={activeConversationFocus.kind === "reading" ? () => setOpenedFocusReadingId(activeConversationFocus.readingId) : undefined}
                            />
                            {!activeConversationFocus.available && (
                                <div className="mb-2 rounded-xl border border-learning-warning/30 bg-learning-warning-soft px-3 py-2 text-sm text-learning-warning-foreground">
                                    This material is no longer available. Remove or replace it to continue.
                                </div>
                            )}
                            {activeConversationFocus.openingStatus === "failed" && messages.length === 0 && (
                                <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
                                    <span>L2 couldn&apos;t begin this conversation.</span>
                                    <div className="flex gap-1">
                                        <Button size="sm" variant="ghost" onClick={() => void retryFocusedOpening()}>Retry</Button>
                                        <Button size="sm" variant="ghost" onClick={() => void dismissFocusedOpening()}>I&apos;ll start</Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                    {!isWelcome && (
                        <ChatSuggestions
                            suggestions={replySuggestions}
                            disabled={!canShowSuggestions}
                            onSelect={selectChatSuggestion}
                        />
                    )}
                    <ConversationDockSurface
                        active={showAdaptiveProductionDock || isRoleplayConversationActive || readingLabDockActive || sceneDescriptionDockActive}
                        ariaLabel={isRoleplayConversationActive ? "Roleplay conversation" : readingLabDockActive ? "Reading Lab conversation" : sceneDescriptionDockActive ? "Scene Description conversation" : "Production help"}
                    >
                        {showAdaptiveProductionDock && (
                            <AdaptiveProductionDock
                                learningProfileId={learningProfileId!}
                                surface={isGuidedLearningConversationActive ? "guided_learning" : "general_chat"}
                                expression={chatFaceExpression}
                                targetLabel={guidedLearningSession?.request.target.label}
                                conversationContext={productionAssistanceContext}
                                draft={input}
                                isWaiting={isProductionDockWaiting}
                                disabled={isSending || isProcessing || isLoadingSession || isRecording}
                                activeTemplate={productionTemplate}
                                onReplaceDraft={handleReplaceProductionDraft}
                                onActiveTemplateChange={setProductionTemplate}
                                onSendBlockedChange={setProductionSendBlocked}
                                onAssistanceUsed={(usage) => {
                                    if (!isGuidedLearningConversationActive) return;
                                    setGuidedLearningAssistance((current) => [
                                        ...current,
                                        { ...usage, source: "production_dock" },
                                    ]);
                                }}
                            />
                        )}
                        {isRoleplayConversationActive && (sessionRoleplay?.status !== "completed" || (roleplayHasConfirmedReplies && sessionRoleplayReview)) && (
                            <RoleplayTurnDock
                                learningProfileId={learningProfileId!}
                                roleplaySessionId={activeRoleplaySessionId!}
                                currentDraft={input}
                                roleplayContext={roleplayAssistanceContext}
                                scenarioObjective={sessionRoleplay?.scenario?.objective}
                                phase={sessionRoleplay?.status === "completed" ? "review" : "live"}
                                disabled={isSending || isProcessing || isLoadingSession || isRecording}
                                requestedPrompt={pendingCoachPrompt}
                                onRequestedPromptHandled={handleCoachPromptHandled}
                                onBusyChange={setRoleplaySystemWaiting}
                                expression={chatFaceExpression}
                                activeTemplate={productionTemplate}
                                onReplaceDraft={handleReplaceProductionDraft}
                                onActiveTemplateChange={setProductionTemplate}
                                onSendBlockedChange={setProductionSendBlocked}
                                onTextSelection={setRoleplayTextSelection}
                            />
                        )}
                        {readingLabDockActive && activeReadingLabSession && (
                            <ReadingLabDock
                                learningProfileId={learningProfileId!}
                                session={activeReadingLabSession}
                                messages={messages}
                                selectedPassage={readingDockPassage}
                                currentDraft={input}
                                disabled={isSending || isProcessing || isLoadingSession || isRecording || hasReachedLimit}
                                expression={chatFaceExpression}
                                activeTemplate={productionTemplate}
                                speakingText={currentTTSText}
                                isSpeaking={isTTSPlaying}
                                onSpeak={handleSpeak}
                                onStopSpeak={handleStopSpeak}
                                onTranslate={handleTranslate}
                                onTextSelection={setChatTextSelection}
                                onClearSelectedPassage={() => setReadingDockPassage(null)}
                                onReplaceDraft={handleReplaceProductionDraft}
                                onQuickAction={(prompt) => void sendGeneralTurn(prompt)}
                                onActiveTemplateChange={setProductionTemplate}
                                onSendBlockedChange={setProductionSendBlocked}
                            />
                        )}
                        {sceneDescriptionDockActive && learningProfileId && (
                            <AdaptiveProductionDock
                                learningProfileId={learningProfileId}
                                surface="scene_description"
                                expression={chatFaceExpression}
                                conversationContext={productionAssistanceContext}
                                draft={input}
                                isWaiting={isProductionDockWaiting}
                                disabled={isSending || isProcessing || isLoadingSession || isRecording || hasReachedLimit}
                                activeTemplate={productionTemplate}
                                onReplaceDraft={handleReplaceProductionDraft}
                                onActiveTemplateChange={setProductionTemplate}
                                onSendBlockedChange={setProductionSendBlocked}
                                mascotMode="display"
                                inlineActions={[
                                    {
                                        label: sceneQuickActions.development.label,
                                        compactLabel: sceneQuickActions.development.compactLabel,
                                        icon: Eye,
                                        onClick: () => handleSceneQuickAction(sceneQuickActions.development.id),
                                    },
                                    {
                                        label: sceneQuickActions.vocabulary.label,
                                        compactLabel: sceneQuickActions.vocabulary.compactLabel,
                                        icon: Sparkles,
                                        onClick: () => handleSceneQuickAction(sceneQuickActions.vocabulary.id),
                                    },
                                ]}
                                showNextStepAction={false}
                            />
                        )}
                        <motion.div layout={reduceMotion ? false : "position"} layoutDependency={isWelcome}
                            transition={{ layout: { duration: 0.28, ease: MOTION_EASE_OUT } }}
                            className={cn(
                            (showAdaptiveProductionDock || isRoleplayConversationActive || readingLabDockActive || sceneDescriptionDockActive)
                                ? COMPOSER_EMBEDDED_SURFACE_CLASS : COMPOSER_SURFACE_CLASS,
                            welcomeStyles.mobileComposer,
                            hasReachedLimit && "pointer-events-none opacity-50",
                        )}>
                        {isRecording && audioStream ? (
                            <div className="flex-1 px-4 h-[54px] flex items-center self-center">
                                <LiveWaveform
                                    audioStream={audioStream}
                                    onStop={handleStopRecording}
                                    onCancel={handleCancelRecording}
                                    duration={duration}
                                />
                            </div>
                        ) : (
                            <>
                            {conversationImagesAllowed && (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            ref={focusTriggerRef}
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className={COMPOSER_ATTACH_CLASS}
                                            disabled={isProcessing || isSending || isLoadingSession || isPreparingConversationImages || hasReachedLimit}
                                        >
                                            {isPreparingConversationImages ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
                                            <span className="sr-only">Bring something into the conversation</span>
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start" side="top" sideOffset={10} className="w-64 rounded-2xl p-2 shadow-xl">
                                        <DropdownMenuItem
                                            className="rounded-xl px-3 py-2.5"
                                            disabled={pendingConversationImages.length >= 4}
                                            onSelect={(event) => {
                                                event.preventDefault();
                                                imageInputRef.current?.click();
                                            }}
                                        >
                                            <Images className="size-4" />
                                            <span className="flex flex-col">
                                                <span>Add images</span>
                                                <span className="text-xs font-normal text-muted-foreground">JPEG, PNG, or WebP. Up to 4.</span>
                                            </span>
                                        </DropdownMenuItem>
                                        {FEATURES.CONVERSATION_FOCUS_ENABLED && fullCoachAccess && !catchUpActive && (
                                            <DropdownMenuItem
                                                className="rounded-xl px-3 py-2.5"
                                                onSelect={() => void ensureSession().then((active) => active && setFocusPickerOpen(true))}
                                            >
                                                <Bookmark className="size-4" />
                                                <span className="flex flex-col">
                                                    <span>Choose conversation focus</span>
                                                    <span className="text-xs font-normal text-muted-foreground">Bring in Terms or a Reading.</span>
                                                </span>
                                            </DropdownMenuItem>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                            {conversationImagesAllowed && (
                                <ConversationImageDraftTray
                                    images={pendingConversationImages.map((image) => ({
                                        id: image.id,
                                        fileName: image.file.name,
                                        width: image.width,
                                        height: image.height,
                                        url: image.previewUrl,
                                        uploading: image.uploading,
                                    }))}
                                    disabled={isSending || isPreparingConversationImages}
                                    onRemove={removePendingConversationImage}
                                />
                            )}
                            {productionTemplate ? (
                                <ProductionTemplateField
                                    template={productionTemplate}
                                    draft={input}
                                    inputRef={productionSlotRef}
                                    disabled={isProcessing || isSending || isLoadingSession}
                                    onSlotChange={handleProductionSlotChange}
                                    onTakeOver={handleProductionTemplateTakeOver}
                                    onComplete={handleProductionTemplateComplete}
                                    onHintsShown={handleProductionTemplateHintsShown}
                                    onSend={handleSend}
                                />
                            ) : (
                                <div className={cn("relative min-w-0 flex-1 self-center", welcomeStyles.composerWriting)}>
                                <textarea
                                    ref={textareaRef}
                                    placeholder={isWelcome ? "" : isRoleplayConversationActive || isGuidedLearningConversationActive ? `Reply in ${langConfig.label}...` : sceneDescriptionDockActive ? `Describe what you notice in ${langConfig.label}…` : isReadingLabSurfaceActive ? "Talk with L2 about this reading…" : activeConversationFocus?.kind === "terms" ? activeConversationFocus.terms.length === 1 ? `Ask about “${activeConversationFocus.terms[0]?.term}”, or try using it...` : "Talk with L2 using these terms..." : activeConversationFocus?.hasPassage ? "Ask about this passage..." : activeConversationFocus?.kind === "reading" ? "Ask about this reading..." : `Say anything in ${effectiveLangConfig.label}…`}
                                    aria-label="Message L2"
                                    value={input}
                                    onChange={(e) => {
                                        setInput(e.target.value);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                                            e.preventDefault();
                                            handleSend();
                                        }
                                    }}
                                    enterKeyHint="send"
                                    lang={isRoleplayConversationActive || isGuidedLearningConversationActive || sceneDescriptionDockActive ? effectiveLanguage : undefined}
                                    disabled={isProcessing || isLoadingSession}
                                    className="block flex-1 bg-transparent dark:bg-transparent border-0 shadow-none outline-none focus-visible:outline-none focus-visible:ring-0 appearance-none min-h-[54px] max-h-[200px] py-[15px] px-2 sm:px-6 min-w-0 text-[16px] leading-6 placeholder:text-muted-foreground/60 resize-none overflow-y-hidden w-full self-center"
                                />
                                {isWelcome && !input && <ComposerIdlePrompt text={idlePrompt} />}
                                </div>
                            )}
                            </>
                        )}

                        {/* Actions Group */}
                        <div className={cn("flex items-center gap-2 h-12 mb-[3px] pr-2 shrink-0", welcomeStyles.composerActions)}>
                            {FEATURES.SPEAKING_ENABLED && !catchUpConversation && language === "it" && learningProfileId && !isReadingLabSurfaceActive && !isRoleplayConversationActive && !isGuidedLearningActive && !isSceneDescriptionActive && (
                                <Button
                                    type="button"
                                    sound="interaction.tap"
                                    variant="ghost"
                                    className={cn("h-10 rounded-full px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground sm:px-3", input.trim() && welcomeStyles.speakingWhileWriting)}
                                    disabled={isProcessing || isSending || isLoadingSession}
                                    onClick={handleOpenSpeaking}
                                    aria-label="Speak with L2"
                                >
                                    <AudioLines className="size-4" />
                                    <span>Speak with L2</span>
                                </Button>
                            )}
                            <ComposerLanguageCharacters
                                language={effectiveLanguage}
                                disabled={isProcessing || isSending || isLoadingSession || isRecording}
                                onInsert={(character) => handleInsertProductionText(character, false)}
                            />
                            {/* Mic button */}
                            <Button
                                onClick={handleVoiceClick}
                                size="icon"
                                disabled={isProcessing || isSending}
                                variant={isRecording ? "default" : "ghost"}
                                className={cn(COMPOSER_MIC_CLASS, !isRecording && "hover:bg-muted")}
                            >
                                {isProcessing ? (
                                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                                ) : isRecording ? (
                                    <Square className="h-4 w-4 fill-current" />
                                ) : (
                                    <Mic className="h-5 w-5 text-muted-foreground" />
                                )}
                                <span className="sr-only">
                                    {isProcessing ? "Processing..." : isRecording ? "Stop dictating" : "Dictate a message"}
                                </span>
                            </Button>

                            {/* Send button */}
                            <ComposerSendReveal visible={Boolean(input.trim())}>
                                        <Button
                                            onClick={handleSend}
                                            size="icon"
                                            disabled={isProcessing || isRecording || isSending || isPreparingConversationImages || productionSendBlocked}
                                            className={COMPOSER_SEND_CLASS}
                                        >
                                            {isSending ? (
                                                <Loader2 className="h-5 w-5 animate-spin" />
                                            ) : (
                                                <ArrowUp className="h-6 w-6 stroke-[2.5px]" />
                                            )}
                                            <span className="sr-only">Send</span>
                                        </Button>
                            </ComposerSendReveal>
                        </div>
                        </motion.div>
                    </ConversationDockSurface>
                </div>
            </motion.div>
            <AnimatePresence>
                {!isRoleplayActive && chatTextSelection && (
                    <ReadingSelectionPopover
                        selectedText={chatTextSelection.text}
                        contextSentence={chatTextSelection.context}
                        position={chatTextSelection.position}
                        onClose={clearChatTextSelection}
                        readingLabSessionId={isReadingLabSurfaceActive ? activeReadingLabSession?._id : undefined}
                    />
                )}
                {isRoleplayConversationActive && roleplayTextSelection && (
                    <ReadingSelectionPopover
                        selectedText={roleplayTextSelection.text}
                        contextSentence={roleplayTextSelection.context}
                        position={roleplayTextSelection.position}
                        onClose={clearRoleplayTextSelection}
                    />
                )}
            </AnimatePresence>
            {session && user && learningProfileId && (
                <ConversationFocusPicker
                    open={focusPickerOpen}
                    onOpenChange={(open) => {
                        setFocusPickerOpen(open);
                        if (!open) window.requestAnimationFrame(() => focusTriggerRef.current?.focus());
                    }}
                    coachSessionId={session.id}
                    learningProfileId={learningProfileId}
                    currentFocus={conversationFocus}
                />
            )}
            {openedFocusReadingDoc && (
                <ReadingReader
                    reading={readingFromDoc(openedFocusReadingDoc)}
                    onClose={() => setOpenedFocusReadingId(null)}
                    onUnreadStateChange={async () => undefined}
                    onDiscuss={async (source, selection) => {
                        if (source === "reading_selection" && selection && session) {
                            await setConversationFocus({
                                kind: "reading",
                                source: "reading_selection",
                                readingId: openedFocusReadingDoc._id,
                                selectedText: selection.text,
                                contextSentence: selection.context,
                            });
                            setInput(`Help me understand “${selection.text}” in this passage.`);
                        }
                        setOpenedFocusReadingId(null);
                    }}
                />
            )}
            <Dialog open={guidedLearningFinishDialogOpen} onOpenChange={setGuidedLearningFinishDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Finish this learning session?</DialogTitle>
                        <DialogDescription>
                            Finish now to close the session and review what you practiced, or leave for now and resume this same session later.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={isFinishingGuidedLearning}
                            onClick={() => void handleStartOverGuidedLearning()}
                        >
                            Start over
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={isFinishingGuidedLearning}
                            onClick={() => {
                                setGuidedLearningFinishDialogOpen(false);
                                handleExitGuidedLearning();
                            }}
                        >
                            Leave for now
                        </Button>
                        <Button
                            type="button"
                            disabled={isFinishingGuidedLearning}
                            onClick={() => void handleFinishGuidedLearning()}
                        >
                            {isFinishingGuidedLearning && <Loader2 className="size-4 animate-spin" />}
                            Finish &amp; review
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            </>}
        </div>
    );
}

type CoachSessionHistoryItem = {
    coachSession: Parameters<typeof coachSessionFromView>[0];
    conversationFocusPreview: ConversationFocusPreview | null;
    readingLabSession: {
        _id: Id<"readingLabPieces">;
        title?: string;
        topic?: string;
        format?: string;
        estimatedReadTime?: number;
        createdAt: number;
    } | null;
    roleplaySession: {
        _id: Id<"roleplaySessions">;
        title?: string;
        setting?: string;
        createdAt: number;
    } | null;
    guidedLearningSession: {
        _id: Id<"guidedLearningSessions">;
        targetLabel: string;
        targetOutcome: string;
        difficulty: string;
        status: string;
        createdAt: number;
    } | null;
    sceneDescriptionSession: {
        _id: Id<"sceneDescriptionSessions">;
        title?: string;
        style: string;
        difficulty: string;
        complexity: string;
        createdAt: number;
    } | null;
    speakingSession: {
        source?: "external";
        _id: Id<"speakingSessions">;
        mode: "open_conversation" | "planned_practice";
        voice: "meridian" | "gleam";
        finalUsageSeconds?: number;
        finalizationStatus: "pending" | "confirmed" | "incomplete";
        evidenceStatus: "pending" | "awarded" | "not_earned";
        createdAt: number;
    } | null;
};

function RoleplayReviewCard({
    review,
    isLoading,
    isRetrying,
    onRetry,
    onLearnWeakPoint,
    onSpeak,
    onStopSpeak,
    currentTTSText,
    isTTSPlaying,
}: {
    review: RoleplayReview | undefined;
    isLoading: boolean;
    isRetrying: boolean;
    onRetry: () => void;
    onLearnWeakPoint: () => void;
    onSpeak: (text: string) => void;
    onStopSpeak: () => void;
    currentTTSText: string | null;
    isTTSPlaying: boolean;
}) {
    const [criteriaOpen, setCriteriaOpen] = useState(false);
    const [paceOpen, setPaceOpen] = useState(false);
    const [savingTerm, setSavingTerm] = useState<string | null>(null);
    const [savedTermIds, setSavedTermIds] = useState<Map<string, Id<"terms">>>(new Map());
    const { learningProfileId } = useLanguage();
    const { playSound } = useSoundEffects();
    const getTermMeaning = useAction(api.platform.ai.interface.getTermMeaning);
    const addOrAppendMeaning = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
    const archiveTerm = useMutation(api.domains.vocabulary.interface.archive);

    if (isLoading || !review) {
        return (
            <div className={cn(SURFACE_CARD, "mx-auto w-full max-w-2xl rounded-[1.5rem] bg-card/80 p-5")}>
                <div className="flex items-center gap-3">
                    <div className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary">
                        <Loader2 className="size-5 animate-spin" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold">Building your review</h3>
                        <p className="mt-0.5 text-sm text-muted-foreground">Checking what you understood, produced, and expressed.</p>
                    </div>
                </div>
            </div>
        );
    }

    const reviewScore = normalizeReviewScore(review.score ?? (review.survived ? 7 : 5));
    const scoreBand = getReviewScoreBand(reviewScore);
    const criteria = normalizeReviewCriteria(review);
    const termCandidates = getReviewTermCandidates(review);
    const nextActions = getReviewNextActions(review);

    const isSpeakingReviewText = (text: string) => isTTSPlaying && currentTTSText === text;
    const handleSaveTerm = async (candidate: RoleplayReviewTermCandidate) => {
        const termKey = candidate.term.toLowerCase();
        setSavingTerm(termKey);
        try {
            const contextSentence = candidate.contextPhrase ?? candidate.term;
            const meaning = await getTermMeaning({
                term: candidate.term,
                contextSentence,
            });
            if (!learningProfileId) throw new Error("No active learning profile");
            const result = await addOrAppendMeaning({
                learningProfileId,
                term: meaning.term,
                meaning: {
                    translation: meaning.translation,
                    grammaticalContext: meaning.grammaticalContext,
                    examples: meaning.examples,
                },
            });

            if (result.restored) {
                toast.success("Term restored to library");
            } else if (result.duplicate) {
                toast.info("This context already saved for this term");
            } else if (result.created) {
                toast.success("Term saved to library");
            } else {
                toast.success("New meaning added to existing term");
            }
            setSavedTermIds((current) => new Map(current).set(termKey, result.id));
            playSound("interaction.confirm");
        } catch (error) {
            console.error("Failed to save roleplay review term:", error);
            toast.error("Failed to save term");
        } finally {
            setSavingTerm(null);
        }
    };

    const handleArchiveTerm = async (candidate: RoleplayReviewTermCandidate) => {
        const termKey = candidate.term.toLowerCase();
        const termId = savedTermIds.get(termKey);
        if (!termId) return;
        setSavingTerm(termKey);
        try {
            await archiveTerm({ id: termId });
            setSavedTermIds((current) => {
                const next = new Map(current);
                next.delete(termKey);
                return next;
            });
            toast.success("Term archived");
            playSound("interaction.confirm");
        } catch (error) {
            console.error("Failed to archive roleplay review term:", error);
            toast.error("Failed to archive term");
        } finally {
            setSavingTerm(null);
        }
    };

    return (
        <TooltipProvider>
        <div className={cn(SURFACE_CARD, "mx-auto w-full max-w-2xl overflow-hidden rounded-[1.35rem] bg-card/90")}>
            {/* Header: gauge + verdict + actions */}
            <div className="relative border-b border-border/55 px-5 py-6 sm:px-8 sm:py-8 overflow-hidden bg-gradient-to-br from-card to-card/95">
                {/* Background watermarks */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
                    <MessageCircle className="absolute right-1/4 top-4 size-24 text-foreground/[0.015] stroke-[0.75]" />
                    <BookOpen className="absolute right-12 bottom-2 size-28 text-foreground/[0.015] stroke-[0.75]" />
                </div>

                <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
                    {/* Left side: Gauge */}
                    <ReviewScoreGauge score={reviewScore} tone={scoreBand.tone} size="lg" />

                    {/* Right side: Responsive container with title/desc on left, buttons on right */}
                    <div className="flex-1 min-w-0 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                        <div className="space-y-1 flex-1 min-w-0">
                            <h3 className="text-[1.7rem] font-black leading-tight tracking-tight text-foreground sm:text-[2.35rem]">
                                {scoreBand.title}
                            </h3>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {scoreBand.description}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 rounded-lg px-3.5 text-xs font-semibold"
                                onClick={onLearnWeakPoint}
                            >
                                <BrainCircuit className="mr-1.5 size-3.5" />
                                Learn this
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                className="h-8 rounded-lg px-3.5 text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground"
                                onClick={onRetry}
                                disabled={isRetrying}
                            >
                                {isRetrying ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <RotateCcw className="mr-1.5 size-3.5" />}
                                Retry Task
                            </Button>
                        </div>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setCriteriaOpen((open) => !open)}
                    className="absolute bottom-4 right-4 z-20 flex size-8 items-center justify-center rounded-full border border-border/70 bg-background/95 shadow-sm transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    aria-label="Toggle scoring details"
                >
                    <ChevronRight className={cn("size-5 text-muted-foreground transition-transform duration-200", criteriaOpen && "rotate-90 text-primary")} />
                </button>
            </div>

            <div className="divide-y divide-border/45">
                {/* Criteria sub-gauges (rendered inline without the darker container frame) */}
                <AnimatePresence initial={false}>
                    {criteriaOpen && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18, ease: "easeOut" }}
                            className="relative overflow-hidden border-b border-border/45 px-5 py-5 sm:px-6"
                        >
                            <div className="grid grid-cols-3 gap-2 pb-7">
                                {criteria.map((criterion) => (
                                    <CriterionGauge key={criterion.id} criterion={criterion} />
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
                {/* Criterion sections — question heading + paragraph text */}
                {criteria.map((criterion) => (
                    <CriterionSection
                        key={criterion.id}
                        criterion={criterion}
                        isSpeaking={isSpeakingReviewText(criterion.rationale)}
                        onSpeak={onSpeak}
                        onStopSpeak={onStopSpeak}
                    />
                ))}

                {review.pace && (
                    <ReviewPaceSection
                        pace={review.pace}
                        open={paceOpen}
                        onToggle={() => setPaceOpen((open) => !open)}
                    />
                )}

                {termCandidates.length > 0 && (
                    <ReviewTermCandidatesSection
                        terms={termCandidates}
                        savedTermIds={savedTermIds}
                        savingTerm={savingTerm}
                        onSave={handleSaveTerm}
                        onArchive={handleArchiveTerm}
                    />
                )}

                {nextActions.length > 0 && (
                    <ReviewNextActionsSection actions={nextActions} />
                )}
            </div>
        </div>
        </TooltipProvider>
    );
}

function ReviewPaceSection({
    pace,
    open,
    onToggle,
}: {
    pace: NonNullable<RoleplayReview["pace"]>;
    open: boolean;
    onToggle: () => void;
}) {
    return (
        <section className="px-5 py-5 sm:px-6">
            <button
                type="button"
                onClick={onToggle}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                aria-expanded={open}
            >
                <Clock3 className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                    <h4 className="text-[12px] font-black uppercase tracking-[0.18em] text-primary"><AdaptiveText id="chat.conversationPace" /></h4>
                    <p className="mt-1 text-sm text-muted-foreground/85">
                        Typical response {formatPaceTime(pace.medianActiveMs)} · expected {formatPaceTime(pace.medianTargetMs)}
                    </p>
                </div>
                <div className="flex items-center gap-3 pt-px">
                    <span className="whitespace-nowrap text-sm font-bold text-foreground">
                        <span className="hidden sm:inline">{pace.onPaceTurns} of {pace.eligibleTurns} turns on pace</span>
                        <span className="sm:hidden">{pace.onPaceTurns}/{pace.eligibleTurns} on pace</span>
                    </span>
                    <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90 text-primary")} />
                </div>
            </button>

            <AnimatePresence initial={false}>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: "easeOut" }}
                        className="mt-5 grid gap-3 pl-8"
                    >
                        {pace.turns.map((turn) => {
                            const meta = paceBandMeta(turn.band);
                            return (
                                <div key={turn.turnIndex} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                                    <span className="text-xs font-bold tabular-nums text-primary">{String(turn.turnIndex).padStart(2, "0")}</span>
                                    <span className="text-muted-foreground">
                                        {formatPaceTime(turn.activeMs)} / {formatPaceTime(turn.targetMs)}
                                        {turn.assisted && <span className="ml-2 text-xs">· assisted</span>}
                                    </span>
                                    <span className={cn("text-xs font-bold", meta.className)}>{meta.label}</span>
                                </div>
                            );
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
}

function formatPaceTime(ms: number) {
    return `${Math.max(0, Math.round(ms / 1000))}s`;
}

function paceBandMeta(band: NonNullable<RoleplayReview["pace"]>["turns"][number]["band"]) {
    switch (band) {
        case "fluid":
            return { label: "Fluid", className: "text-success-foreground" };
        case "on_pace":
            return { label: "On pace", className: "text-primary" };
        case "deliberate":
            return { label: "Took a moment", className: "text-learning-warning-foreground" };
        case "stalled":
            return { label: "Lost the flow", className: "text-rose-500" };
    }
}

function ReviewTermCandidatesSection({
    terms,
    savedTermIds,
    savingTerm,
    onSave,
    onArchive,
}: {
    terms: RoleplayReviewTermCandidate[];
    savedTermIds: Map<string, Id<"terms">>;
    savingTerm: string | null;
    onSave: (candidate: RoleplayReviewTermCandidate) => Promise<void>;
    onArchive: (candidate: RoleplayReviewTermCandidate) => Promise<void>;
}) {
    return (
        <section className="px-5 py-5 sm:px-6">
            <div className="flex items-center gap-3 text-primary">
                <BookOpen className="size-5 shrink-0" />
                <h4 className="text-[12px] font-black uppercase tracking-[0.18em]"><AdaptiveText id="chat.fromConversation" /></h4>
            </div>
            <div className="mt-5 grid gap-5">
                {terms.map((candidate) => {
                    const termKey = candidate.term.toLowerCase();
                    const isSaved = savedTermIds.has(termKey);
                    const isSaving = savingTerm === termKey;
                    return (
                        <div key={termKey} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                            <div className="min-w-0">
                                <p className="text-[15px] font-black leading-5 tracking-tight text-foreground">{candidate.term}</p>
                                <p className="mt-1 max-w-[38rem] text-sm leading-5 text-muted-foreground/85">{candidate.meaning}</p>
                            </div>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <button
                                        type="button"
                                        onClick={() => (isSaved ? onArchive(candidate) : onSave(candidate))}
                                        disabled={isSaving}
                                        aria-label={isSaved ? `Archive ${candidate.term}` : `Save ${candidate.term}`}
                                        className={cn(
                                            "grid size-8 shrink-0 place-items-center transition-colors duration-200 active:scale-95",
                                            isSaved
                                                ? "text-primary"
                                                : "text-muted-foreground hover:text-primary",
                                            isSaving && "cursor-wait",
                                        )}
                                    >
                                        {isSaving ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : isSaved ? (
                                            <Bookmark className="size-4 fill-current" />
                                        ) : (
                                            <Bookmark className="size-4" />
                                        )}
                                    </button>
                                </TooltipTrigger>
                                <TooltipContent side="top" sideOffset={8}>
                                    {isSaved ? "Archive term" : "Save to terms"}
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

function ReviewNextActionsSection({ actions }: { actions: NonNullable<RoleplayReview["nextActions"]> }) {
    return (
        <section className="px-5 py-5 sm:px-6">
            <div className="flex items-center gap-3 text-primary">
                <Clock3 className="size-5 shrink-0" />
                <h4 className="text-[12px] font-black uppercase tracking-[0.18em]"><AdaptiveText id="chat.nextActions" /></h4>
            </div>
            <div className="mt-5 grid gap-5">
                {actions.map((action, index) => (
                    <div
                        key={action.title}
                        className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-3"
                    >
                        <span className="pt-0.5 font-mono text-xs font-bold text-primary">0{index + 1}</span>
                        <div className="min-w-0">
                            <p className="text-[15px] font-black leading-5 tracking-tight text-foreground">{action.title}</p>
                            {action.detail && (
                                <p className="mt-1.5 text-sm leading-5 text-muted-foreground/85">{action.detail}</p>
                            )}
                        </div>
                        <span className="mt-0.5 shrink-0 font-mono text-xs font-bold text-primary">
                            {action.count}x
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}

function getReviewTermCandidates(review: RoleplayReview): RoleplayReviewTermCandidate[] {
    return review.termCandidates?.slice(0, 4) ?? [];
}

function getReviewNextActions(review: RoleplayReview): NonNullable<RoleplayReview["nextActions"]> {
    return review.nextActions?.slice(0, 2) ?? [];
}

function normalizeReviewCriteria(review: RoleplayReview) {
    const order = ["comprehension", "response", "expression"] as const;
    return order.map((id) => {
        const criterion = review.criteria.find((candidate) => candidate.id === id);
        if (!criterion) throw new Error(`Missing roleplay review criterion: ${id}`);
        return { ...criterion, score: normalizeReviewScore(criterion.score) };
    });
}

function CriterionGauge({ criterion }: { criterion: ReturnType<typeof normalizeReviewCriteria>[number] }) {
    const score = normalizeReviewScore(criterion.score);
    const tone = getReviewScoreBand(score).tone;
    const label = criterionGaugeLabel(criterion.id);
    const description = criterionGaugeDescription(criterion.id);

    return (
        <div className="flex flex-col items-center gap-3 p-3">
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        aria-label={`${label}: ${description}`}
                        className="min-h-8 max-w-full rounded-md px-1.5 text-center text-[11px] font-bold uppercase leading-4 tracking-[0.12em] text-primary underline-offset-4 transition-colors hover:text-foreground hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                        {label}
                    </button>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={8}>
                    {description}
                </TooltipContent>
            </Tooltip>
            <ReviewScoreGauge score={score} tone={tone} size="xl" />
        </div>
    );
}

function criterionGaugeLabel(id: ReturnType<typeof normalizeReviewCriteria>[number]["id"]) {
    switch (id) {
        case "comprehension":
            return "Comprehension";
        case "response":
            return "Response";
        case "expression":
            return "Expression";
    }
}

function criterionGaugeDescription(id: ReturnType<typeof normalizeReviewCriteria>[number]["id"]) {
    switch (id) {
        case "comprehension":
            return "How well you understood the speaker, situation, options, and what the task required.";
        case "response":
            return "How well your replies moved the real-world task forward and got the job done.";
        case "expression":
            return "How natural, idiomatic, and level-appropriate your phrasing sounded in the moment.";
    }
}

function CriterionSection({
    criterion,
    isSpeaking,
    onSpeak,
    onStopSpeak,
}: {
    criterion: ReturnType<typeof normalizeReviewCriteria>[number];
    isSpeaking: boolean;
    onSpeak: (text: string) => void;
    onStopSpeak: () => void;
}) {
    const [translationOpen, setTranslationOpen] = useState(false);
    const translation = criterion.rationaleTranslation ?? "English translation is not available for this older review.";

    const handleTranslate = async () => {
        if (translationOpen) { setTranslationOpen(false); return; }
        setTranslationOpen(true);
    };

    return (
        <div className="px-5 py-5 sm:px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary">
                {criterion.label}
            </p>
            <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
                {criterion.rationale}
            </p>
            <div className="-ml-2 mt-1 flex items-center">
                <ReviewActionButton
                    label={isSpeaking ? "Stop" : "Listen"}
                    isActive={isSpeaking}
                    onClick={() => isSpeaking ? onStopSpeak() : onSpeak(criterion.rationale)}
                >
                    {isSpeaking ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </ReviewActionButton>
                <ReviewActionButton
                    label={translationOpen ? "Hide translation" : "Translate"}
                    isActive={translationOpen}
                    onClick={handleTranslate}
                >
                    <Languages className="size-4" />
                </ReviewActionButton>
            </div>
            <AnimatePresence initial={false}>
                {translationOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="overflow-hidden"
                    >
                        <div className="mt-2 border-t border-border/50 pt-3">
                            <div className="rounded-lg bg-muted px-3 py-2.5 text-sm leading-relaxed dark:bg-secondary/50">
                                <span className="text-foreground">{translation}</span>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function ReviewActionButton({
    children,
    label,
    isActive,
    isLoading,
    onClick,
}: {
    children: React.ReactNode;
    label: string;
    isActive?: boolean;
    isLoading?: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className={cn(
                "grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                isActive && "text-primary",
            )}
        >
            {isLoading ? <Loader2 className="size-4 animate-spin" /> : children}
        </button>
    );
}



function SessionHistoryDialog({
    anchor,
    items,
    status,
    currentLanguage,
    onLoadMore,
    onClose,
    onOpenItem,
}: {
    anchor: React.RefObject<HTMLElement | null>;
    items: CoachSessionHistoryItem[];
    status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
    currentLanguage: LanguageCode;
    onLoadMore: () => void;
    onClose: () => void;
    onOpenItem: (item: CoachSessionHistoryItem) => void;
}) {
    const groups = groupSessionHistory(items);

    return (
        <div
            className="fixed inset-0 z-[140]"
            onMouseDown={onClose}
        >
            <motion.div
                aria-hidden="true"
                className="absolute inset-0 bg-black/[0.13]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
            />
            <TriggerMorph anchor={anchor} anchorPosition="end" responsiveSheet
                role="dialog"
                aria-label="Session history"
                className={cn(SURFACE_CARD, "fixed bottom-0 left-0 h-[min(88dvh,42rem)] w-full overflow-hidden rounded-b-none rounded-t-3xl border-x-0 border-b-0 bg-card shadow-2xl sm:bottom-auto sm:left-auto sm:h-[min(78vh,42rem)] sm:w-[min(32rem,calc(100vw-2rem))] sm:rounded-[1.75rem] sm:border [&>div]:flex [&>div]:h-full [&>div]:flex-col")}
                onMouseDown={(event) => event.stopPropagation()}
            >
                <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/25 sm:hidden" aria-hidden="true" />
                <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
                    <div>
                        <h2 className="text-base font-bold tracking-tight">Session history</h2>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full" onClick={onClose}>
                        <X className="size-4" />
                        <span className="sr-only">Close session history</span>
                    </Button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    <div className="space-y-5 p-3">
                        {status === "LoadingFirstPage" && (
                            <div className="flex items-center justify-center py-10 text-muted-foreground">
                                <Loader2 className="size-5 animate-spin" />
                            </div>
                        )}

                        {status !== "LoadingFirstPage" && items.length === 0 && (
                            <div className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center">
                                <p className="font-medium">No sessions yet</p>
                                <p className="mt-1 text-sm text-muted-foreground">Your readings and conversations will appear here.</p>
                            </div>
                        )}

                        {groups.map((group) => (
                            <section key={group.label}>
                                <h3 className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    {group.label}
                                </h3>
                                <div className="space-y-1.5">
                                    {group.items.map((item) => (
                                        <button
                                            key={item.coachSession.id}
                                            type="button"
                                            onClick={() => onOpenItem(item)}
                                            className="group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-muted/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                                        >
                                            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                                                {item.speakingSession ? <AudioLines className="size-4" /> : item.readingLabSession || item.conversationFocusPreview?.kind === "reading" ? <BookOpen className="size-4" /> : item.sceneDescriptionSession ? <ImageIcon className="size-4" /> : item.guidedLearningSession ? <BrainCircuit className="size-4" /> : item.conversationFocusPreview?.kind === "terms" ? <Bookmark className="size-4" /> : <MessageCircle className="size-4" />}
                                            </div>
                                            <div className="min-w-0 flex-1 overflow-hidden">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate text-sm font-semibold">
                                                        {item.speakingSession ? "Speak with L2" : item.readingLabSession ? "Reading Lab" : item.roleplaySession ? "Roleplay" : item.guidedLearningSession ? "Guided Learning" : item.sceneDescriptionSession ? "Describe a Scene" : item.conversationFocusPreview?.kind === "terms" ? "General Conversation · Terms" : item.conversationFocusPreview?.kind === "reading" ? "General Conversation · Reading" : "General Conversation"}
                                                    </span>
                                                    <span className="shrink-0 text-xs text-muted-foreground">
                                                        {formatClock(sessionHistoryTimestamp(item))}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 truncate text-sm leading-5 text-muted-foreground">
                                                    {sessionHistorySubtitle(item, currentLanguage)}
                                                </p>
                                            </div>
                                            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                                        </button>
                                    ))}
                                </div>
                            </section>
                        ))}

                        {(status === "CanLoadMore" || status === "LoadingMore") && (
                            <Button
                                type="button"
                                variant="outline"
                                className="h-10 w-full rounded-full"
                                onClick={onLoadMore}
                                disabled={status === "LoadingMore"}
                            >
                                {status === "LoadingMore" ? <Loader2 className="size-4 animate-spin" /> : "Load more"}
                            </Button>
                        )}
                    </div>
                </div>
            </TriggerMorph>
        </div>
    );
}

function sessionHistorySubtitle(item: CoachSessionHistoryItem, currentLanguage: LanguageCode) {
    if (item.speakingSession) {
        const seconds = item.speakingSession.finalUsageSeconds;
        const duration = item.speakingSession.source === "external" ? "Imported" : seconds === undefined
            ? "Usage pending"
            : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
        return [
            item.speakingSession.mode === "planned_practice" ? "Speaking practice" : "Open conversation",
            duration,
        ].join(" · ");
    }
    const readingLabSession = item.readingLabSession;
    if (!readingLabSession && item.sceneDescriptionSession) {
        return [item.sceneDescriptionSession.title, item.sceneDescriptionSession.difficulty, item.sceneDescriptionSession.complexity].filter(Boolean).join(" · ");
    }
    if (!readingLabSession && item.guidedLearningSession) {
        return [item.guidedLearningSession.targetLabel, item.guidedLearningSession.difficulty].filter(Boolean).join(" · ");
    }
    if (!readingLabSession && item.roleplaySession) {
        return [item.roleplaySession.title, item.roleplaySession.setting].filter(Boolean).join(" · ");
    }
    if (!readingLabSession) {
        if (item.conversationFocusPreview?.kind === "terms") {
            const focus = item.conversationFocusPreview;
            const labels = focus.labels;
            const terms = `${labels.slice(0, 3).join(" · ")}${labels.length > 3 ? ` +${labels.length - 3}` : ""}`;
            return [terms, focus.language !== currentLanguage ? LANGUAGES[focus.language].label : null].filter(Boolean).join(" · ");
        }
        if (item.conversationFocusPreview?.kind === "reading") {
            const focus = item.conversationFocusPreview;
            return [focus.title, focus.language !== currentLanguage ? LANGUAGES[focus.language].label : null].filter(Boolean).join(" · ");
        }
        return `${item.coachSession.turnCount} ${item.coachSession.turnCount === 1 ? "turn" : "turns"}`;
    }
    const format = readingLabSession.format;
    const topic = readingLabSession.topic || readingLabSession.title;
    const minutes = readingLabSession.estimatedReadTime ? Math.max(1, Math.round(readingLabSession.estimatedReadTime / 60)) : null;
    return [format, topic, minutes ? `${minutes} min read` : null].filter(Boolean).join(" · ");
}

function groupSessionHistory(items: CoachSessionHistoryItem[]) {
    const groups = new Map<string, CoachSessionHistoryItem[]>();
    for (const item of items) {
        const label = formatHistoryDate(sessionHistoryTimestamp(item));
        groups.set(label, [...(groups.get(label) ?? []), item]);
    }
    return Array.from(groups.entries()).map(([label, groupedItems]) => ({ label, items: groupedItems }));
}

function sessionHistoryTimestamp(item: CoachSessionHistoryItem) {
    return item.coachSession.updatedAt;
}

function GeneralConversationQuickActionDock({
    open,
    disabled,
    onToggle,
    onAction,
}: {
    open: boolean;
    disabled: boolean;
    onToggle: () => void;
    onAction: (action: GeneralConversationQuickAction) => void;
}) {
    return (
        <CoachActionDock
            open={open}
            disabled={disabled}
            actions={GENERAL_CONVERSATION_QUICK_ACTIONS}
            closedIcon={Wrench}
            openLabel="Hide quick actions"
            closedLabel="Show quick actions"
            onToggle={onToggle}
            onAction={onAction}
        />
    );
}

function formatHistoryDate(timestamp: number) {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (isSameDay(date, today)) return "Today";
    if (isSameDay(date, yesterday)) return "Yesterday";
    return date.toLocaleDateString(undefined, { month: "long", day: "numeric" });
}

function formatClock(timestamp: number) {
    return new Date(timestamp).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function isSameDay(a: Date, b: Date) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
