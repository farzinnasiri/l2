"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Check,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { useState, type PointerEvent, type ReactNode } from "react";

import { L2Face, type L2Expression } from "@/components/l2-face/l2-face";
import styles from "./landing1.module.css";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const HERO_STATES: Array<{
  expression: L2Expression;
  label: string;
  mustache?: boolean;
}> = [
  { expression: "playful", label: "L2 looks ready to begin" },
  { expression: "wideEyed", label: "L2 is paying close attention" },
  { expression: "thinking", label: "L2 is thinking about what comes next" },
  {
    expression: "pokerFace",
    label: "L2 puts on a very serious mustache",
    mustache: true,
  },
  { expression: "winking", label: "L2 approves of your curiosity" },
  { expression: "excited", label: "L2 is ready when you are" },
];

const PROOF_STEPS = [
  {
    time: "Yesterday",
    title: "You met a phrase in something worth reading.",
    detail: "Non so se ce la faccio in tempo.",
    expression: "thinking" as const,
  },
  {
    time: "Today",
    title: "I bring it back when you have to reach for it.",
    detail: "Say: I can get it done by tomorrow.",
    expression: "wideEyed" as const,
  },
  {
    time: "In conversation",
    title: "You use it because the moment calls for it.",
    detail: "Sì, ce la faccio entro domani.",
    expression: "happy" as const,
  },
  {
    time: "Next time",
    title: "I remember what worked and where you hesitated.",
    detail: "One useful retry, already waiting.",
    expression: "winking" as const,
  },
];

const REFUSALS = [
  {
    label: "No leaderboard",
    copy: "Your language is not a race against strangers.",
  },
  {
    label: "No XP economy",
    copy: "A number going up is not the same as your voice showing up.",
  },
  {
    label: "No chapter treadmill",
    copy: "Real conversations do not unlock after Unit 37.",
  },
  {
    label: "No streak hostage situation",
    copy: "Miss a day. I will remember the work, not punish the gap.",
  },
  {
    label: "No grammar museum",
    copy: "Grammar appears when it unlocks meaning. It is not the destination.",
  },
];

function Reveal({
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
      initial={{ opacity: 0, y: reduceMotion ? 0 : 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{
        duration: reduceMotion ? 0 : 0.52,
        delay: reduceMotion ? 0 : delay,
        ease: EASE_OUT,
      }}
    >
      {children}
    </motion.div>
  );
}

function Mustache() {
  return (
    <span className={styles.mustache} aria-hidden="true">
      <span />
      <span />
    </span>
  );
}

function HeroFace() {
  const [stateIndex, setStateIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 190, damping: 22, mass: 0.55 });
  const y = useSpring(rawY, { stiffness: 190, damping: 22, mass: 0.55 });
  const rotateX = useTransform(y, [-0.5, 0.5], [5, -5]);
  const rotateY = useTransform(x, [-0.5, 0.5], [-6, 6]);
  const current = HERO_STATES[stateIndex];

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (reduceMotion) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    rawX.set((event.clientX - bounds.left) / bounds.width - 0.5);
    rawY.set((event.clientY - bounds.top) / bounds.height - 0.5);
  }

  function resetTilt() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <div className={styles.heroFaceShell}>
      <span className={styles.orbitOne} aria-hidden="true" />
      <span className={styles.orbitTwo} aria-hidden="true" />
      <motion.button
        type="button"
        className={styles.faceButton}
        onClick={() => setStateIndex((currentIndex) => (currentIndex + 1) % HERO_STATES.length)}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        onPointerCancel={resetTilt}
        style={reduceMotion ? undefined : { rotateX, rotateY }}
        whileTap={reduceMotion ? undefined : { scale: 0.97 }}
        aria-label="Change L2's expression"
      >
        <L2Face expression={current.expression} size="card" className={styles.heroFace} />
        {current.mustache ? <Mustache /> : null}
      </motion.button>
      <p className={styles.faceHint}>
        <span aria-hidden="true">↳</span> Tap my face. I contain multitudes.
      </p>
      <span className={styles.srOnly} aria-live="polite">
        {current.label}
      </span>
    </div>
  );
}

