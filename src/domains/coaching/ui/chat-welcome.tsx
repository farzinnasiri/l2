"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, BookOpen, BrainCircuit, ChevronRight, Images, Loader2, MessageSquareText, UsersRound, X } from "lucide-react";
import { FEATURES } from "@/constants/features";
import { HomeGreeting } from "@/domains/coaching/ui/chat-greeting";
import { firstName, type DashboardData } from "@/domains/coaching/ui/chat-home-data";
import { selectHomeGreeting } from "@/domains/coaching/chat-home-model";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { rememberCompanionOrigin } from "@/platform/sensory/l2-face/companion-flight";
import type { L2Expression } from "@/platform/sensory/model";
import type { ProactiveInvitation } from "@/domains/l2-presence/model";
import type { CoachQuickAction } from "@/domains/coaching/model-runtime";
import { createWideEvent } from "@/platform/observability/wide-events";
import styles from "./chat-welcome.module.css";

const HOME_PROMPTS = [
  { label: "Plan my next 10 minutes", message: "Based on my current Home plan, what should I do in the next 10 minutes?", quickAction: "home_next" as const },
  { label: "Give me the small version", message: "Give me the smallest useful version of today's plan.", quickAction: "home_minimum" as const },
];

function useMascotGaze() {
  const reduceMotion = useReducedMotion();
  const faceRef = useRef<HTMLButtonElement>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const idleTimer = useRef<number | null>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    if (reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;
    const reset = () => {
      setGaze({ x: 0, y: 0 });
      setWatching(false);
    };
    const handlePointerMove = (event: PointerEvent) => {
      const previous = lastPoint.current;
      if (!previous) {
        lastPoint.current = { x: event.clientX, y: event.clientY };
        return;
      }
      if (Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 26) return;
      lastPoint.current = { x: event.clientX, y: event.clientY };
      const rect = faceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      setGaze({
        x: Math.max(-1, Math.min(1, (event.clientX - centerX) / (window.innerWidth * 0.34))),
        y: Math.max(-1, Math.min(1, (event.clientY - centerY) / (window.innerHeight * 0.34))),
      });
      setWatching(true);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(reset, 900);
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("blur", reset);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    };
  }, [reduceMotion]);

  return { faceRef, gaze, watching };
}

