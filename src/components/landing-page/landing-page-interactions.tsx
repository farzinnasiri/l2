"use client";

import {
  ArrowDown,
  ArrowRight,
  BellRing,
  BookOpenText,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Flame,
  Headphones,
  MessageCircle,
  Moon,
  RefreshCw,
  TimerReset,
  Trophy,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import {
  L2_EXPRESSIONS,
  L2_EXPRESSION_LABELS,
  L2Face,
  type L2Expression,
} from "@/platform/sensory/l2-face/l2-face";
import { LANGUAGES, type LanguageCode } from "@/domains/learning-profile/languages";
import {
  LANDING_LANGUAGE_STORAGE_KEY,
  LANDING_LANGUAGE_PROFILES,
  parseLandingLanguagePreference,
  serializeLandingLanguagePreference,
} from "./landing-language";
import { teachingPillarIndex } from "./landing-page-scroll";
import styles from "./landing-page.module.css";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const MOOD_TYPE_MS = 26;
const NARRATOR_MOOD_EVENT = "l2-narrator-mood";

type LandingLanguageContextValue = {
  language: LanguageCode;
  chooseLanguage: (language: LanguageCode) => void;
  openLanguagePicker: () => void;
};

const LandingLanguageContext = createContext<LandingLanguageContextValue | null>(null);

function useLandingLanguage() {
  const value = useContext(LandingLanguageContext);
  if (!value) throw new Error("Landing language components require LandingLanguageProvider");
  return value;
}

export function LandingLanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<LanguageCode>("it");
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LANDING_LANGUAGE_STORAGE_KEY);
      const preferredLanguage = parseLandingLanguagePreference(stored);
      if (preferredLanguage) {
        setLanguage(preferredLanguage);
        return;
      }
      window.localStorage.removeItem(LANDING_LANGUAGE_STORAGE_KEY);
    } catch {
      // The picker still works when storage is unavailable; the choice simply will not persist.
    }
    setPickerOpen(true);
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [pickerOpen]);

  function chooseLanguage(nextLanguage: LanguageCode) {
    setLanguage(nextLanguage);
    setPickerOpen(false);
    try {
      window.localStorage.setItem(
        LANDING_LANGUAGE_STORAGE_KEY,
        serializeLandingLanguagePreference(nextLanguage),
      );
    } catch {
      // Storage may be disabled in private browsing. Keep the in-memory choice for this visit.
    }
  }

  return (
    <LandingLanguageContext.Provider
      value={{ language, chooseLanguage, openLanguagePicker: () => setPickerOpen(true) }}
    >
      <div className={styles.page} data-language={language}>
        <LandingLanguageAtmosphere language={language} />
        {children}
        <AnimatePresence>
          {pickerOpen ? (
            <LanguagePicker language={language} onChoose={chooseLanguage} />
          ) : null}
        </AnimatePresence>
      </div>
    </LandingLanguageContext.Provider>
  );
}

