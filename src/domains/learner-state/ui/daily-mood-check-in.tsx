"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
} from "react";
import { useMutation, useQuery } from "convex/react";
import { usePathname } from "next/navigation";
import {
  BatteryLow,
  CloudRain,
  Meh,
  Smile,
  Zap,
  type LucideProps,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import {
  DAILY_MOOD_OPTIONS,
  dailyMoodQuestion,
  type DailyMood,
  type DailyMoodOption,
} from "@/domains/learner-state/mood";
import { FEATURES } from "@/constants/features";
import { cn } from "@/lib/utils";
import { localDateContext } from "@/platform/local-date";
import { createWideEvent } from "@/platform/observability/wide-events";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useAutoOverlay } from "@/platform/browser/auto-overlay-provider";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const MOOD_ICONS: Record<DailyMood, ComponentType<LucideProps>> = {
  very_low: CloudRain,
  low: BatteryLow,
  okay: Meh,
  good: Smile,
  very_good: Zap,
};

const PUBLIC_PATH_PREFIXES = [
  "/onboarding",
  "/welcome",
  "/login",
  "/sign-in",
  "/sign-up",
  "/verify-email",
];

type MoodStyle = CSSProperties & {
  "--mood-color": string;
  "--mood-soft": string;
};

function localDismissalKey(learningProfileId: string, localDate: string) {
  return `l2:daily-mood:dismissed:${learningProfileId}:${localDate}`;
}

function isLocallyDismissed(learningProfileId: string, localDate: string) {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(localDismissalKey(learningProfileId, localDate)) === "true";
  } catch {
    return false;
  }
}

function rememberLocalDismissal(learningProfileId: string, localDate: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(localDismissalKey(learningProfileId, localDate), "true");
  } catch {
    // Convex remains the durable source of truth when browser storage is unavailable.
  }
}

function moodEvent(
  learningProfileId: string,
  action: string,
  mood?: DailyMood,
) {
  const event = createWideEvent("daily_mood_check_in")
    .set("learning_profile.id", learningProfileId)
    .set("daily_mood.action", action);
  if (mood) event.set("daily_mood.value", mood);
  return event;
}