export function ChatWelcome({
  data,
  expression,
  proactiveInvitation,
  proactiveStarting,
  onAcceptProactive,
  onDismissProactive,
  onSupersedeProactive,
  showPlanningInvitation,
  onOpenPlanning,
  onPrompt,
}: {
  data: DashboardData | null | undefined;
  expression: L2Expression;
  proactiveInvitation?: ProactiveInvitation | null;
  proactiveStarting?: boolean;
  onAcceptProactive?: () => void;
  onDismissProactive?: () => void;
  onSupersedeProactive?: () => void;
  showPlanningInvitation?: boolean;
  onOpenPlanning?: () => void;
  onPrompt: (message: string, quickAction: CoachQuickAction) => void;
}) {
  const { language, learningProfileId } = useLanguage();
  const { user } = useAuth();
  const { learner } = useOnboarding();
  const [coachOpen, setCoachOpen] = useState(false);
  const trackedPlanningInvitation = useRef<string | null>(null);
  const { faceRef, gaze, watching } = useMascotGaze();
  useEffect(() => () => rememberCompanionOrigin(faceRef.current), [faceRef]);
  const now = new Date();
  const greeting = data ? selectHomeGreeting({
    firstName: firstName(learner?.displayName) ?? firstName(user?.displayName),
    language,
    battery: data.learningPlan.languageBattery,
    todayActivity: data.todayActivity,
    daysSinceActivity: data.daysSinceActivity,
    localDateKey: now.toLocaleDateString("en-CA"),
    localDay: now.getDay(),
    localHour: now.getHours(),
  }) : null;

  useEffect(() => {
    if (
      !showPlanningInvitation ||
      !learningProfileId ||
      trackedPlanningInvitation.current === learningProfileId
    ) return;
    trackedPlanningInvitation.current = learningProfileId;
    createWideEvent("plan_with_l2_interaction")
      .setUser(learningProfileId)
      .set("plan.interaction", "home_invitation_shown")
      .set("surface.kind", "chat_home")
      .success()
      .emit();
  }, [learningProfileId, showPlanningInvitation]);

  const openPlanning = () => {
    if (learningProfileId) {
      createWideEvent("plan_with_l2_interaction")
        .setUser(learningProfileId)
        .set("plan.interaction", "home_invitation_opened")
        .set("surface.kind", "chat_home")
        .success()
        .emit();
    }
    onOpenPlanning?.();
  };

  return (
    <div className={styles.welcome}>
      <div className={styles.coachPresence}>
        <motion.button
          ref={faceRef}
          type="button"
          layoutId="l2-speaking-face"
          transition={{ type: "spring", duration: 0.46, bounce: 0.14 }}
          data-l2-home-face=""
          className={styles.faceButton}
          aria-label="Ask L2 about today"
          aria-expanded={coachOpen || Boolean(proactiveInvitation)}
          onClick={() => {
            if (proactiveInvitation) onSupersedeProactive?.();
            setCoachOpen((open) => !open);
          }}
        >
          <L2Face expression={watching ? "wideEyed" : expression} gaze={gaze} size="companion" className={styles.face} />
        </motion.button>
        <AnimatePresence initial={false}>
          {proactiveInvitation ? (
            <motion.aside key="invitation" className={styles.coachBubble} aria-label="Conversation invitation from L2" initial={{ opacity: 0, transform: "translate3d(0,8px,0) scale(.97)" }} animate={{ opacity: 1, transform: "translate3d(0,0,0) scale(1)" }} exit={{ opacity: 0, transform: "translate3d(0,5px,0) scale(.98)" }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
              <span className="sr-only" role="status">{proactiveInvitation.text}</span>
              <button type="button" className={styles.invitationAction} onClick={onAcceptProactive} disabled={proactiveStarting}>
                <span>{proactiveInvitation.text}</span>
                <span className={styles.reply}>Reply {proactiveStarting ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRight className="size-3.5" />}</span>
              </button>
              <button type="button" className={styles.bubbleClose} onClick={onDismissProactive} aria-label="Dismiss L2 invitation"><X className="size-3.5" /></button>
            </motion.aside>
          ) : coachOpen ? (
            <motion.aside key="prompts" className={styles.coachBubble} aria-label="Ask L2 about today" initial={{ opacity: 0, transform: "translate3d(0,8px,0) scale(.97)" }} animate={{ opacity: 1, transform: "translate3d(0,0,0) scale(1)" }} exit={{ opacity: 0, transform: "translate3d(0,5px,0) scale(.98)" }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
              <p className={styles.bubbleTitle}>What should we do?</p>
              {HOME_PROMPTS.map((prompt) => <button key={prompt.quickAction} type="button" className={styles.prompt} onClick={() => { setCoachOpen(false); onPrompt(prompt.message, prompt.quickAction); }}>{prompt.label}<ArrowRight className="size-3.5" /></button>)}
              <button type="button" className={styles.bubbleClose} onClick={() => setCoachOpen(false)} aria-label="Close L2 suggestions"><X className="size-3.5" /></button>
            </motion.aside>
          ) : null}
        </AnimatePresence>
      </div>
      {greeting ? <HomeGreeting greeting={greeting} className={styles.greeting} /> : <h2 className={styles.greeting}>A little {LANGUAGES[language].label}?</h2>}
      {showPlanningInvitation && onOpenPlanning && (
        <button type="button" className={styles.planInvitation} onClick={openPlanning}>
          <span className={styles.planInvitationCopy}>
            <strong>Not sure what to practice?</strong>
            <span>Let’s figure it out together.</span>
          </span>
          <span className={styles.planInvitationAction}>
            Find my next step
            <ArrowRight className="size-3.5" />
          </span>
        </button>
      )}
    </div>
  );
}

type PracticeActions = {
  onStart: () => void;
  onStartRoleplay: () => void;
  onStartGuidedLearning: () => void;
  onStartSceneDescription?: () => void;
  onOpenPartners?: () => void;
};

function practiceChoices({ onStart, onStartRoleplay, onStartGuidedLearning, onStartSceneDescription, onOpenPartners }: PracticeActions) {
  return [
    { label: "Reading Lab", descriptionId: "practice.writeReading" as const, icon: BookOpen, tone: styles.readingIcon, onClick: onStart },
    { label: "Roleplay", descriptionId: "practice.actOutScene" as const, icon: MessageSquareText, tone: styles.roleplayIcon, onClick: onStartRoleplay },
    { label: "Learn with L2", descriptionId: "practice.buildSkill" as const, icon: BrainCircuit, tone: styles.guidedIcon, onClick: onStartGuidedLearning },
    { label: "Describe a Scene", description: "Turn what you notice into language.", icon: Images, tone: styles.sceneIcon, onClick: onStartSceneDescription },
    ...(FEATURES.PARTNERS_ENABLED ? [{ label: "Partners", description: "Someone to text in your learning language.", icon: UsersRound, tone: styles.partnersIcon, onClick: onOpenPartners }] : []),
  ];
}

export function ChatPracticeOptions({ onStart, onStartRoleplay, onStartGuidedLearning, onStartSceneDescription, onOpenPartners, onOpenProgress, onOpenPractice, onExpressionChange }: PracticeActions & {
  onOpenProgress?: () => void;
  onOpenPractice: () => void;
  onExpressionChange: (expression: L2Expression | null) => void;
}) {
  const choices = practiceChoices({ onStart, onStartRoleplay, onStartGuidedLearning, onStartSceneDescription, onOpenPartners }).slice(0, 4);
  return (
    <nav aria-label="Ways to practice" className={styles.options}>
      <div className={styles.practiceHeading}>
        <h2>Practice</h2>
        <div className={styles.practiceLinks}>
          <button type="button" className={styles.practiceLink} data-practice-open="" onClick={onOpenPractice}>Explore all <ChevronRight className="size-4" /></button>
        </div>
      </div>
      <div className={styles.choices}>
        {choices.map(({ label, icon: Icon, tone, onClick }) => (
          <button key={label} type="button" disabled={!onClick} onClick={onClick}
            onPointerEnter={() => onExpressionChange("excited")} onPointerLeave={() => onExpressionChange(null)}
            onFocus={() => onExpressionChange("excited")} onBlur={() => onExpressionChange(null)}
            className={styles.choice}>
            <span className={`${styles.choiceIcon} ${tone}`}><Icon className="size-5" strokeWidth={1.8} /></span>
            <span className={styles.choiceLabel}>{label}</span>
          </button>
        ))}
      </div>
      {onOpenProgress && (
        <button type="button" className={styles.progressPreview} data-progress-open="" onClick={onOpenProgress}>
          Your progress
          <ArrowDown className="size-4" />
        </button>
      )}
    </nav>
  );
}

export function ChatPracticeSheet({ onStart, onStartRoleplay, onStartGuidedLearning, onStartSceneDescription, onOpenPartners, onClose }: PracticeActions & { onClose: (onClosed: () => void) => void }) {
  const choices = practiceChoices({ onStart, onStartRoleplay, onStartGuidedLearning, onStartSceneDescription, onOpenPartners });
  return (
    <>
      <h2 className={styles.practiceSheetTitle}>Practice</h2>
      <div className={styles.practiceSheetChoices}>
        {choices.map(({ label, descriptionId, description, icon: Icon, tone, onClick }) => (
          <button key={label} type="button" disabled={!onClick} className={styles.sheetChoice} onClick={() => { if (onClick) onClose(onClick); }}>
            <span className={`${styles.choiceIcon} ${tone}`}><Icon className="size-5" strokeWidth={1.8} /></span>
            <span className={styles.sheetChoiceCopy}>
              <strong>{label}</strong>
              <span>{descriptionId ? <AdaptiveText id={descriptionId} /> : description}</span>
            </span>
            {onClick ? <ChevronRight className="size-4 text-muted-foreground" /> : <span className="text-xs text-muted-foreground">Soon</span>}
          </button>
        ))}
      </div>
    </>
  );
}