function LandingLanguageAtmosphere({ language }: { language: LanguageCode }) {
  const reduceMotion = useReducedMotion();
  const profile = LANDING_LANGUAGE_PROFILES.find((item) => item.code === language) ?? LANDING_LANGUAGE_PROFILES[0];

  return (
    <div className={styles.languageAtmosphere} aria-hidden="true">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={language}
          className={styles.languageGlyphSet}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, scale: 1.015 }}
          transition={{ duration: reduceMotion ? 0 : 0.48, ease: EASE_OUT }}
          lang={language}
        >
          {profile.glyphs.map((glyph, index) => (
            <span key={`${glyph}-${index}`}>{glyph}</span>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function LandingLanguageIndicator() {
  const { language, openLanguagePicker } = useLandingLanguage();
  const profile = LANDING_LANGUAGE_PROFILES.find((item) => item.code === language) ?? LANDING_LANGUAGE_PROFILES[0];

  return (
    <button
      type="button"
      className={styles.headerLanguage}
      onClick={openLanguagePicker}
      aria-label={`Change learning language. Currently ${LANGUAGES[language].label}`}
    >
      <span aria-hidden="true">{LANGUAGES[language].flag}</span>
      <span>{LANGUAGES[language].nativeLabel}</span>
      <span className={styles.headerLanguageCue}>{profile.culturalNotes[0]}</span>
    </button>
  );
}

type NarratorMoodDetail = {
  expression: L2Expression;
  source: HTMLElement;
  side?: "left" | "right";
};

function publishNarratorMood(
  source: HTMLElement | null,
  expression: L2Expression,
  side?: "left" | "right",
) {
  if (!source) return;
  window.dispatchEvent(
    new CustomEvent<NarratorMoodDetail>(NARRATOR_MOOD_EVENT, {
      detail: { expression, source, side },
    }),
  );
}

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-16% 0px" }}
      transition={{ duration: reduceMotion ? 0 : 0.5, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Floating narrator — one L2, following the page                      */
/* ------------------------------------------------------------------ */

function expressionFromElement(element: HTMLElement | undefined): L2Expression {
  const candidate = element?.dataset.l2Expression as L2Expression | undefined;
  return candidate && L2_EXPRESSIONS.includes(candidate) ? candidate : "happy";
}

export function FloatingNarrator() {
  const reduceMotion = Boolean(useReducedMotion());
  const [visible, setVisible] = useState(false);
  const [expression, setExpression] = useState<L2Expression>("thinking");
  const [side, setSide] = useState<"left" | "right">("right");

  useEffect(() => {
    let frame = 0;

    function updateNarrator() {
      frame = 0;
      const hero = document.querySelector<HTMLElement>(
        "#main-content section:first-child",
      );
      const main = document.querySelector<HTMLElement>("#main-content");
      const footer = document.querySelector<HTMLElement>("footer");
      if (!hero || !main) return;
      const isPastHero = hero.getBoundingClientRect().bottom <= 0;
      const footerHasEntered = Boolean(
        footer && footer.getBoundingClientRect().top <= window.innerHeight * 0.9,
      );
      const shouldBeVisible = isPastHero && !footerHasEntered;
      setVisible((current) => (current === shouldBeVisible ? current : shouldBeVisible));
      if (!shouldBeVisible) return;

      const readingLine = window.innerHeight * 0.48;
      const targets = Array.from(
        main.querySelectorAll<HTMLElement>("[data-l2-expression]"),
      ).filter((target) => target.getClientRects().length > 0);
      if (targets.length === 0) return;

      const containing = targets
        .filter((target) => {
          const bounds = target.getBoundingClientRect();
          return bounds.top <= readingLine && bounds.bottom > readingLine;
        })
        .sort(
          (first, second) =>
            first.getBoundingClientRect().height - second.getBoundingClientRect().height,
        )[0];
      const nearest =
        containing ??
        targets.reduce((closest, target) => {
          const bounds = target.getBoundingClientRect();
          const closestBounds = closest.getBoundingClientRect();
          const distance = Math.abs(bounds.top + bounds.height / 2 - readingLine);
          const closestDistance = Math.abs(
            closestBounds.top + closestBounds.height / 2 - readingLine,
          );
          return distance < closestDistance ? target : closest;
        }, targets[0]);
      const nextExpression = expressionFromElement(nearest);
      setExpression((current) => (current === nextExpression ? current : nextExpression));
    }

    function scheduleUpdate() {
      if (frame) return;
      frame = window.requestAnimationFrame(updateNarrator);
    }

    function handleMoodChange(event: Event) {
      const { expression: nextExpression, source, side: nextSide } = (
        event as CustomEvent<NarratorMoodDetail>
      ).detail;
      const bounds = source.getBoundingClientRect();
      const readingLine = window.innerHeight * 0.48;
      if (bounds.top <= readingLine && bounds.bottom > readingLine) {
        setExpression(nextExpression);
        if (nextSide) setSide(nextSide);
      }
    }

    scheduleUpdate();
    window.addEventListener(NARRATOR_MOOD_EVENT, handleMoodChange);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(NARRATOR_MOOD_EVENT, handleMoodChange);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  return (
    <motion.aside
      layout="position"
      className={styles.floatingNarrator}
      data-visible={visible}
      data-side={side}
      initial={false}
      animate={
        visible
          ? { opacity: 1, x: 0, y: 0, rotate: 0 }
          : { opacity: 0, x: reduceMotion ? 0 : 96, y: reduceMotion ? 0 : 18, rotate: reduceMotion ? 0 : 10 }
      }
      transition={{
        duration: reduceMotion ? 0 : visible ? 0.36 : 0.24,
        ease: EASE_OUT,
        layout: { duration: reduceMotion ? 0 : 0.44, ease: EASE_OUT },
      }}
      aria-hidden="true"
    >
      <L2Face
        expression={expression}
        size="guide"
        className={styles.floatingNarratorFace}
      />
    </motion.aside>
  );
}

/* ------------------------------------------------------------------ */
/* Hero — The Living Teacher                                            */
/* ------------------------------------------------------------------ */

type SceneState = "greeting" | "pitch" | "invite";
type CaptureState = "idle" | "explained" | "saved" | "autosaved";
type InterruptState = "none" | "wait" | "noticed";
type FieldSignal = "phrase" | "save";

const SCENE_DURATIONS: Record<SceneState, number> = {
  greeting: 1900,
  pitch: 2400,
  invite: 0,
};
const AUTO_SAVE_DELAY_MS = 12000;
const SAVED_LINE_HOLD_MS = 2100;
const OVERRIDE_HOLD_MS = 2400;

function greetingForHour(hour: number): string {
  if (hour < 5 || hour >= 22) return "Hey, night owl.";
  if (hour < 12) return "Good morning.";
  if (hour < 18) return "Good afternoon.";
  return "Good evening.";
}

const FACE_PLAY: Array<{ expression: L2Expression; quip: string }> = [
  { expression: "happy", quip: "Yes?" },
  { expression: "excited", quip: "Ooh! Again, again!" },
  { expression: "angry", quip: "Hey. Easy with the finger." },
  { expression: "sideEye", quip: "I saw that." },
  { expression: "surprised", quip: "Oh! Hello." },
  { expression: "winking", quip: "Careful. I'll remember this too." },
  { expression: "pokerFace", quip: "Very serious teacher." },
  { expression: "playful", quip: "Okay. That one tickled." },
];

function LanguagePicker({
  language,
  onChoose,
}: {
  language: LanguageCode;
  onChoose: (language: LanguageCode) => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={styles.languagePickerBackdrop}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT }}
    >
      <motion.section
        className={styles.languagePicker}
        role="dialog"
        aria-modal="true"
        aria-labelledby="landing-language-title"
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.99 }}
        transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE_OUT }}
      >
        <div className={styles.languagePickerFace} aria-hidden="true">
          <L2Face expression="happy" size="guide" />
          <span>Hi.</span>
        </div>
        <div className={styles.languagePickerIntro}>
          <h2 id="landing-language-title">What do you want to learn?</h2>
        </div>
        <div className={styles.languagePickerOptions}>
          {LANDING_LANGUAGE_PROFILES.map((option) => (
            <button
              key={option.code}
              type="button"
              className={styles.languagePickerOption}
              data-language={option.code}
              data-current={option.code === language}
              onClick={() => onChoose(option.code)}
              autoFocus={option.code === language}
            >
              <span className={styles.languagePickerFlag} aria-hidden="true">
                {LANGUAGES[option.code].flag}
              </span>
              <span>
                <strong>{LANGUAGES[option.code].label}</strong>
                <small>{LANGUAGES[option.code].nativeLabel}</small>
              </span>
              <span className={styles.languagePickerNote}>{option.culturalNotes[0]}</span>
              <ArrowRight aria-hidden="true" />
            </button>
          ))}
        </div>
      </motion.section>
    </motion.div>
  );
}

function Mustache() {
  return (
    <motion.span
      className={styles.mustache}
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      <motion.svg
        viewBox="0 0 160 64"
        focusable="false"
        initial={{ opacity: 0, rotate: -7, scale: 0.72 }}
        animate={{ opacity: 1, rotate: 0, scale: 1 }}
        exit={{ opacity: 0, rotate: 5, scale: 0.82 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        <path d="M80 29C68 10 52 12 40 24 29 35 17 34 5 20c0 22 19 36 38 28 15-6 25-16 37-19 12 3 22 13 37 19 19 8 38-6 38-28-12 14-24 15-35 4-12-12-28-14-40 5Z" />
        <path className={styles.mustacheKnot} d="M71 28c3-6 15-6 18 0-3 7-15 7-18 0Z" />
      </motion.svg>
    </motion.span>
  );
}

function LanguageAccessory({ accessory }: { accessory: "scarf" | "glasses" | "carnation" | "mustache" }) {
  if (accessory === "mustache") return null;

  if (accessory === "glasses") {
    return (
      <span className={styles.hcLanguageAccessory} data-accessory={accessory} aria-hidden="true">
        <svg viewBox="0 0 180 64" focusable="false">
          <path d="M10 18 3 12M170 18l7-6" />
          <rect x="12" y="14" width="62" height="38" rx="15" />
          <rect x="106" y="14" width="62" height="38" rx="15" />
          <path d="M74 27c10-8 22-8 32 0" />
        </svg>
      </span>
    );
  }

  if (accessory === "carnation") {
    return (
      <span className={styles.hcLanguageAccessory} data-accessory={accessory} aria-hidden="true">
        <svg viewBox="0 0 100 120" focusable="false">
          <path className={styles.carnationStem} d="M50 55c1 26 10 39 25 57M58 82c10-1 18-7 22-15" />
          <path className={styles.carnationLeaf} d="M59 84c13-2 22-9 25-20-13 1-22 8-25 20Z" />
          <g className={styles.carnationPetals}>
            <circle cx="50" cy="34" r="19" />
            <circle cx="31" cy="39" r="17" />
            <circle cx="69" cy="39" r="17" />
            <circle cx="39" cy="21" r="16" />
            <circle cx="61" cy="21" r="16" />
            <circle cx="50" cy="42" r="17" />
          </g>
          <circle className={styles.carnationHeart} cx="50" cy="34" r="12" />
        </svg>
      </span>
    );
  }

  return (
    <span className={styles.hcLanguageAccessory} data-accessory={accessory} aria-hidden="true">
      <svg viewBox="0 0 220 105" focusable="false">
        <path className={styles.scarfBand} d="M27 18c39 27 127 29 166 0l-9 37c-42 22-106 22-148 0L27 18Z" />
        <path className={styles.scarfFold} d="M47 35c38 17 88 20 126 7-36 27-92 31-137 13l11-20Z" />
        <path className={styles.scarfTailGreen} d="m143 56 38-4-11 48-24-19Z" />
        <path className={styles.scarfTailRed} d="m171 53 23-4 7 43-31 8Z" />
        <path className={styles.scarfKnot} d="M140 49c13-6 30-3 38 7-5 13-22 19-37 11-5-7-5-12-1-18Z" />
      </svg>
    </span>
  );
}

export function HeroCompanion() {
  const reduceMotion = useReducedMotion();
  const { language: langCode, openLanguagePicker } = useLandingLanguage();
  const [scene, setScene] = useState<SceneState>("greeting");
  const [capture, setCapture] = useState<CaptureState>("idle");
  const [savedPhase, setSavedPhase] = useState<1 | 2>(1);
  const [greeting, setGreeting] = useState("Hi there.");
  const [typed, setTyped] = useState("");
  const [facePlay, setFacePlay] = useState<number | null>(null);
  const [override, setOverride] = useState<string | null>(null);
  const [interrupt, setInterrupt] = useState<InterruptState>("none");
  const [curious, setCurious] = useState(false);
  const [fieldSignal, setFieldSignal] = useState<{ kind: FieldSignal; id: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const interruptStageRef = useRef<"idle" | "showing" | "done">("idle");
  const overrideTimerRef = useRef<number | undefined>(undefined);
  const fieldSignalTimerRef = useRef<number | undefined>(undefined);
  const fieldSignalIdRef = useRef(0);
  const facePlayRef = useRef<number | null>(null);

  const lang = LANDING_LANGUAGE_PROFILES.find((item) => item.code === langCode) ?? LANDING_LANGUAGE_PROFILES[0];

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 110, damping: 17, mass: 0.6 });
  const y = useSpring(rawY, { stiffness: 110, damping: 17, mass: 0.6 });
  const rotateX = useTransform(y, [-0.5, 0.5], [4.5, -4.5]);
  const rotateY = useTransform(x, [-0.5, 0.5], [-7, 7]);
  const copyX = useTransform(x, [-0.5, 0.5], [-4, 4]);
  const copyY = useTransform(y, [-0.5, 0.5], [-3, 3]);
  const faceX = useTransform(x, [-0.5, 0.5], [-9, 9]);
  const faceY = useTransform(y, [-0.5, 0.5], [-7, 7]);
  const cardX = useTransform(x, [-0.5, 0.5], [-14, 14]);
  const cardY = useTransform(y, [-0.5, 0.5], [-11, 11]);

  const captureLine =
    capture === "autosaved"
      ? "Fine. I'll do the first one. Scroll."
      : capture === "saved"
        ? savedPhase === 1
          ? "Saved. I'll remember that."
          : "Now scroll. Watch what I do with it."
        : capture === "explained"
          ? "That's the one. Save it."
          : null;

  const sceneLine =
    scene === "greeting"
      ? greeting
      : scene === "pitch"
        ? "I'll teach you to talk. And I won't forget a thing."
        : "Start here. Tap the phrase.";

  const interruptLine =
    interrupt === "wait" ? "Wait." : interrupt === "noticed" ? "I noticed something." : null;

  const line =
    interruptLine ??
    override ??
    captureLine ??
    sceneLine;

  const sceneExpression: L2Expression =
    capture === "autosaved"
      ? "sideEye"
      : capture === "saved"
        ? savedPhase === 1
          ? "excited"
          : "happy"
        : capture === "explained"
          ? "thinking"
          : scene === "invite"
            ? "wideEyed"
            : "happy";

  const expression: L2Expression =
    facePlay !== null
      ? FACE_PLAY[facePlay].expression
      : capture !== "idle"
        ? sceneExpression
        : curious
          ? "thinking"
          : sceneExpression;

  const typing = typed.length < line.length;
  const inviting = scene === "invite" && capture === "idle";
  const phraseActive = inviting || curious;
  const languageLabel = LANGUAGES[lang.code].label;
  const fieldOffset =
    lang.code === "de" ? 18 : lang.code === "es" ? 9 : lang.code === "fr" ? -12 : 0;

  useEffect(() => {
    try {
      const returning = window.localStorage.getItem("l2-landing-visit") === "1";
      setGreeting(returning ? "Oh hey. Back again." : greetingForHour(new Date().getHours()));
      window.localStorage.setItem("l2-landing-visit", "1");
    } catch {
      setGreeting(greetingForHour(new Date().getHours()));
    }
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setScene("invite");
      return;
    }
    if (scene === "invite" || capture !== "idle") return;
    const timer = window.setTimeout(
      () => setScene((current) => (current === "greeting" ? "pitch" : "invite")),
      SCENE_DURATIONS[scene],
    );
    return () => window.clearTimeout(timer);
  }, [scene, capture, reduceMotion]);

  useEffect(() => {
    if (reduceMotion || scene !== "invite" || capture !== "idle") return;
    const timer = window.setTimeout(() => {
      setFacePlay(null);
      setCapture("autosaved");
    }, AUTO_SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [scene, capture, reduceMotion]);

  useEffect(() => {
    if (capture !== "saved") return;
    setSavedPhase(1);
    const timer = window.setTimeout(() => setSavedPhase(2), SAVED_LINE_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [capture]);

  useEffect(() => {
    if (reduceMotion) {
      setTyped(line);
      return;
    }
    setTyped("");
    let count = 0;
    const interval = window.setInterval(() => {
      count += 1;
      setTyped(line.slice(0, count));
      if (count >= line.length) window.clearInterval(interval);
    }, MOOD_TYPE_MS);
    return () => window.clearInterval(interval);
  }, [line, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const node = panelRef.current;
    if (!node) return;
    const timers: number[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        const ratio = entries[0]?.intersectionRatio ?? 1;
        if (ratio >= 0.9 && interruptStageRef.current === "done") {
          interruptStageRef.current = "idle";
        }
        if (ratio <= 0.45 && interruptStageRef.current === "idle" && capture === "idle") {
          interruptStageRef.current = "showing";
          setInterrupt("wait");
          setCurious(true);
          timers.push(window.setTimeout(() => setInterrupt("noticed"), 1100));
          timers.push(
            window.setTimeout(() => {
              setInterrupt("none");
              setCurious(false);
              interruptStageRef.current = "done";
            }, 3400),
          );
        }
      },
      { threshold: [0.45, 0.9] },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [reduceMotion, capture]);

  useEffect(
    () => () => {
      window.clearTimeout(overrideTimerRef.current);
      window.clearTimeout(fieldSignalTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    facePlayRef.current = facePlay;
  }, [facePlay]);

  function fireOverride(text: string) {
    window.clearTimeout(overrideTimerRef.current);
    setOverride(text);
    overrideTimerRef.current = window.setTimeout(() => setOverride(null), OVERRIDE_HOLD_MS);
  }

  function pulseField(kind: FieldSignal) {
    if (reduceMotion) return;
    fieldSignalIdRef.current += 1;
    setFieldSignal({ kind, id: fieldSignalIdRef.current });
    window.clearTimeout(fieldSignalTimerRef.current);
    fieldSignalTimerRef.current = window.setTimeout(() => setFieldSignal(null), 720);
  }

  function handleGaze(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== "mouse") return;
    const panel = panelRef.current;
    if (!panel) return;
    const bounds = panel.getBoundingClientRect();
    rawX.set((event.clientX - (bounds.left + bounds.width / 2)) / bounds.width);
    rawY.set((event.clientY - (bounds.top + bounds.height / 2)) / bounds.height);
  }

  function tapFace() {
    if (scene !== "invite") setScene("invite");
    const next =
      facePlayRef.current === null ? 1 : (facePlayRef.current + 1) % FACE_PLAY.length;
    facePlayRef.current = next;
    setFacePlay(next);
    fireOverride(FACE_PLAY[next].quip);
  }

  function openExplain() {
    if (capture !== "idle") return;
    setScene("invite");
    setFacePlay(null);
    setCapture("explained");
    pulseField("phrase");
  }

  function savePhrase() {
    if (capture !== "explained") return;
    setFacePlay(null);
    setCapture("saved");
    pulseField("save");
  }

  return (
    <div ref={panelRef} className={styles.hcPanel} onPointerMove={handleGaze}>
      <motion.div
        className={styles.hcCopy}
        style={reduceMotion ? undefined : { x: copyX, y: copyY }}
      >
        <p className={styles.hcIntro}>
          Hi, I&apos;m <span>L2</span>.
        </p>
        <h1 id="hero-title" className={styles.hcTitle}>
          Your
          <br />
          <button
            type="button"
            className={styles.hcLanguageToken}
            onClick={openLanguagePicker}
            aria-label={`Change language. Currently ${languageLabel}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={lang.code}
                className={styles.hcLanguageChoice}
                initial={reduceMotion ? false : { opacity: 0, y: "0.42em" }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: "-0.32em" }}
                transition={{ duration: reduceMotion ? 0 : 0.28, ease: EASE_OUT }}
              >
                <span className={styles.hcLanguageFlag} aria-hidden="true">
                  {LANGUAGES[lang.code].flag}
                </span>
                <span>{languageLabel}</span>
              </motion.span>
            </AnimatePresence>
            <motion.span
              key={`switch-${lang.code}`}
              className={styles.hcLanguageSwitch}
              initial={reduceMotion ? false : { rotate: -105, opacity: 0.35 }}
              animate={{ rotate: 0, opacity: 0.72 }}
              transition={{ duration: reduceMotion ? 0 : 0.38, ease: EASE_OUT }}
              aria-hidden="true"
            >
              <RefreshCw />
            </motion.span>
          </button>
          <br className={styles.hcMobileBreak} />
          teacher who picks up where you left off.
        </h1>
        <div className={styles.heroActions}>
          <Link className={styles.primaryCta} href="/sign-up">
            Start learning {languageLabel} <ArrowRight aria-hidden="true" />
          </Link>
          <a className={styles.textCta} href="#how">
            See how I teach <ArrowDown aria-hidden="true" />
          </a>
        </div>
      </motion.div>

      <motion.div
        className={styles.hcStage}
        style={reduceMotion ? undefined : { x: faceX, y: faceY }}
      >
        <motion.div
          className={styles.hcAttentionField}
          aria-hidden="true"
          animate={reduceMotion ? undefined : { x: fieldOffset }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
        />
        <AnimatePresence>
          {fieldSignal ? (
            <motion.span
              key={fieldSignal.id}
              className={styles.hcAttentionPulse}
              data-kind={fieldSignal.kind}
              aria-hidden="true"
              initial={
                fieldSignal.kind === "phrase"
                  ? { opacity: 0.48, x: 76, y: 92, scale: 0.82 }
                  : { opacity: 0.42, x: 0, y: 0, scale: 0.86 }
              }
              animate={
                fieldSignal.kind === "phrase"
                  ? { opacity: 0, x: 0, y: 0, scale: 1.08 }
                  : { opacity: 0, x: 0, y: 0, scale: 1.58 }
              }
              exit={{ opacity: 0 }}
              transition={{ duration: 0.68, ease: EASE_OUT }}
            />
          ) : null}
        </AnimatePresence>
        <div className={styles.hcFaceWrap}>
          <span className={styles.hcContour} aria-hidden="true">
            <span className={styles.hcOrbitDot} />
          </span>
          <motion.div
            animate={reduceMotion ? undefined : { scale: [1, 1.015, 1] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <motion.button
              type="button"
              className={styles.hcFaceButton}
              onClick={tapFace}
              style={reduceMotion ? undefined : { rotateX, rotateY }}
              animate={reduceMotion ? undefined : { rotateZ: curious ? -8 : 0 }}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              aria-label={`L2. Tap to change my expression. Current: ${L2_EXPRESSION_LABELS[expression]}`}
            >
              <motion.div
                initial={reduceMotion ? false : { scale: 0.88, rotate: -3, opacity: 0.5 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.26, ease: EASE_OUT }}
              >
                <L2Face expression={expression} size="card" className={styles.hcFace} />
                <AnimatePresence>
                  {lang.accessory === "mustache" ? <Mustache /> : null}
                </AnimatePresence>
                <LanguageAccessory accessory={lang.accessory} />
              </motion.div>
            </motion.button>
          </motion.div>
          <p className={styles.hcHint}>
            <span aria-hidden="true">↳</span> Tap my face.
          </p>
        </div>
        <div className={styles.hcBubbleWrap}>
          <p className={styles.hcBubble}>
            {typed}
            {!reduceMotion && typing ? <span className={styles.hcCaret} aria-hidden="true" /> : null}
          </p>
        </div>

        <motion.div
          className={styles.hcCardWrap}
          style={reduceMotion ? undefined : { x: cardX, y: cardY }}
        >
          <div className={styles.hcCard}>
            <div className={styles.hcCardTop}>
              <span className={styles.vBadge}>Story Short</span>
              <span className={styles.hcCardLanguage}>
                {LANGUAGES[lang.code].flag} {languageLabel}
              </span>
            </div>
            <AnimatePresence mode="wait">
              <motion.p
                key={lang.code}
                className={styles.vSentence}
                lang={lang.code}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: EASE_OUT }}
              >
                {lang.pre}
                <button
                  type="button"
                  className={`${styles.hcPhrase} ${phraseActive ? styles.hcPhrasePulse : ""} ${
                    capture === "saved" || capture === "autosaved" ? styles.hcPhraseSaved : ""
                  }`}
                  onClick={openExplain}
                  disabled={capture !== "idle"}
                  aria-pressed={capture === "saved" || capture === "autosaved"}
                >
                  {lang.phrase}
                </button>
                {lang.post}
              </motion.p>
            </AnimatePresence>
            <AnimatePresence mode="wait">
              {capture === "explained" ? (
                <motion.div
                  key={`explain-${lang.code}`}
                  className={styles.vExplain}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE_OUT }}
                >
                  <div className={styles.vExplainHead}>
                    <strong lang={lang.code}>{lang.phrase}</strong>
                    <span>expression</span>
                  </div>
                  <p className={styles.vGloss}>{lang.gloss}</p>
                  <p className={styles.vContext}>{lang.context}</p>
                  <button type="button" className={styles.hcSaveBtn} onClick={savePhrase}>
                    <BookmarkPlus aria-hidden="true" /> Save to library
                  </button>
                </motion.div>
              ) : null}
              {capture === "saved" || capture === "autosaved" ? (
                <motion.div
                  key="saved"
                  className={`${styles.vExplain} ${styles.hcSavedCard}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE_OUT }}
                >
                  <p className={styles.hcSavedTitle}>
                    <Check aria-hidden="true" /> Saved to your library
                  </p>
                  <p className={styles.hcSavedSub}>
                    I&apos;ll bring it back when you&apos;d almost forget.
                  </p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>

      <a className={styles.hcGate} href="#serious">
        If you&apos;re not serious, don&apos;t scroll.
      </a>

      <span className={styles.srOnly} aria-live="polite">
        {`L2 looks ${L2_EXPRESSION_LABELS[expression].toLowerCase()}. ${line}`}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Emotional montage — the life beyond the app                        */
/* ------------------------------------------------------------------ */

type MontageDesire = {
  title: string;
  expression: L2Expression;
  kind: "joke" | "reply" | "article" | "conversation";
};

const MONTAGE_DESIRES: MontageDesire[] = [
  {
    title: "Catch the joke.",
    expression: "playful",
    kind: "joke",
  },
  {
    title: "Answer without rehearsing.",
    expression: "thinking",
    kind: "reply",
  },
  {
    title: "Read what you actually care about.",
    expression: "wideEyed",
    kind: "article",
  },
  {
    title: "Feel at home in the conversation.",
    expression: "happy",
    kind: "conversation",
  },
];

type MontageLanguageCopy = {
  joke: { lead: string; punchline: string };
  reply: string;
  article: { before: string; focus: string; after: string };
  conversation: { first: string; interruption: string; reply: string; close: string };
};

const MONTAGE_LANGUAGE_COPY: Record<LanguageCode, MontageLanguageCopy> = {
  it: {
    joke: { lead: "Non ci posso credere —", punchline: "ma dai!" },
    reply: "Aspetta — fammi finire.",
    article: {
      before: "La città cambia mentre la attraversiamo. Le strade trattengono...",
      focus: "Non era nostalgia. Mi sentivo a casa.",
      after: "...e finalmente capii perché continuavo a tornarci.",
    },
    conversation: {
      first: "Davvero?",
      interruption: "No, aspetta—",
      reply: "Sì. È successo anche a me.",
      close: "Esatto.",
    },
  },
  de: {
    joke: { lead: "Das glaub ich nicht —", punchline: "im Ernst!" },
    reply: "Warte — lass mich ausreden.",
    article: {
      before: "Die Stadt verändert sich, während wir sie durchqueren. Die Straßen bewahren...",
      focus: "Es war keine Nostalgie. Ich gehörte hierher.",
      after: "...und endlich verstand ich, warum ich immer wieder zurückkam.",
    },
    conversation: {
      first: "Echt?",
      interruption: "Nein, warte—",
      reply: "Ja. Das ist mir auch passiert.",
      close: "Genau.",
    },
  },
  es: {
    joke: { lead: "No me lo puedo creer —", punchline: "¡no me digas!" },
    reply: "Espera — déjame terminar.",
    article: {
      before: "La ciudad cambia mientras la atravesamos. Las calles guardan...",
      focus: "No era nostalgia. Era sentirme en casa.",
      after: "...y por fin entendí por qué siempre volvía.",
    },
    conversation: {
      first: "¿De verdad?",
      interruption: "No, espera—",
      reply: "Sí. A mí también me pasó.",
      close: "Exacto.",
    },
  },
  fr: {
    joke: { lead: "Je n'y crois pas —", punchline: "sans blague !" },
    reply: "Attends — laisse-moi finir.",
    article: {
      before: "La ville change pendant qu'on la traverse. Les rues retiennent...",
      focus: "Ce n'était pas de la nostalgie. J'étais chez moi.",
      after: "...et j'ai enfin compris pourquoi j'y revenais toujours.",
    },
    conversation: {
      first: "Vraiment ?",
      interruption: "Non, attends—",
      reply: "Oui. Ça m'est arrivé aussi.",
      close: "Exactement.",
    },
  },
};

function MontageFragment({
  kind,
  language,
}: {
  kind: MontageDesire["kind"];
  language: LanguageCode;
}) {
  const copy = MONTAGE_LANGUAGE_COPY[language];

  if (kind === "joke") {
    return (
      <p lang={language}>
        {copy.joke.lead} <strong>{copy.joke.punchline}</strong>
        <span className={styles.montageCursor} />
      </p>
    );
  }

  if (kind === "reply") {
    return (
      <div className={styles.montageReply} lang={language}>
        <del>I need to think first...</del>
        <p>{copy.reply}</p>
      </div>
    );
  }

  if (kind === "article") {
    return (
      <div className={styles.montageArticle} lang={language}>
        <span>{copy.article.before}</span>
        <strong>{copy.article.focus}</strong>
        <span>{copy.article.after}</span>
      </div>
    );
  }

  return (
    <div className={styles.montageConversation} lang={language}>
      <span>{copy.conversation.first}</span>
      <span>{copy.conversation.interruption}</span>
      <strong>{copy.conversation.reply}</strong>
      <span>{copy.conversation.close}</span>
    </div>
  );
}

function MontageBeat({
  desire,
  index,
  progress,
  language,
}: {
  desire: MontageDesire;
  index: number;
  progress: MotionValue<number>;
  language: LanguageCode;
}) {
  const reduceMotion = useReducedMotion();
  const start = 0.25 + index * 0.12;
  const opacity = useTransform(
    progress,
    [start, start + 0.055, 0.78, 0.9],
    [0, 1, 1, 0.2],
  );
  const y = useTransform(progress, [start, start + 0.075], [58, 0]);
  const fragmentOpacity = useTransform(
    progress,
    [start + 0.025, start + 0.085, start + 0.16],
    [0, 0.68, 0.3],
  );
  const fragmentY = useTransform(progress, [start, start + 0.16], [12, -3]);
  const blur = useTransform(
    progress,
    [start, start + 0.075, start + 0.16],
    ["blur(7px)", "blur(0px)", "blur(1.2px)"],
  );

  return (
    <motion.li
      className={styles.montageBeat}
      style={reduceMotion ? undefined : { opacity, y }}
    >
      <motion.div
        className={styles.montageFragment}
        aria-hidden="true"
        style={reduceMotion ? undefined : { opacity: fragmentOpacity, y: fragmentY, filter: blur }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${language}-${desire.kind}`}
            initial={reduceMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE_OUT }}
          >
            <MontageFragment kind={desire.kind} language={language} />
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <p className={styles.montageDesire}>{desire.title}</p>
    </motion.li>
  );
}

export function EmotionalMontage() {
  const reduceMotion = useReducedMotion();
  const { language } = useLandingLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  const questionOpacity = useTransform(
    scrollYProgress,
    [0.035, 0.1, 0.21, 0.3, 0.68, 0.82],
    [0, 1, 1, 0.2, 0.12, 0],
  );
  const questionScale = useTransform(
    scrollYProgress,
    [0.035, 0.12, 0.22, 0.31],
    [0.96, 1, 1, 0.76],
  );
  const questionY = useTransform(scrollYProgress, [0.2, 0.32], [0, -72]);
  const conclusionOpacity = useTransform(scrollYProgress, [0.78, 0.86], [0, 1]);
  const conclusionY = useTransform(scrollYProgress, [0.78, 0.88], [42, 0]);
  const auraScale = useTransform(scrollYProgress, [0, 0.15, 0.74, 1], [1.65, 1, 0.72, 0.13]);
  const auraY = useTransform(scrollYProgress, [0, 0.72, 1], ["-34%", "5%", "46%"]);
  const auraOpacity = useTransform(scrollYProgress, [0, 0.08, 0.86, 1], [0.72, 0.42, 0.3, 0.9]);

  const narratorCueRef = useRef(-1);
  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    const cue =
      progress < 0.1
        ? { index: 0, expression: "suspicious" as const, side: "right" as const }
        : progress < 0.24
          ? { index: 1, expression: "wideEyed" as const, side: "right" as const }
          : progress < 0.37
            ? { index: 2, expression: "playful" as const, side: "right" as const }
            : progress < 0.5
              ? { index: 3, expression: "thinking" as const, side: "right" as const }
              : progress < 0.63
                ? { index: 4, expression: "wideEyed" as const, side: "left" as const }
                : progress < 0.78
                  ? { index: 5, expression: "happy" as const, side: "left" as const }
                  : { index: 6, expression: "excited" as const, side: "right" as const };

    if (narratorCueRef.current === cue.index) return;
    narratorCueRef.current = cue.index;
    if (sectionRef.current) {
      sectionRef.current.dataset.l2Expression = cue.expression;
      publishNarratorMood(sectionRef.current, cue.expression, cue.side);
    }
  });

  return (
    <section
      id="serious"
      ref={sectionRef}
      className={styles.montage}
      aria-labelledby="montage-title"
      data-l2-expression="wideEyed"
    >
      <div className={styles.montageWash} aria-hidden="true" />
      <div className={styles.montageSticky}>
        <motion.div
          className={styles.montageAura}
          aria-hidden="true"
          style={reduceMotion ? undefined : { scale: auraScale, y: auraY, opacity: auraOpacity }}
        />

        <motion.h2
          id="montage-title"
          className={styles.montageQuestion}
          style={
            reduceMotion
              ? undefined
              : { opacity: questionOpacity, scale: questionScale, y: questionY }
          }
        >
          Serious about <span>what?</span>
        </motion.h2>

        <ol className={styles.montageDesires}>
          {MONTAGE_DESIRES.map((desire, index) => (
            <MontageBeat
              key={desire.title}
              desire={desire}
              index={index}
              progress={scrollYProgress}
              language={language}
            />
          ))}
        </ol>

        <motion.div
          className={styles.montageConclusion}
          style={reduceMotion ? undefined : { opacity: conclusionOpacity, y: conclusionY }}
        >
          <p>A language matters when it changes something outside the app.</p>
          <a href="#how">I start there. <span aria-hidden="true">↓</span></a>
        </motion.div>

        <div className={styles.montageExitThread} aria-hidden="true" />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Refusals — The digital detox pipeline                               */
/* ------------------------------------------------------------------ */

const DETOX_STAGES: Array<{
  id: "streak" | "status" | "drills" | "release";
  label: string;
  title: string;
  copy: string;
  tenseExpression: L2Expression;
  calmExpression: L2Expression;
}> = [
  {
    id: "streak",
    label: "The 11:55 panic",
    title: "There is no streak to lose.",
    copy: "No frantic pings at 11:55 PM making you feel like a failure before bed.",
    tenseExpression: "sad",
    calmExpression: "sleepy",
  },
  {
    id: "status",
    label: "Status anxiety",
    title: "There are no leaderboards.",
    copy: "You aren't competing against strangers just to avoid being downgraded to a lower tier.",
    tenseExpression: "sideEye",
    calmExpression: "thinking",
  },
  {
    id: "drills",
    label: "Fake interaction",
    title:
      "There are no rigid grammar drills or shallow AI roleplays that feel like talking to a broken script.",
    copy: "No jumping through hoops just to feel like you checked a box.",
    tenseExpression: "angry",
    calmExpression: "happy",
  },
  {
    id: "release",
    label: "The release",
    title: "Because none of those tricks help you actually speak.",
    copy: "There is only your next step. Whenever you're ready.",
    tenseExpression: "confused",
    calmExpression: "pokerFace",
  },
];

function StreakScene({ resolved, reduceMotion }: { resolved: boolean; reduceMotion: boolean }) {
  return (
    <motion.div
      className={styles.detoxPhone}
      data-resolved={resolved}
      animate={
        !resolved && !reduceMotion
          ? { x: [0, -3, 3, -2, 2, 0], rotate: [0, -0.5, 0.5, -0.35, 0.35, 0] }
          : { x: 0, rotate: 0 }
      }
      transition={{ duration: 0.36, repeat: resolved || reduceMotion ? 0 : 2, repeatDelay: 0.42 }}
    >
      <div className={styles.detoxPhoneStatus}>
        <span>Tuesday</span>
        <Moon aria-hidden="true" />
      </div>
      <time className={styles.detoxClock}>11:55</time>
      <p className={styles.detoxNightLabel}>{resolved ? "Sleep. I'll remember." : "Five minutes left."}</p>

      <AnimatePresence>
        {!resolved ? (
          <motion.div
            className={styles.detoxNotifications}
            exit={reduceMotion ? undefined : { opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: reduceMotion ? 0 : 0.28, ease: EASE_OUT }}
          >
            <div className={styles.detoxNotification}>
              <Flame aria-hidden="true" />
              <span>
                <strong>Don&apos;t lose 200 days!</strong>
                One quick lesson. Now.
              </span>
            </div>
            <div className={styles.detoxNotification}>
              <BellRing aria-hidden="true" />
              <span>
                <strong>Your teacher is waiting.</strong>
                You&apos;re about to fall behind.
              </span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {resolved ? (
        <motion.div
          className={styles.detoxSilence}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.34, ease: EASE_OUT }}
        >
          <Moon aria-hidden="true" /> Quiet until morning
        </motion.div>
      ) : null}
      {resolved ? (
        <motion.span
          className={styles.detoxBlueSweep}
          initial={reduceMotion ? false : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.46, ease: EASE_OUT }}
          aria-hidden="true"
        />
      ) : null}
    </motion.div>
  );
}

function StatusScene({ resolved, reduceMotion }: { resolved: boolean; reduceMotion: boolean }) {
  const ranks = [
    ["01", "Maya", "2,840"],
    ["11", "Nico", "912"],
    ["12", "You", "840"],
    ["13", "Sam", "832"],
  ];

  return (
    <div className={styles.detoxStatusScene}>
      <motion.div
        className={styles.detoxLeaderboard}
        animate={resolved ? { opacity: 0, y: 72, scale: 0.92 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.42, ease: EASE_OUT }}
      >
        <div className={styles.detoxLeaderboardHead}>
          <span>
            <Trophy aria-hidden="true" /> Obsidian League
          </span>
          <strong>
            <TimerReset aria-hidden="true" /> 00:18:42
          </strong>
        </div>
        <div className={styles.detoxRankList}>
          {ranks.map(([rank, name, score]) => (
            <div className={styles.detoxRank} data-you={name === "You"} key={rank}>
              <span>{rank}</span>
              <strong>{name}</strong>
              <small>{score} XP</small>
            </div>
          ))}
        </div>
        <p className={styles.detoxDemotion}>Demotion zone · two places from safety</p>
      </motion.div>

      <AnimatePresence>
        {resolved ? (
          <motion.div
            className={styles.detoxFocusMetric}
            initial={reduceMotion ? false : { opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.38, delay: reduceMotion ? 0 : 0.18, ease: EASE_OUT }}
          >
            <span>This week</span>
            <strong>42 min</strong>
            <p>with real Italian</p>
            <div className={styles.detoxAudioBars} aria-hidden="true">
              {[2, 5, 3, 7, 4, 8, 5, 3, 6, 2, 4, 7, 3].map((height, index) => (
                <i key={`${height}-${index}`} style={{ height: `${height * 4}px` }} />
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function DrillsScene({ resolved, reduceMotion }: { resolved: boolean; reduceMotion: boolean }) {
  return (
    <div className={styles.detoxDrillsScene}>
      <motion.div
        className={styles.detoxMechanical}
        animate={resolved ? { opacity: 0, scale: 0.94 } : { opacity: 1, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.32, ease: EASE_OUT }}
      >
        <motion.div
          className={styles.detoxBrokenChat}
          animate={resolved ? { x: -100, rotate: -4 } : { x: 0, rotate: -1.5 }}
          transition={{ duration: reduceMotion ? 0 : 0.42, ease: EASE_OUT }}
        >
          <span>
            <MessageCircle aria-hidden="true" /> Roleplay
          </span>
          <p>Hello. How are you?</p>
          <p>I am a doctor.</p>
          <p>Hello. How are you?</p>
        </motion.div>
        <motion.div
          className={styles.detoxGrammar}
          animate={resolved ? { x: 100, rotate: 4 } : { x: 0, rotate: 1.5 }}
          transition={{ duration: reduceMotion ? 0 : 0.42, ease: EASE_OUT }}
        >
          <span>Pick the correct ending</span>
          <strong>Io ___ al mercato.</strong>
          <div>
            <i>A. andato</i>
            <i>B. vado</i>
            <i>C. andare</i>
          </div>
        </motion.div>
      </motion.div>

      {resolved ? (
        <motion.div
          className={styles.detoxRealInput}
          initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.42, delay: reduceMotion ? 0 : 0.2, ease: EASE_OUT }}
        >
          <div className={styles.detoxAudioTop}>
            <span>
              <Headphones aria-hidden="true" /> From a real conversation
            </span>
            <small>0:18</small>
          </div>
          <p lang="it">“Alla fine ce l&apos;abbiamo fatta, anche se eravamo in ritardo.”</p>
          <div className={styles.detoxPlayer}>
            <span className={styles.detoxPlay}>
              <Volume2 aria-hidden="true" />
            </span>
            <div className={styles.detoxWaveform} aria-hidden="true">
              {[3, 5, 8, 4, 6, 10, 7, 4, 9, 5, 3, 7, 5, 8, 4, 2].map((height, index) => (
                <i key={`${height}-${index}`} style={{ height: `${height * 3}px` }} />
              ))}
            </div>
          </div>
          <span className={styles.detoxContextHint}>
            <BookOpenText aria-hidden="true" /> What does <em>ce l&apos;abbiamo fatta</em> mean here?
          </span>
        </motion.div>
      ) : null}
      {resolved ? (
        <motion.span
          className={styles.detoxCut}
          initial={reduceMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.34, ease: EASE_OUT }}
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}

function ReleaseScene({ resolved, reduceMotion }: { resolved: boolean; reduceMotion: boolean }) {
  return (
    <div className={styles.detoxReleaseScene}>
      <AnimatePresence>
        {!resolved ? (
          <motion.div
            className={styles.detoxLastNoise}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 1.12 }}
            transition={{ duration: reduceMotion ? 0 : 0.32, ease: EASE_OUT }}
          >
            <span>+20 XP</span>
            <span>Streak at risk</span>
            <span>Demotion zone</span>
            <span>Lesson incomplete</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {resolved ? (
        <motion.div
          className={styles.detoxPortal}
          initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.46, ease: EASE_OUT }}
        >
          <div className={styles.detoxPortalTop}>
            <span>Your next step</span>
            <CheckCircle2 aria-hidden="true" />
          </div>
          <div className={styles.detoxPortalBody}>
            <span className={styles.detoxStoryIcon} aria-hidden="true">
              <BookOpenText />
            </span>
            <div>
              <strong>Continue the story</strong>
              <p>
                Pick up with <em lang="it">ce la faccio</em> in a new context.
              </p>
            </div>
            <small>8 min</small>
          </div>
          <div className={styles.detoxPortalFoot}>
            <span>Exactly where we left off.</span>
            <ArrowRight aria-hidden="true" />
          </div>
        </motion.div>
      ) : null}
    </div>
  );
}

function DetoxVisual({
  stageIndex,
  resolved,
  reduceMotion,
}: {
  stageIndex: number;
  resolved: boolean;
  reduceMotion: boolean;
}) {
  const stage = DETOX_STAGES[stageIndex];
  const scenes = [StreakScene, StatusScene, DrillsScene, ReleaseScene];
  const Scene = scenes[stageIndex];

  return (
    <motion.div
      key={stage.id}
      className={styles.detoxCanvas}
      data-resolved={resolved}
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: reduceMotion ? 0 : 0.3, ease: EASE_OUT }}
      aria-hidden="true"
    >
      <div className={styles.detoxScene}>
        <Scene resolved={resolved} reduceMotion={reduceMotion} />
      </div>
    </motion.div>
  );
}

export function DetoxPipeline() {
  const reduceMotion = Boolean(useReducedMotion());
  const [activeIndex, setActiveIndex] = useState(0);
  const [resolved, setResolved] = useState(reduceMotion);
  const [stageEngaged, setStageEngaged] = useState(false);
  const activeIndexRef = useRef(0);
  const stageEngagedRef = useRef(false);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);
  const pipelineRef = useRef<HTMLDivElement>(null);
  const activeStage = DETOX_STAGES[activeIndex];
  const narratorExpression = resolved
    ? activeStage.calmExpression
    : activeStage.tenseExpression;

  useEffect(() => {
    const nodes = stepRefs.current.filter((node): node is HTMLElement => Boolean(node));
    if (nodes.length === 0) return;
    let frame = 0;

    function updateActiveStage() {
      frame = 0;
      const readingLine = window.innerHeight * 0.48;
      const containing = nodes.find((node) => {
        const bounds = node.getBoundingClientRect();
        return bounds.top <= readingLine && bounds.bottom > readingLine;
      });
      if (containing && !stageEngagedRef.current) {
        stageEngagedRef.current = true;
        setStageEngaged(true);
      }
      const nearest =
        containing ??
        nodes.reduce((closest, node) => {
          const bounds = node.getBoundingClientRect();
          const closestBounds = closest.getBoundingClientRect();
          const distance = Math.abs(bounds.top + bounds.height / 2 - readingLine);
          const closestDistance = Math.abs(
            closestBounds.top + closestBounds.height / 2 - readingLine,
          );
          return distance < closestDistance ? node : closest;
        }, nodes[0]);
      const nextIndex = Number(nearest.dataset.stageIndex);

      if (nextIndex === activeIndexRef.current) return;
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
    }

    function scheduleUpdate() {
      if (frame) return;
      frame = window.requestAnimationFrame(updateActiveStage);
    }

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setResolved(true);
      return;
    }

    setResolved(false);
    if (!stageEngaged) return;
    const timer = window.setTimeout(() => setResolved(true), 1_180);
    return () => window.clearTimeout(timer);
  }, [activeIndex, reduceMotion, stageEngaged]);

  useEffect(() => {
    publishNarratorMood(pipelineRef.current, narratorExpression);
  }, [narratorExpression]);

  return (
    <div
      ref={pipelineRef}
      className={styles.detoxBody}
      data-l2-expression={narratorExpression}
    >
      <div className={styles.detoxCopyRail}>
        {DETOX_STAGES.map((stage, index) => {
          const isActive = activeIndex === index;
          return (
            <article
              ref={(node) => {
                stepRefs.current[index] = node;
              }}
              className={styles.detoxStep}
              data-active={isActive}
              data-stage-index={index}
              key={stage.id}
            >
              <div className={styles.detoxStepCopy}>
                <p>
                  <span>0{index + 1}</span> {stage.label}
                </p>
                <h3>{stage.title}</h3>
                <p>{stage.copy}</p>
              </div>
              <div className={styles.detoxMobileStage}>
                <DetoxVisual
                  key={stage.id}
                  stageIndex={index}
                  resolved={isActive ? resolved : reduceMotion}
                  reduceMotion={reduceMotion}
                />
              </div>
            </article>
          );
        })}
      </div>

      <aside className={styles.detoxDesktopStage} aria-label="Learning approach demonstration">
        <DetoxVisual
          key={DETOX_STAGES[activeIndex].id}
          stageIndex={activeIndex}
          resolved={resolved}
          reduceMotion={reduceMotion}
        />
      </aside>

      <span className={styles.srOnly} aria-live="polite">
        {`${DETOX_STAGES[activeIndex].label}. ${resolved ? "The noise is gone." : "Filtering the noise."}`}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The living thread — five pillars, one phrase                       */
/* ------------------------------------------------------------------ */

const TEACHING_PILLARS: Array<{
  id: "life" | "input" | "language" | "pressure" | "memory";
  title: string;
  copy: string;
  expression: L2Expression;
}> = [
  {
    id: "life",
    title: "Built around your life",
    copy: "Your world shapes what you learn.",
    expression: "thinking",
  },
  {
    id: "input",
    title: "Comprehensible by design",
    copy: "Real language, with exactly enough help.",
    expression: "wideEyed",
  },
  {
    id: "language",
    title: "Personal language, not vocabulary lists",
    copy: "Meaning, context, and the moment you met it.",
    expression: "winking",
  },
  {
    id: "pressure",
    title: "Real-world pressure, safely",
    copy: "Reach for it while the moment is moving.",
    expression: "excited",
  },
  {
    id: "memory",
    title: "Memory that changes the lesson",
    copy: "I remember what matters—and do something with it.",
    expression: "happy",
  },
];

type ThreadPathGeometry = {
  path: string;
  viewBox: string;
};

const DEFAULT_PRELUDE_GEOMETRY: ThreadPathGeometry = {
  path: "M500 0 C500 160 455 220 455 430",
  viewBox: "0 0 1000 430",
};

const DEFAULT_STAGE_GEOMETRY: ThreadPathGeometry = {
  path: "M455 0 C455 210 430 275 430 430 C430 590 480 650 480 790 C480 920 455 980 455 1100",
  viewBox: "0 0 1000 1100",
};

function rounded(value: number) {
  return Math.round(value * 10) / 10;
}

function createPreludeThreadGeometry({
  width,
  height,
  railX,
  railWidth,
}: {
  width: number;
  height: number;
  railX: number;
  railWidth: number;
}): ThreadPathGeometry {
  const startX = width / 2;
  const settleY = Math.min(112, height * 0.24);
  const bow = Math.min(18, railWidth * 0.16);

  return {
    path: [
      `M${rounded(startX)} 0`,
      `C${rounded(startX)} ${rounded(settleY * 0.55)} ${rounded(railX)} ${rounded(settleY * 0.45)} ${rounded(railX)} ${rounded(settleY)}`,
      `C${rounded(railX)} ${rounded(height * 0.46)} ${rounded(railX + bow)} ${rounded(height * 0.55)} ${rounded(railX + bow)} ${rounded(height * 0.69)}`,
      `C${rounded(railX + bow)} ${rounded(height * 0.83)} ${rounded(railX)} ${rounded(height * 0.88)} ${rounded(railX)} ${rounded(height)}`,
    ].join(" "),
    viewBox: `0 0 ${Math.round(width)} ${Math.round(height)}`,
  };
}

function createStageThreadGeometry({
  width,
  height,
  railX,
  railWidth,
}: {
  width: number;
  height: number;
  railX: number;
  railWidth: number;
}): ThreadPathGeometry {
  const amplitude = Math.min(30, Math.max(18, railWidth * 0.24));
  return {
    path: [
      `M${rounded(railX)} 0`,
      `C${rounded(railX)} ${rounded(height * 0.13)} ${rounded(railX - amplitude)} ${rounded(height * 0.18)} ${rounded(railX - amplitude)} ${rounded(height * 0.31)}`,
      `C${rounded(railX - amplitude)} ${rounded(height * 0.44)} ${rounded(railX + amplitude)} ${rounded(height * 0.49)} ${rounded(railX + amplitude)} ${rounded(height * 0.62)}`,
      `C${rounded(railX + amplitude)} ${rounded(height * 0.75)} ${rounded(railX)} ${rounded(height * 0.82)} ${rounded(railX)} ${rounded(height)}`,
    ].join(" "),
    viewBox: `0 0 ${Math.round(width)} ${Math.round(height)}`,
  };
}

const THREAD_LANGUAGE_COPY: Record<
  LanguageCode,
  {
    articleAfter: string;
    prompt: string;
    responseBefore: string;
    responsePhrase: string;
    responseAfter: string;
  }
> = {
  it: {
    articleAfter: "Il binario era già stato annunciato.",
    prompt: "Il treno parte tra dieci minuti. Ce la facciamo?",
    responseBefore: "Sì, ",
    responsePhrase: "ce la facciamo",
    responseAfter: ".",
  },
  de: {
    articleAfter: "Das Gleis war schon angekündigt.",
    prompt: "Der Zug fährt in zehn Minuten. Schaffen wir es?",
    responseBefore: "Ja, ",
    responsePhrase: "wir schaffen es",
    responseAfter: ".",
  },
  es: {
    articleAfter: "El andén ya estaba anunciado.",
    prompt: "El tren sale en diez minutos. ¿Llegamos?",
    responseBefore: "Sí, ",
    responsePhrase: "llegamos",
    responseAfter: ".",
  },
  fr: {
    articleAfter: "Le quai était déjà annoncé.",
    prompt: "Le train part dans dix minutes. On va y arriver ?",
    responseBefore: "Oui, ",
    responsePhrase: "on va y arriver",
    responseAfter: ".",
  },
};

function ThreadPhrase({ children }: { children: ReactNode }) {
  return (
    <motion.mark
      layoutId="l2-living-thread-phrase"
      className={styles.threadPhrase}
      transition={{ layout: { duration: 0.55, ease: EASE_OUT } }}
    >
      {children}
    </motion.mark>
  );
}

function ThreadScene({
  scene,
  language,
}: {
  scene: (typeof TEACHING_PILLARS)[number]["id"];
  language: LanguageCode;
}) {
  const phrase = LANDING_LANGUAGE_PROFILES.find((item) => item.code === language) ?? LANDING_LANGUAGE_PROFILES[0];
  const threadCopy = THREAD_LANGUAGE_COPY[language];

  if (scene === "life") {
    return (
      <div className={`${styles.threadScene} ${styles.threadLife}`}>
        <div className={styles.threadSignals}>
          <span>
            {LANGUAGES[language].flag} {LANGUAGES[language].nativeLabel}
          </span>
          <span>Your interests</span>
          <span>Your level</span>
          <span>Your rhythm</span>
        </div>
        <div className={styles.threadArticle}>
          <p className={styles.threadArticleKicker}>
            A {LANGUAGES[language].label.toLowerCase()} story chosen from your world
          </p>
          <p lang={language}>
            {phrase.pre}
            <ThreadPhrase>{phrase.phrase}</ThreadPhrase>
            {phrase.post}
          </p>
          <span className={styles.threadArticleGhost} lang={language}>
            {threadCopy.articleAfter}
          </span>
        </div>
      </div>
    );
  }

  if (scene === "input") {
    return (
      <div className={`${styles.threadScene} ${styles.threadInput}`}>
        <p className={styles.threadInputSentence} lang={language}>
          {phrase.pre}
          <ThreadPhrase>{phrase.phrase}</ThreadPhrase>
          {phrase.post}
        </p>
        <div className={styles.threadSupports}>
          <span>Hear it</span>
          <span>{phrase.gloss}</span>
          <span>Why it fits here</span>
        </div>
      </div>
    );
  }

  if (scene === "language") {
    return (
      <div className={`${styles.threadScene} ${styles.threadPersonal}`}>
        <div className={styles.threadSavedPhrase} lang={language}>
          <ThreadPhrase>{phrase.phrase}</ThreadPhrase>
          <p>{phrase.gloss}</p>
        </div>
        <p className={styles.threadOriginalMoment} lang={language}>
          {phrase.pre}
          <strong>{phrase.phrase}</strong>
          {phrase.post}
          <span>where you first met it</span>
        </p>
      </div>
    );
  }

  if (scene === "pressure") {
    return (
      <div className={`${styles.threadScene} ${styles.threadPressure}`}>
        <p className={styles.threadPrompt} lang={language}>
          {threadCopy.prompt}
        </p>
        <p className={styles.threadResponse} lang={language}>
          {threadCopy.responseBefore}
          <ThreadPhrase>{threadCopy.responsePhrase}</ThreadPhrase>
          {threadCopy.responseAfter}
        </p>
        <span className={styles.threadPressurePulse}>the moment is moving</span>
      </div>
    );
  }

  return (
    <div className={`${styles.threadScene} ${styles.threadMemory}`}>
      <div className={styles.threadMemorySource} lang={language}>
        <ThreadPhrase>{threadCopy.responsePhrase}</ThreadPhrase>
        <span>used successfully</span>
      </div>
      <svg className={styles.threadBranches} viewBox="0 0 560 260" aria-hidden="true">
        <path d="M280 22 C280 92 108 82 88 174" />
        <path className={styles.threadBranchActive} d="M280 22 C280 96 280 112 280 190" />
        <path d="M280 22 C280 92 452 82 472 174" />
      </svg>
      <div className={styles.threadOutcomes}>
        <span>Short repair</span><strong>Harder conversation</strong><span>Gentler next step</span>
      </div>
    </div>
  );
}

export function LoopDemo() {
  const reduceMotion = useReducedMotion();
  const { language } = useLandingLanguage();
  const preludeRef = useRef<HTMLDivElement>(null);
  const preludePathRef = useRef<SVGSVGElement>(null);
  const preludeRailRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGSVGElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [preludeGeometry, setPreludeGeometry] = useState(DEFAULT_PRELUDE_GEOMETRY);
  const [stageGeometry, setStageGeometry] = useState(DEFAULT_STAGE_GEOMETRY);
  const [geometryReady, setGeometryReady] = useState(false);
  const { scrollYProgress } = useScroll({
    target: threadRef,
    offset: ["start start", "end end"],
  });
  const threadProgress = useTransform(
    scrollYProgress,
    [0, 0.18, 0.36, 0.54, 0.72, 0.82],
    [0.1, 0.3, 0.5, 0.7, 0.9, 1],
    { clamp: true },
  );
  const active = TEACHING_PILLARS[activeIndex];

  useLayoutEffect(() => {
    const prelude = preludeRef.current;
    const preludeSvg = preludePathRef.current;
    const preludeRail = preludeRailRef.current;
    const sticky = stickyRef.current;
    const svg = pathRef.current;
    const rail = railRef.current;
    if (!prelude || !preludeSvg || !preludeRail || !sticky || !svg || !rail) return;

    const updateGeometry = () => {
      const preludeSvgBounds = preludeSvg.getBoundingClientRect();
      const preludeRailBounds = preludeRail.getBoundingClientRect();
      const svgBounds = svg.getBoundingClientRect();
      const railBounds = rail.getBoundingClientRect();
      if (
        preludeSvgBounds.width <= 0 ||
        preludeSvgBounds.height <= 0 ||
        svgBounds.width <= 0 ||
        svgBounds.height <= 0
      ) return;

      setPreludeGeometry(
        createPreludeThreadGeometry({
          width: preludeSvgBounds.width,
          height: preludeSvgBounds.height,
          railX: preludeRailBounds.left + preludeRailBounds.width / 2 - preludeSvgBounds.left,
          railWidth: preludeRailBounds.width,
        }),
      );
      setStageGeometry(
        createStageThreadGeometry({
          width: svgBounds.width,
          height: svgBounds.height,
          railX: railBounds.left + railBounds.width / 2 - svgBounds.left,
          railWidth: railBounds.width,
        }),
      );
      setGeometryReady(true);
    };

    updateGeometry();
    const observer = new ResizeObserver(updateGeometry);
    observer.observe(prelude);
    observer.observe(preludeRail);
    observer.observe(sticky);
    observer.observe(rail);
    window.addEventListener("orientationchange", updateGeometry);

    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", updateGeometry);
    };
  }, []);

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    const nextIndex = teachingPillarIndex(progress);
    setActiveIndex((current) => (current === nextIndex ? current : nextIndex));
  });

  useEffect(() => {
    setActiveIndex(teachingPillarIndex(scrollYProgress.get()));
  }, [scrollYProgress]);

  useEffect(() => {
    if (threadRef.current) threadRef.current.dataset.l2Expression = active.expression;
    publishNarratorMood(threadRef.current, active.expression);
  }, [active.expression]);

  return (
    <>
      <div ref={preludeRef} className={styles.threadPrelude}>
        <Reveal className={styles.sectionHead}>
          <p className={styles.eyebrow}>How I teach</p>
          <h2 id="loop-title">Nothing you learn lives alone.</h2>
          <p className={styles.lead}>
            I connect what interests you, what you notice, what you practise, and what you
            struggle to say—so every session can begin further ahead.
          </p>
        </Reveal>
        <div ref={preludeRailRef} className={styles.threadPreludeRail} aria-hidden="true" />
        <svg
          ref={preludePathRef}
          className={styles.threadPreludePath}
          data-ready={geometryReady}
          viewBox={preludeGeometry.viewBox}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className={styles.threadPathGhost} d={preludeGeometry.path} />
          <path className={styles.threadPathLive} d={preludeGeometry.path} />
        </svg>
      </div>

      <div ref={threadRef} className={styles.threadExperience} data-l2-expression={active.expression}>
        <div ref={stickyRef} className={styles.threadSticky}>
          <svg
            ref={pathRef}
            className={styles.threadPath}
            data-ready={geometryReady}
            viewBox={stageGeometry.viewBox}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path className={styles.threadPathGhost} d={stageGeometry.path} />
            <motion.path
              className={styles.threadPathLive}
              d={stageGeometry.path}
              style={reduceMotion ? undefined : { pathLength: threadProgress }}
            />
          </svg>

        <div ref={railRef} className={styles.threadRail} aria-hidden="true" />

        <div className={styles.threadCopy}>
          <motion.div
            key={active.id}
            className={styles.threadCopyInner}
            initial={reduceMotion ? false : { opacity: 0.58, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT }}
          >
            <span className={styles.threadNumber}>0{activeIndex + 1}</span>
            <h3>{active.title}</h3>
            <p>{active.copy}</p>
          </motion.div>
        </div>

        <div className={styles.threadStage}>
          <AnimatePresence mode="sync" initial={false}>
            <motion.div
              key={`${active.id}-${language}`}
              className={styles.threadSceneShell}
              initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -18, scale: 0.985 }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: EASE_OUT }}
            >
              <ThreadScene scene={active.id} language={language} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className={styles.threadTicks} aria-hidden="true">
          {TEACHING_PILLARS.map((pillar, index) => (
            <span key={pillar.id} data-active={index <= activeIndex} />
          ))}
        </div>

        <AnimatePresence>
          {active.id === "memory" ? (
            <motion.p
              className={styles.threadClosing}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.42, ease: EASE_OUT, delay: 0.12 }}
            >
              Every encounter leaves the next lesson a little wiser.
            </motion.p>
          ) : null}
        </AnimatePresence>
        </div>

        <ol className={styles.srOnly}>
          {TEACHING_PILLARS.map((pillar) => (
            <li key={pillar.id}><strong>{pillar.title}.</strong> {pillar.copy}</li>
          ))}
        </ol>
      </div>

      <div className={styles.threadHandoff} aria-hidden="true">
        <span />
      </div>
    </>
  );
}