export function DailyMoodCheckInDialog({
  open,
  question,
  pendingMood,
  onDismiss,
  onSelect,
}: {
  open: boolean;
  question: string;
  pendingMood: DailyMood | null;
  onDismiss: () => void;
  onSelect: (mood: DailyMood) => void;
}) {
  const reduceMotion = useReducedMotion();
  const contentRef = useRef<HTMLDivElement>(null);
  const [previewMood, setPreviewMood] = useState<DailyMood | null>(null);
  const activeOption = DAILY_MOOD_OPTIONS.find((option) =>
    option.value === (pendingMood ?? previewMood));

  useEffect(() => {
    if (!open) setPreviewMood(null);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onDismiss()} soundVolume={0.72}>
      <DialogContent
        ref={contentRef}
        tabIndex={-1}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contentRef.current?.focus();
        }}
        sheet
        className="gap-0 overflow-hidden p-0 max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-2xl sm:rounded-2xl"
        overlayClassName="bg-black/45 backdrop-blur-[2px]"
      >
        <div className="relative overflow-hidden bg-primary-surface px-5 pb-5 pt-7 sm:px-7 sm:py-7">
          <motion.div
            aria-hidden="true"
            className="absolute -right-14 -top-16 size-44 rounded-full border border-primary/15"
            initial={reduceMotion ? false : { scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: MOTION_EASE_OUT }}
          />
          <div className="relative flex items-center gap-4 pr-8 sm:gap-5">
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
              className="shrink-0"
            >
              <L2Face
                expression={activeOption?.expression ?? "thinking"}
                size="card"
                className="!size-20 sm:!size-24"
              />
            </motion.div>
            <div className="min-w-0">
              <DialogTitle className="max-w-lg text-balance text-xl leading-tight tracking-[-0.025em] sm:text-2xl">
                {question}
              </DialogTitle>
            </div>
          </div>
        </div>

        <div className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6 sm:pt-5">
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-5" role="group" aria-label="How are you feeling today?">
            {DAILY_MOOD_OPTIONS.map((option, index) => (
              <MoodOptionButton
                key={option.value}
                option={option}
                index={index}
                pending={pendingMood === option.value}
                disabled={pendingMood !== null}
                reduceMotion={Boolean(reduceMotion)}
                onSelect={onSelect}
                onPreview={setPreviewMood}
              />
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MoodOptionButton({
  option,
  index,
  pending,
  disabled,
  reduceMotion,
  onSelect,
  onPreview,
}: {
  option: DailyMoodOption;
  index: number;
  pending: boolean;
  disabled: boolean;
  reduceMotion: boolean;
  onSelect: (mood: DailyMood) => void;
  onPreview: (mood: DailyMood | null) => void;
}) {
  const Icon = MOOD_ICONS[option.value];
  const style: MoodStyle = {
    "--mood-color": option.color,
    "--mood-soft": `color-mix(in oklch, ${option.color} 12%, var(--background))`,
  };
  return (
    <motion.button
      type="button"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduceMotion ? 0 : 0.035 * index, duration: 0.22, ease: MOTION_EASE_OUT }}
      whileTap={reduceMotion || disabled ? undefined : { scale: 0.985 }}
      disabled={disabled}
      aria-label={option.accessibleLabel}
      aria-pressed={pending}
      onClick={() => onSelect(option.value)}
      onPointerEnter={() => onPreview(option.value)}
      onPointerLeave={() => onPreview(null)}
      onFocus={() => onPreview(option.value)}
      onBlur={() => onPreview(null)}
      style={style}
      className={cn(
        "group col-span-2 flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center outline-none transition-[border-color,background-color,box-shadow,opacity] duration-[var(--duration-fast)] sm:col-span-1 sm:min-h-28",
        index >= 3 && "col-span-3 sm:col-span-1",
        "border-[color:color-mix(in_oklch,var(--mood-color)_28%,var(--border))] bg-[var(--mood-soft)]",
        "hover:border-[color:var(--mood-color)] hover:shadow-xs focus-visible:ring-2 focus-visible:ring-[var(--mood-color)] focus-visible:ring-offset-2",
        "disabled:cursor-wait disabled:opacity-55",
        pending && "border-[color:var(--mood-color)] opacity-100 shadow-sm ring-2 ring-[var(--mood-color)] ring-offset-2",
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-background/80 text-[var(--mood-color)] shadow-xs transition-transform duration-[var(--duration-fast)] group-hover:-translate-y-0.5">
        <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="text-pretty text-xs font-semibold leading-4 text-foreground sm:text-sm sm:leading-5">
        {option.label}
      </span>
    </motion.button>
  );
}

export function DailyMoodCheckIn() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { learner } = useOnboarding();
  const { learningProfileId, profile, loading } = useLanguage();
  const respond = useMutation(api.domains.learner_state.mood_interface.respond);
  const { playSound } = useSoundEffects();
  const [dateContext, setDateContext] = useState(() => ({
    ...localDateContext(),
    localHour: new Date().getHours(),
  }));
  const [resolved, setResolved] = useState(false);
  const [pendingMood, setPendingMood] = useState<DailyMood | null>(null);
  const openedFor = useRef<string | null>(null);
  const profileId = learningProfileId ? String(learningProfileId) : null;
  const publicPath = pathname === "/" || pathname === "/life" || pathname.startsWith("/assessment") || PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  // The check-in waits for Home. A deep link straight into Practice, a
  // Reading or a Term is a task already chosen; it is never interrupted.
  const homeArrival = pathname === "/home" || pathname === "/chat";
  // The first Home after setup leads with one useful first action, so the
  // check-in starts from the learner's second day.
  const firstDay = profile ? localDateContext(new Date(profile.createdAt)).localDate === dateContext.localDate : false;
  const queryEnabled = FEATURES.DAILY_MOOD_CHECK_IN_ENABLED
    && homeArrival
    && !firstDay
    && Boolean(user && learningProfileId && profile?.setupStatus === "completed" && !publicPath);
  const checkIn = useQuery(
    api.domains.learner_state.mood_interface.getForToday,
    queryEnabled && learningProfileId
      ? {
          learningProfileId,
          localDate: dateContext.localDate,
          timeZone: dateContext.timeZone,
        }
      : "skip",
  );
  const locallyDismissed = profileId
    ? isLocallyDismissed(profileId, dateContext.localDate)
    : false;
  const eligible = queryEnabled
    && !loading
    && !resolved
    && checkIn === null
    && !locallyDismissed;
  const participates = queryEnabled
    && !loading
    && !resolved
    && (checkIn === undefined || checkIn === null)
    && !locallyDismissed;
  const overlayId = `daily-mood:${profileId ?? "none"}:${dateContext.localDate}`;
  const {
    granted: overlayGranted,
    consume: consumeOverlay,
    complete: completeOverlay,
  } = useAutoOverlay(overlayId, participates, "dailyMood");
  const open = overlayGranted && (eligible || pendingMood !== null);
  const question = useMemo(() => dailyMoodQuestion({
    learnerName: learner?.displayName ?? user?.displayName,
    learningProfileId: profileId ?? "none",
    localDate: dateContext.localDate,
    localHour: dateContext.localHour,
  }), [dateContext.localDate, dateContext.localHour, learner?.displayName, profileId, user?.displayName]);

  useEffect(() => {
    const refreshDate = () => {
      if (document.visibilityState !== "visible") return;
      const next = localDateContext();
      const localHour = new Date().getHours();
      setDateContext((current) => current.localDate === next.localDate
          && current.timeZone === next.timeZone
          && current.localHour === localHour
        ? current
        : { ...next, localHour });
    };
    document.addEventListener("visibilitychange", refreshDate);
    window.addEventListener("focus", refreshDate);
    return () => {
      document.removeEventListener("visibilitychange", refreshDate);
      window.removeEventListener("focus", refreshDate);
    };
  }, []);

  useEffect(() => {
    setResolved(false);
    setPendingMood(null);
  }, [profileId, dateContext.localDate]);

  useEffect(() => {
    if (!open || openedFor.current === overlayId || !profileId) return;
    openedFor.current = overlayId;
    consumeOverlay();
    moodEvent(profileId, "opened").success().emit();
  }, [consumeOverlay, open, overlayId, profileId]);

  const dismiss = () => {
    if (!profileId || pendingMood) return;
    setResolved(true);
    rememberLocalDismissal(profileId, dateContext.localDate);
    completeOverlay();
    moodEvent(profileId, "dismissed").success().emit();
    if (!learningProfileId) return;
    void respond({
      learningProfileId,
      localDate: dateContext.localDate,
      timeZone: dateContext.timeZone,
      response: "dismissed",
    }).catch((error) => {
      moodEvent(profileId, "dismiss_persistence_failed")
        .failure(error instanceof Error ? error : "Could not save mood dismissal", "daily-mood-dismiss-failed")
        .emit();
    });
  };

  const selectMood = async (mood: DailyMood) => {
    if (!learningProfileId || !profileId || pendingMood) return;
    setPendingMood(mood);
    playSound("interaction.toggle");
    moodEvent(profileId, "selected", mood).success().emit();
    try {
      await respond({
        learningProfileId,
        localDate: dateContext.localDate,
        timeZone: dateContext.timeZone,
        response: mood,
      });
      await new Promise((resolve) => window.setTimeout(resolve, 180));
      setResolved(true);
      completeOverlay();
    } catch (error) {
      setPendingMood(null);
      moodEvent(profileId, "selection_failed", mood)
        .failure(error instanceof Error ? error : "Could not save daily mood", "daily-mood-save-failed")
        .emit();
      toast.error("I couldn’t save that. Try once more.");
      playSound("notification.error");
    }
  };

  if (!FEATURES.DAILY_MOOD_CHECK_IN_ENABLED) return null;
  return (
    <DailyMoodCheckInDialog
      open={open}
      question={question}
      pendingMood={pendingMood}
      onDismiss={dismiss}
      onSelect={(mood) => void selectMood(mood)}
    />
  );
}
