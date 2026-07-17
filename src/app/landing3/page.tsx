"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import type { ReactNode } from "react";
import styles from "./landing3.module.css";

const easeOut = [0.22, 1, 0.36, 1] as const;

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
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduceMotion ? 0 : 0.48, delay, ease: easeOut }}
    >
      {children}
    </motion.div>
  );
}

function Brand() {
  return (
    <Link className={styles.brand} href="/landing3" aria-label="L2 landing page">
      <Image
        src="/brand/l2-face-smile-transparent.svg"
        width={32}
        height={32}
        alt=""
        priority
      />
      <span>L2</span>
    </Link>
  );
}

function CoachNote() {
  return (
    <article className={styles.coachNote} aria-label="Example of how L2 prepares a learner's next session">
      <div className={styles.noteTopline}>
        <span className={styles.noteIdentity}>
          <Image
            src="/brand/l2-face-smile-transparent.svg"
            width={30}
            height={30}
            alt=""
          />
          <span>
            <strong>Prepared for you</strong>
            <small>Tuesday, 18:30</small>
          </span>
        </span>
        <span className={styles.status}>Next session</span>
      </div>

      <div className={styles.noteStatement}>
        <span>Last time</span>
        <p>You had the idea, but paused when you needed to ask for clarification.</p>
      </div>

      <div className={styles.noteDivider} />

      <div className={styles.noteStatement}>
        <span>We will pick up here</span>
        <p>Ask for a clearer deadline, then hold your ground when the answer stays vague.</p>
      </div>

      <div className={styles.focusPhrase}>
        <MessageCircle aria-hidden="true" />
        <span>
          <small>Conversation focus</small>
          Could you clarify what you need by Friday?
        </span>
      </div>

      <div className={styles.noteFooter}>
        <span>1 reading</span>
        <span>2 saved phrases</span>
        <span>1 roleplay</span>
      </div>
    </article>
  );
}

function BeforeEvidence() {
  return (
    <div className={styles.preparation} aria-label="Recent learning becomes a prepared Mission">
      <div className={styles.sourceLine}>
        <span className={styles.sourceIcon}><BookOpen aria-hidden="true" /></span>
        <div>
          <small>Recent reading</small>
          <strong>A meeting that would not end</strong>
          <p>You saved two ways to ask for a decision.</p>
        </div>
      </div>
      <div className={styles.threadConnector} aria-hidden="true"><span /></div>
      <div className={styles.sourceLine}>
        <span className={styles.sourceIcon}><RotateCcw aria-hidden="true" /></span>
        <div>
          <small>Recurring pattern</small>
          <strong>You soften the question too much</strong>
          <p>L2 keeps the useful detail, not a generic score.</p>
        </div>
      </div>
      <div className={styles.missionLine}>
        <span>Prepared Mission</span>
        <strong>Get a direct answer without sounding abrupt</strong>
        <Link href="/sign-up">Start with a plan <ArrowRight aria-hidden="true" /></Link>
      </div>
    </div>
  );
}

function ConversationEvidence() {
  return (
    <div className={styles.conversation} aria-label="Example of a focused conversation with L2">
      <div className={styles.conversationBar}>
        <span className={styles.conversationTitle}>
          <Image
            src="/brand/l2-face-smile-transparent.svg"
            width={28}
            height={28}
            alt=""
          />
          Deadline conversation
        </span>
        <span>Turn 4</span>
      </div>
      <div className={styles.focusBar}>
        <span>Focus</span>
        Ask for a clear commitment
      </div>
      <div className={styles.dialogue}>
        <p className={styles.coachBubble}>I should have an update for you sometime next week.</p>
        <p className={styles.learnerBubble}>Could you clarify which day I should expect it?</p>
        <p className={styles.coachBubble}>Thursday afternoon. If anything changes, I will tell you by Wednesday.</p>
      </div>
      <div className={styles.coachPrompt}>
        <span>Coach</span>
        <p>That was clear and natural. Now confirm who will send the update.</p>
      </div>
    </div>
  );
}

function ReviewEvidence() {
  return (
    <div className={styles.reviewSheet} aria-label="Example of specific review and next actions">
      <div className={styles.reviewHeading}>
        <span>Conversation review</span>
        <strong>Clearer under pressure</strong>
      </div>
      <div className={styles.reviewRow}>
        <Check aria-hidden="true" />
        <div>
          <small>What worked</small>
          <strong>You asked for a date instead of accepting “next week.”</strong>
        </div>
      </div>
      <div className={styles.reviewRow}>
        <RotateCcw aria-hidden="true" />
        <div>
          <small>Keep working on</small>
          <strong>Confirm the person responsible before you close.</strong>
        </div>
      </div>
      <div className={styles.nextAction}>
        <span>Next action</span>
        <p>Try the same move in a travel delay, with less preparation.</p>
        <span className={styles.savedLabel}>Saved for a future Mission</span>
      </div>
    </div>
  );
}

const days = [
  { day: "Mon", time: "Anytime", kind: "self" },
  { day: "Tue", time: "18:30", kind: "coach" },
  { day: "Wed", time: "Anytime", kind: "self" },
  { day: "Thu", time: "18:30", kind: "coach" },
  { day: "Fri", time: "Anytime", kind: "self" },
];