function CompactFace({
  expression,
  mustache = false,
}: {
  expression: L2Expression;
  mustache?: boolean;
}) {
  return (
    <div className={styles.compactFace}>
      <L2Face expression={expression} size="companion" />
      {mustache ? <Mustache /> : null}
    </div>
  );
}

export default function LandingOnePage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>

      <header className={styles.header}>
        <Link className={styles.brand} href="/landing1" aria-label="L2 landing page">
          <L2Face expression="happy" size="dock" />
          <span>L2</span>
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href="#relationship">How I work</a>
          <a className={styles.refusalLink} href="#refusals">What I refuse</a>
          <Link href="/sign-in">Sign in</Link>
          <Link className={styles.navCta} href="/sign-up">
            Meet L2 <ArrowRight aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <motion.div
            className={styles.heroCopy}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.58, ease: EASE_OUT }}
          >
            <p className={styles.hello}>Hi. I&apos;m L2.</p>
            <h1 id="hero-title">
              Most language apps want your attention. <em>I want your commitment.</em>
            </h1>
            <p className={styles.heroBody}>
              Bring me what you read, what you tried to say, and where you got stuck. I&apos;ll
              turn it into the next useful conversation, then remember where we left off.
            </p>
            <div className={styles.heroActions}>
              <Link className={styles.primaryCta} href="/sign-up">
                Start with L2 <ArrowRight aria-hidden="true" />
              </Link>
              <a className={styles.textCta} href="#relationship">
                See what I remember <ArrowDown aria-hidden="true" />
              </a>
            </div>
            <p className={styles.heroAside}>
              No leaderboard. No streak repair. No pretending that tapping is fluency.
            </p>
          </motion.div>

          <motion.div
            className={styles.heroStage}
            initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: reduceMotion ? 0 : 0.7,
              delay: reduceMotion ? 0 : 0.08,
              ease: EASE_OUT,
            }}
          >
            <HeroFace />
            <div className={styles.memorySlip}>
              <span>Where we left off</span>
              <strong>You understood the idea.</strong>
              <p>Tomorrow, we make it easier to say.</p>
            </div>
          </motion.div>
        </section>

        <section id="relationship" className={styles.relationship} aria-labelledby="relationship-title">
          <Reveal className={styles.relationshipIntro}>
            <CompactFace expression="thinking" />
            <div>
              <p className={styles.speechLabel}>Listen, here is the important part.</p>
              <h2 id="relationship-title">
                I won&apos;t teach you the whole language today. I&apos;ll know where to start tomorrow.
              </h2>
            </div>
          </Reveal>

          <div className={styles.proofIntro}>
            <p>Don&apos;t take my face for it.</p>
            <span>Watch one learning thread stay alive.</span>
          </div>

          <ol className={styles.proofTrack}>
            {PROOF_STEPS.map((step, index) => (
              <motion.li
                key={step.time}
                initial={{ opacity: 0, x: reduceMotion ? 0 : index % 2 === 0 ? -18 : 18 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.46,
                  delay: reduceMotion ? 0 : index * 0.05,
                  ease: EASE_OUT,
                }}
              >
                <div className={styles.proofFace} aria-hidden="true">
                  <L2Face expression={step.expression} size="guide" />
                </div>
                <div className={styles.proofCopy}>
                  <span>{step.time}</span>
                  <h3>{step.title}</h3>
                  <p lang={index === 0 || index === 2 ? "it" : undefined}>{step.detail}</p>
                </div>
                <span className={styles.proofNumber} aria-hidden="true">
                  0{index + 1}
                </span>
              </motion.li>
            ))}
          </ol>

          <Reveal className={styles.relationshipClose}>
            <p>Continuity is not a feature tucked in a menu.</p>
            <strong>It is the relationship.</strong>
          </Reveal>
        </section>

        <section id="refusals" className={styles.refusals} aria-labelledby="refusals-title">
          <div className={styles.refusalShell}>
            <Reveal className={styles.refusalNarrator}>
              <CompactFace expression="pokerFace" mustache />
              <p>I put on the mustache because I have standards.</p>
            </Reveal>

            <div className={styles.refusalContent}>
              <Reveal>
                <p className={styles.sectionIndex}>Proudly absent</p>
                <h2 id="refusals-title">I left out the parts that make learning look productive.</h2>
                <p className={styles.refusalLead}>
                  There are enough language-learning games. L2 is for people who want the
                  language to leave the screen with them.
                </p>
              </Reveal>

              <ul className={styles.refusalList}>
                {REFUSALS.map((item, index) => (
                  <motion.li
                    key={item.label}
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.5 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.4,
                      delay: reduceMotion ? 0 : index * 0.045,
                      ease: EASE_OUT,
                    }}
                  >
                    <X aria-hidden="true" />
                    <strong>{item.label}</strong>
                    <p>{item.copy}</p>
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className={styles.commitment} aria-labelledby="commitment-title">
          <Reveal className={styles.commitmentHeading}>
            <CompactFace expression="sideEye" />
            <div>
              <p>This is the part where I am supposed to convince everyone.</p>
              <h2 id="commitment-title">I would rather be honest about who this is for.</h2>
            </div>
          </Reveal>

          <div className={styles.commitmentSplit}>
            <Reveal className={styles.notForYou}>
              <div className={styles.commitmentTitle}>
                <Minus aria-hidden="true" />
                <h3>This is probably not for you if...</h3>
              </div>
              <ul>
                <li>You want a game to win.</li>
                <li>You want progress without ever trying to speak.</li>
                <li>You want five minutes of tapping to feel like learning.</li>
              </ul>
            </Reveal>
            <Reveal className={styles.forYou} delay={0.08}>
              <div className={styles.commitmentTitle}>
                <Check aria-hidden="true" />
                <h3>It might be exactly for you if...</h3>
              </div>
              <ul>
                <li>You care about real conversations.</li>
                <li>You can show up imperfectly and try again.</li>
                <li>You want yesterday&apos;s effort to improve tomorrow&apos;s practice.</li>
              </ul>
            </Reveal>
          </div>

          <Reveal className={styles.rhythmStatement}>
            <p>I do not need perfect discipline.</p>
            <strong>I need a rhythm we can keep.</strong>
          </Reveal>
        </section>

        <section className={styles.questions} aria-labelledby="questions-title">
          <Reveal className={styles.questionsIntro}>
            <CompactFace expression="suspicious" />
            <div>
              <p>Good commitments survive good questions.</p>
              <h2 id="questions-title">Ask before we begin.</h2>
            </div>
          </Reveal>

          <div className={styles.questionList}>
            <details>
              <summary>
                Is this just another chatbot?
                <Plus aria-hidden="true" />
              </summary>
              <p>
                No. Conversation is one part of the relationship. Reading, saved language,
                retrieval, practice, and feedback stay connected around it.
              </p>
            </details>
            <details>
              <summary>
                Do I need to use L2 every day?
                <Plus aria-hidden="true" />
              </summary>
              <p>
                No. Choose a rhythm that fits your life. Miss a day and return without a guilt
                ceremony. The useful thread will still be there.
              </p>
            </details>
            <details>
              <summary>
                Will you correct everything I say?
                <Plus aria-hidden="true" />
              </summary>
              <p>
                No. A conversation should keep moving. L2 focuses on the correction that matters
                now, shows why it matters, and gives you another try.
              </p>
            </details>
            <details>
              <summary>
                What if I disappear for a week?
                <Plus aria-hidden="true" />
              </summary>
              <p>
                I will not punish the gap. We will restart from the strongest useful thread, with
                one clear next step instead of a backlog of shame.
              </p>
            </details>
          </div>
        </section>

        <section className={styles.finalCta} aria-labelledby="final-title">
          <Reveal className={styles.finalFace}>
            <L2Face expression="excited" autoPlay={false} size="card" />
          </Reveal>
          <Reveal className={styles.finalCopy} delay={0.06}>
            <p>So, here is the deal.</p>
            <h2 id="final-title">I&apos;ll pay attention. You keep showing up.</h2>
            <p>
              Not perfectly. Not competitively. Just honestly, for long enough that the language
              starts belonging to you.
            </p>
            <div className={styles.finalActions}>
              <Link className={styles.finalButton} href="/sign-up">
                Make the commitment <ArrowRight aria-hidden="true" />
              </Link>
              <Link href="/sign-in">I already use L2</Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>L2</span>
        <p>A language-learning relationship for adults.</p>
        <span>Built for the long conversation.</span>
      </footer>
    </div>
  );
}
