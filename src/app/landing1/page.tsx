"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  MessageCircle,
  Mic2,
  Sparkles,
} from "lucide-react";

import { L2Mark } from "@/components/l2-mark";
import styles from "./landing1.module.css";

const LEARNING_STEPS = [
  {
    title: "Meet it",
    text: "Read or hear language in context.",
  },
  {
    title: "Notice it",
    text: "Save the phrases worth remembering.",
  },
  {
    title: "Retrieve it",
    text: "Bring it back before it fades.",
  },
  {
    title: "Use it",
    text: "Say what you mean in a real exchange.",
  },
  {
    title: "Meet it again",
    text: "Recognize it faster the next time.",
  },
] as const;

const reveal = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
};

export default function LandingOnePage() {
  const reduceMotion = useReducedMotion();
  const viewport = { once: true, amount: 0.2 };
  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className={styles.page}>
      <a className={`${styles.skipLink} ${styles.focusable}`} href="#main-content">
        Skip to main content
      </a>

      <header className="relative z-20 border-b border-[color:var(--landing-line)]">
        <nav
          aria-label="Primary navigation"
          className={`${styles.container} flex h-18 items-center justify-between gap-4`}
        >
          <Link
            href="/landing1"
            aria-label="L2 home"
            className={`${styles.focusable} flex min-h-11 items-center gap-2 rounded-md pr-2 text-[15px] font-semibold tracking-[-0.02em]`}
          >
            <L2Mark priority className="size-8" />
            <span>L2</span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <a
              href="#how-it-works"
              className={`${styles.focusable} hidden min-h-11 items-center rounded-md px-3 text-sm font-medium text-[color:var(--landing-pencil)] hover:text-[color:var(--landing-ink)] sm:flex`}
            >
              How it works
            </a>
            <Link
              href="/sign-in"
              className={`${styles.focusable} flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-[color:var(--landing-pencil)] hover:text-[color:var(--landing-ink)]`}
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className={`${styles.primaryAction} ${styles.focusable}`}
            >
              Start learning
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
            </Link>
          </div>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className="relative pb-20 pt-16 sm:pb-28 sm:pt-24 lg:pb-36 lg:pt-28">
          <div className={`${styles.container} relative`}>
            <motion.div
              initial="hidden"
              animate="visible"
              variants={reveal}
              transition={transition}
              className="mx-auto max-w-4xl text-center"
            >
              <p className="mb-5 text-xs font-semibold uppercase tracking-[0.15em] text-[color:var(--landing-green-dark)]">
                Language that stays with you
              </p>
              <h1 className="text-balance text-[clamp(2.6rem,7vw,5.75rem)] font-bold leading-[0.98] tracking-[-0.065em]">
                Turn what you understand into language you can{" "}
                <span className={styles.heroWord}>use.</span>
              </h1>
              <p className="mx-auto mt-7 max-w-2xl text-pretty text-base leading-7 text-[color:var(--landing-pencil)] sm:text-lg sm:leading-8">
                L2 brings reading, memory, practice, and conversation into one clear
                learning rhythm, so the words you recognize become the words you reach
                for.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/sign-up"
                  className={`${styles.primaryAction} ${styles.focusable} w-full sm:w-auto`}
                >
                  Start learning
                  <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                </Link>
                <a
                  href="#how-it-works"
                  className={`${styles.secondaryAction} ${styles.focusable} w-full sm:w-auto`}
                >
                  See how it works
                </a>
              </div>
            </motion.div>

            <motion.div
              initial="hidden"
              animate="visible"
              variants={reveal}
              transition={{ ...transition, delay: reduceMotion ? 0 : 0.12 }}
              className={`${styles.productFrame} mx-auto mt-14 max-w-5xl overflow-hidden sm:mt-20`}
            >
              <div className="flex h-11 items-center justify-between border-b border-[color:var(--landing-line)] px-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-[color:var(--landing-pencil)]">
                  <L2Mark className="size-5" />
                  Today
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[color:var(--landing-pencil)]">
                  <span className="size-1.5 rounded-full bg-[color:var(--landing-green)]" />
                  Coach is here
                </div>
              </div>

              <div className="grid lg:grid-cols-[0.86fr_1.14fr]">
                <div className={`${styles.coachPanel} flex flex-col justify-between p-5 sm:p-8 lg:min-h-[25rem]`}>
                  <div>
                    <div className="mb-8 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--landing-green-dark)]">
                        Your brief
                      </span>
                      <span className="rounded-full border border-[color:color-mix(in_oklch,var(--landing-green)_35%,var(--landing-line))] bg-[color:var(--landing-raised)] px-2.5 py-1 text-[11px] font-medium text-[color:var(--landing-green-dark)]">
                        10 min
                      </span>
                    </div>
                    <div className="flex items-start gap-4">
                      <L2Mark className="mt-1 size-11 sm:size-13" />
                      <div>
                        <p className="text-xl font-semibold leading-snug tracking-[-0.025em] sm:text-2xl">
                          Buongiorno, Maya.
                        </p>
                        <p className="mt-2 max-w-sm text-sm leading-6 text-[color:var(--landing-pencil)]">
                          Yesterday you saved a phrase from your reading. Let&apos;s bring
                          it into today&apos;s conversation.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-8 flex items-center justify-between border-t border-[color:color-mix(in_oklch,var(--landing-green)_20%,var(--landing-line))] pt-4">
                    <span className="text-sm font-medium">Continue where you left off</span>
                    <span className="flex size-9 items-center justify-center rounded-full bg-[color:var(--landing-green-dark)] text-[color:var(--landing-raised)]">
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-8">
                  <div className="mb-5 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--landing-pencil)]">
                        Missions
                      </p>
                      <h2 className="mt-1 text-xl font-semibold tracking-[-0.025em]">
                        Your next useful steps
                      </h2>
                    </div>
                    <span className="hidden text-xs text-[color:var(--landing-pencil)] sm:block">
                      Anytime
                    </span>
                  </div>

                  <div className="border-y border-[color:var(--landing-line)]">
                    <MissionRow
                      icon={BookOpen}
                      title="Read the next scene"
                      detail="A short story picked for your level"
                      action="6 min"
                    />
                    <MissionRow
                      icon={Sparkles}
                      title="Recall 5 phrases"
                      detail="Ready from your personal memory"
                      action="3 min"
                    />
                    <MissionRow
                      icon={Mic2}
                      title="Use it with L2"
                      detail="Practice the café exchange"
                      action="With L2"
                    />
                  </div>
                  <p className="mt-5 flex items-center gap-2 text-xs leading-5 text-[color:var(--landing-pencil)]">
                    <Check aria-hidden="true" className="size-3.5 text-[color:var(--landing-green-dark)]" />
                    L2 remembers what you have met, saved, and practiced.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="learning-loop-title"
          className="border-y border-[color:var(--landing-line)] bg-[color:var(--landing-raised)] py-20 sm:py-28"
        >
          <div className={styles.container}>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={viewport}
              variants={reveal}
              transition={transition}
              className="max-w-2xl"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[color:var(--landing-green-dark)]">
                One connected practice
              </p>
              <h2
                id="learning-loop-title"
                className="mt-4 text-balance text-3xl font-bold leading-tight tracking-[-0.045em] sm:text-5xl"
              >
                A phrase becomes yours by coming back in different ways.
              </h2>
            </motion.div>

            <ol className="relative mt-14 grid gap-8 sm:grid-cols-5 sm:gap-4">
              <div
                aria-hidden="true"
                className={`${styles.stepLine} absolute bottom-auto left-[1.05rem] top-5 h-[calc(100%-2.5rem)] w-px sm:left-[10%] sm:right-[10%] sm:top-5 sm:h-px sm:w-auto`}
              />
              {LEARNING_STEPS.map((step, index) => (
                <motion.li
                  key={step.title}
                  initial="hidden"
                  whileInView="visible"
                  viewport={viewport}
                  variants={reveal}
                  transition={{ ...transition, delay: reduceMotion ? 0 : index * 0.06 }}
                  className="relative grid grid-cols-[2.15rem_1fr] gap-4 sm:block"
                >
                  <span
                    aria-hidden="true"
                    className={`${styles.stepNode} relative z-10 flex size-9 items-center justify-center rounded-full text-xs font-semibold sm:mx-auto`}
                  >
                    {index + 1}
                  </span>
                  <div className="sm:mt-5 sm:text-center">
                    <h3 className="font-semibold tracking-[-0.015em]">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-5 text-[color:var(--landing-pencil)]">
                      {step.text}
                    </p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="rhythm-title" className="py-20 sm:py-32">
          <div className={`${styles.container} grid items-center gap-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-24`}>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={viewport}
              variants={reveal}
              transition={transition}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[color:var(--landing-green-dark)]">
                A steady relationship
              </p>
              <h2
                id="rhythm-title"
                className="mt-4 text-balance text-4xl font-bold leading-[1.05] tracking-[-0.05em] sm:text-5xl"
              >
                Open L2. Know what to do next.
              </h2>
              <p className="mt-6 max-w-lg text-base leading-7 text-[color:var(--landing-pencil)]">
                L2 keeps your next independent practice visible and your time with the
                coach intentional. You return to the language, not to a pile of settings.
              </p>
            </motion.div>

            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={viewport}
              variants={reveal}
              transition={{ ...transition, delay: reduceMotion ? 0 : 0.08 }}
              className="border-y border-[color:var(--landing-line)]"
            >
              <RhythmRow
                icon={BookOpen}
                eyebrow="Anytime"
                title="Read, notice, and retrieve"
                detail="Short missions are ready whenever you are."
              />
              <RhythmRow
                icon={MessageCircle}
                eyebrow="With L2"
                title="Bring the language into conversation"
                detail="Your coach connects the practice to what came before."
              />
              <div className="flex items-center gap-3 py-5 text-sm text-[color:var(--landing-pencil)]">
                <Clock3 aria-hidden="true" className="size-4 text-[color:var(--landing-green-dark)]" />
                <span>Coach time follows a rhythm you choose.</span>
              </div>
            </motion.div>
          </div>
        </section>

        <section aria-labelledby="final-title" className="px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="mx-auto max-w-[88rem] bg-[color:var(--landing-green-dark)] px-5 py-20 text-center text-[color:var(--landing-raised)] sm:px-8 sm:py-28">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={viewport}
              variants={reveal}
              transition={transition}
              className="mx-auto max-w-3xl"
            >
              <L2Mark className="mx-auto size-12" />
              <h2
                id="final-title"
                className="mt-6 text-balance text-4xl font-bold leading-[1.04] tracking-[-0.05em] sm:text-6xl"
              >
                Make the language part of your life.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-[color:color-mix(in_oklch,var(--landing-raised)_72%,transparent)] sm:text-base">
                Start with what you understand. L2 will help you notice, remember, and use
                more from there.
              </p>
              <Link
                href="/sign-up"
                className={`${styles.focusable} mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[color:var(--landing-raised)] px-5 text-sm font-semibold text-[color:var(--landing-green-dark)] transition-transform duration-150 active:scale-[0.97]`}
              >
                Start learning
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
              </Link>
            </motion.div>
          </div>
        </section>
      </main>

      <footer className={`${styles.container} flex flex-col items-center justify-between gap-3 py-8 text-xs text-[color:var(--landing-pencil)] sm:flex-row`}>
        <span>© {new Date().getFullYear()} L2</span>
        <span>Language for real life.</span>
      </footer>
    </div>
  );
}

type Icon = typeof BookOpen;

function MissionRow({
  icon: Icon,
  title,
  detail,
  action,
}: {
  icon: Icon;
  title: string;
  detail: string;
  action: string;
}) {
  return (
    <div className={`${styles.missionRow} flex items-center gap-3 py-4`}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--landing-green-soft)] text-[color:var(--landing-green-dark)]">
        <Icon aria-hidden="true" className="size-4" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        <p className="mt-0.5 truncate text-xs text-[color:var(--landing-pencil)]">{detail}</p>
      </div>
      <span className="shrink-0 text-[11px] font-medium text-[color:var(--landing-pencil)]">
        {action}
      </span>
    </div>
  );
}

function RhythmRow({
  icon: Icon,
  eyebrow,
  title,
  detail,
}: {
  icon: Icon;
  eyebrow: string;
  title: string;
  detail: string;
}) {
  return (
    <div className="grid grid-cols-[2.5rem_1fr] gap-4 border-b border-[color:var(--landing-line)] py-6 sm:grid-cols-[3rem_1fr] sm:py-8">
      <span className="flex size-10 items-center justify-center rounded-full border border-[color:var(--landing-line)] text-[color:var(--landing-green-dark)] sm:size-12">
        <Icon aria-hidden="true" className="size-4.5" strokeWidth={1.7} />
      </span>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[color:var(--landing-green-dark)]">
          {eyebrow}
        </p>
        <h3 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-[color:var(--landing-pencil)]">{detail}</p>
      </div>
    </div>
  );
}