function RhythmEvidence() {
  return (
    <div className={styles.rhythm} aria-label="A weekly learning rhythm with chosen coach hours">
      <div className={styles.rhythmTopline}>
        <span>
          <CalendarDays aria-hidden="true" />
          Your weekly rhythm
        </span>
        <Link href="/sign-up">Choose your hours</Link>
      </div>
      <div className={styles.week}>
        {days.map((item) => (
          <div className={item.kind === "coach" ? styles.coachDay : styles.selfDay} key={item.day}>
            <span>{item.day}</span>
            <strong>{item.time}</strong>
            <small>{item.kind === "coach" ? "With L2" : "Read or review"}</small>
          </div>
        ))}
      </div>
      <div className={styles.rhythmExplanation}>
        <span><i className={styles.selfDot} /> Read and review when it suits you</span>
        <span><i className={styles.coachDot} /> Meet L2 for prepared conversation</span>
      </div>
    </div>
  );
}

function Chapter({
  id,
  title,
  heading,
  body,
  children,
}: {
  id: string;
  title: string;
  heading: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.chapter} id={id} aria-labelledby={`${id}-title`}>
      <Reveal className={styles.chapterIntro}>
        <p className={styles.chapterName}>{title}</p>
        <h2 id={`${id}-title`}>{heading}</h2>
        <p className={styles.chapterBody}>{body}</p>
      </Reveal>
      <Reveal className={styles.chapterEvidence} delay={0.05}>
        {children}
      </Reveal>
    </section>
  );
}

export default function LandingThreePage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>

      <header className={styles.siteHeader}>
        <Brand />
        <nav className={styles.nav} aria-label="Main navigation">
          <a className={styles.rhythmLink} href="#rhythm">The rhythm</a>
          <Link className={styles.signIn} href="/sign-in">Sign in</Link>
          <Link className={styles.navCta} href="/sign-up">
            Meet L2 <ArrowRight aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main className={styles.content} id="main-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="hero-title">
        <motion.div
          className={styles.heroCopy}
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.52, ease: easeOut }}
        >
          <p className={styles.heroKicker}>Language learning with continuity</p>
          <h1 id="hero-title">A language coach that remembers where you left off.</h1>
          <p className={styles.heroBody}>
            L2 keeps the useful thread between what you read, what you try to say, where you hesitate, and what should come next.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.primaryCta} href="/sign-up">
              Start with L2 <ArrowRight aria-hidden="true" />
            </Link>
            <a className={styles.textCta} href="#before-you-meet">See how the relationship works</a>
          </div>
        </motion.div>

        <motion.div
          className={styles.heroVisual}
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.58, delay: reduceMotion ? 0 : 0.08, ease: easeOut }}
        >
          <p className={styles.marginNote}>Your last session becomes the beginning of the next one.</p>
          <CoachNote />
        </motion.div>
        </section>

        <div className={styles.sequence}>
        <Chapter
          id="before-you-meet"
          title="Before you meet"
          heading="The conversation starts before you say hello."
          body="Recent reading, saved language, and recurring patterns inform the Missions waiting for you. You arrive with a direction, not an empty chat box."
        >
          <BeforeEvidence />
        </Chapter>

        <Chapter
          id="together"
          title="When you’re together"
          heading="Practice the moment you actually care about."
          body="Bring a reading, a few saved terms, or a real situation into the conversation. L2 keeps the focus visible and helps without taking the sentence away from you."
        >
          <ConversationEvidence />
        </Chapter>

        <Chapter
          id="after"
          title="After the conversation"
          heading="A mistake should have somewhere useful to go."
          body="The review names what worked, isolates one pattern worth repairing, and turns it into a specific next action. Useful phrases return to your library instead of disappearing with the chat."
        >
          <ReviewEvidence />
        </Chapter>

        <Chapter
          id="rhythm"
          title="Rhythm"
          heading="Choose coach hours you can keep."
          body="Treat deeper conversation like an appointment with a teacher. Read and review throughout the week, then meet L2 at the times you chose with prepared Missions ready."
        >
          <RhythmEvidence />
        </Chapter>
        </div>

        <section className={styles.deal} aria-labelledby="deal-title">
        <Reveal className={styles.dealInner}>
          <div className={styles.dealFace}>
            <Image
              src="/brand/l2-face-smile-transparent.svg"
              width={74}
              height={74}
              alt="L2's smiling companion face"
            />
          </div>
          <div className={styles.dealCopy}>
            <p>The deal</p>
            <h2 id="deal-title">L2 will pay attention. You keep showing up honestly.</h2>
            <p>
              L2 remembers the details that can improve your next conversation. You let the language be messy, try again, and keep talking like it matters.
            </p>
          </div>
          <div className={styles.dealActions}>
            <Link className={styles.primaryCta} href="/sign-up">
              Start with L2 <ArrowRight aria-hidden="true" />
            </Link>
            <Link className={styles.dealSignIn} href="/sign-in">I already use L2</Link>
          </div>
        </Reveal>
        </section>
      </main>

      <footer className={styles.footer}>
        <Brand />
        <p>Calm, personal language learning for adults.</p>
        <div>
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up">Create an account</Link>
        </div>
      </footer>
    </div>
  );
}
