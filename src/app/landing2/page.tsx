"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Bookmark,
  Check,
  ChevronRight,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import "./landing2.css";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.48, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

function L2Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="l2-brand">
      <Image
        src="/brand/l2-face-smile-transparent.svg"
        alt=""
        width={44}
        height={44}
        priority
        className={compact ? "l2-brand-mark l2-brand-mark-compact" : "l2-brand-mark"}
      />
      <span>L2</span>
    </span>
  );
}

function PhraseTag({ muted = false }: { muted?: boolean }) {
  return <span className={muted ? "phrase-tag phrase-tag-muted" : "phrase-tag"}>ce la faccio</span>;
}

function Evidence({ children }: { children: ReactNode }) {
  return (
    <p className="evidence-line">
      <Check aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function HeroThread() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className="hero-thread"
      aria-label="Illustration of a phrase moving from a reading into conversation"
      initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.58, delay: reduceMotion ? 0 : 0.16, ease: EASE_OUT }}
    >
      <svg className="hero-thread-line" viewBox="0 0 760 330" preserveAspectRatio="none" aria-hidden="true">
        <path d="M96 116 C220 116 210 230 380 230 S560 112 666 112" />
      </svg>

      <div className="hero-reading">
        <span className="scene-label">From today&apos;s reading</span>
        <p lang="it">
          Non so se <mark>ce la faccio</mark> in tempo.
        </p>
        <span className="translation">I don&apos;t know if I can manage it in time.</span>
      </div>

      <div className="hero-saved">
        <Bookmark aria-hidden="true" />
        <span>Saved with context</span>
      </div>

      <div className="hero-reply">
        <span className="scene-label">Later, in conversation</span>
        <div className="reply-bubble" lang="it">
          Sì, <strong>ce la faccio</strong> entro domani.
        </div>
        <span className="translation">Yes, I can get it done by tomorrow.</span>
      </div>

      <div className="hero-proof" aria-hidden="true">
        <span>notice</span>
        <span>retrieve</span>
        <span>use</span>
      </div>
    </motion.div>
  );
}

function ReadingScene() {
  return (
    <div className="reading-scene product-scene">
      <div className="scene-topline">
        <div>
          <span className="scene-label">Daily Digest</span>
          <h3>Il progetto che sembrava impossibile</h3>
        </div>
        <span className="scene-meta">3 min read</span>
      </div>
      <div className="reading-copy" lang="it">
        <p>
          Mancavano solo due giorni alla consegna. Giulia guardò il lavoro rimasto e disse:
          “Non so se <mark>ce la faccio</mark> in tempo.”
        </p>
      </div>
      <div className="selection-panel">
        <div>
          <strong lang="it">ce la faccio</strong>
          <span>I can manage it / I can do it</span>
        </div>
        <span className="save-facsimile" aria-hidden="true">
          <Bookmark /> Save
        </span>
      </div>
    </div>
  );
}

function MemoryScene() {
  return (
    <div className="memory-scene product-scene">
      <div className="scene-topline memory-header">
        <div>
          <span className="scene-label">Phrase bank</span>
          <h3 lang="it">ce la faccio</h3>
        </div>
        <span className="level-mark">L0</span>
      </div>
      <p className="memory-meaning">I can manage it / I can do it</p>
      <div className="context-strip">
        <span>Where you found it</span>
        <p lang="it">Non so se ce la faccio in tempo.</p>
      </div>
      <div className="memory-footer">
        <span>Saved today</span>
        <span>Context preserved</span>
      </div>
    </div>
  );
}

function PracticeScene() {
  return (
    <div className="practice-scene product-scene">
      <div className="mission-row">
        <span className="mission-check" aria-hidden="true"><Target /></span>
        <div>
          <span className="scene-label">Today&apos;s Mission</span>
          <h3>Stabilize your newest terms</h3>
          <p>Use recent captures while their context is still fresh.</p>
        </div>
        <ChevronRight aria-hidden="true" />
      </div>
      <div className="practice-prompt">
        <span className="scene-label">Build the sentence</span>
        <p>“I can get it done by tomorrow.”</p>
        <div className="sentence-line">
          <span>Sì,</span>
          <span className="answer-slot">ce la faccio</span>
          <span>entro domani.</span>
        </div>
        <div className="practice-status">
          <span><Check aria-hidden="true" /> Retrieved without a peek</span>
          <span>4 of 10</span>
        </div>
      </div>
    </div>
  );
}

function ConversationScene() {
  return (
    <div className="conversation-scene product-scene">
      <div className="focus-row">
        <MessageCircle aria-hidden="true" />
        <div>
          <span className="scene-label">Talking about</span>
          <PhraseTag />
        </div>
        <span>Change</span>
      </div>
      <div className="conversation-body">
        <div className="l2-message">
          <Image src="/brand/l2-face-smile-transparent.svg" alt="L2" width={34} height={34} />
          <p lang="it">Il cliente vuole il progetto domani. Cosa gli dici?</p>
        </div>
        <div className="learner-message" lang="it">
          Sì, ce la faccio entro domani.
        </div>
      </div>
      <div className="composer-facsimile" aria-hidden="true">
        <span>Continue the conversation</span>
        <span className="send-dot"><ArrowRight /></span>
      </div>
    </div>
  );
}

function FeedbackScene() {
  return (
    <div className="feedback-scene product-scene">
      <div className="feedback-head">
        <div>
          <span className="scene-label">Conversation review</span>
          <h3>You reached the outcome.</h3>
        </div>
        <span className="review-status">Review ready</span>
      </div>
      <div className="review-criterion">
        <span><Check aria-hidden="true" /> Did your reply fit the moment?</span>
        <strong>Clear</strong>
      </div>
      <blockquote lang="it">“Sì, ce la faccio entro domani.”</blockquote>
      <p className="feedback-copy">
        Clear and direct. You committed to a deadline without sounding abrupt.
      </p>
      <div className="retry-row">
        <RotateCcw aria-hidden="true" />
        <span><strong>Next try:</strong> soften the promise when the deadline is uncertain.</span>
      </div>
    </div>
  );
}

function ReturnScene() {
  return (
    <div className="return-scene product-scene">
      <div className="return-companion">
        <Image src="/brand/l2-face-smile-transparent.svg" alt="L2" width={80} height={80} />
        <div>
          <span className="scene-label">A few days later</span>
          <p>This one is ready for another situation.</p>
        </div>
      </div>
      <div className="return-mission">
        <span className="mission-check" aria-hidden="true"><Target /></span>
        <div>
          <span className="scene-label">Today&apos;s Mission</span>
          <h3>Review 5 due terms</h3>
          <p>Retrieve them before their memory trace cools.</p>
        </div>
        <ArrowRight aria-hidden="true" />
      </div>
      <div className="new-context">
        <span>Same phrase, new context</span>
        <p lang="it">È una situazione difficile, ma credo che ce la faccio.</p>
      </div>
    </div>
  );
}

type StorySectionProps = {
  id: string;
  number: string;
  eyebrow: string;
  title: string;
  copy: string;
  evidence: string;
  visual: ReactNode;
  reverse?: boolean;
};

function StorySection({ id, number, eyebrow, title, copy, evidence, visual, reverse }: StorySectionProps) {
  return (
    <section id={id} className={reverse ? "story-section story-section-reverse" : "story-section"}>
      <Reveal className="story-copy">
        <span className="story-number" aria-hidden="true">{number}</span>
        <p className="story-eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p className="story-description">{copy}</p>
        <Evidence>{evidence}</Evidence>
      </Reveal>
      <Reveal className="story-visual">{visual}</Reveal>
    </section>
  );
}

export default function LandingTwoPage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="landing2-page">
      <a className="skip-link" href="#main-content">Skip to main content</a>

      <header className="landing-header">
        <Link href="/landing2" aria-label="L2 landing page"><L2Brand compact /></Link>
        <nav aria-label="Account navigation">
          <Link className="text-link" href="/sign-in">Sign in</Link>
          <Link className="primary-link primary-link-small" href="/sign-up">
            Start learning <ArrowRight aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className="hero-section" aria-labelledby="hero-title">
          <motion.div
            className="hero-copy"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.52, ease: EASE_OUT }}
          >
            <p className="hero-kicker">A language-learning relationship that remembers</p>
            <h1 id="hero-title">Notice it once.<br />Use it when it matters.</h1>
            <p className="hero-subtitle">
              L2 connects meaningful reading, personal language memory, retrieval, conversation, and specific feedback.
            </p>
            <div className="hero-actions">
              <Link className="primary-link" href="/sign-up">
                Start learning <ArrowRight aria-hidden="true" />
              </Link>
              <a className="story-link" href="#encounter">
                Follow one phrase <ArrowDown aria-hidden="true" />
              </a>
            </div>
          </motion.div>
          <HeroThread />
        </section>

        <div className="thread-intro" aria-label="The L2 learning loop">
          <span>encounter</span><i aria-hidden="true" /><span>save</span><i aria-hidden="true" />
          <span>retrieve</span><i aria-hidden="true" /><span>use</span><i aria-hidden="true" />
          <span>feedback</span><i aria-hidden="true" /><span>meet again</span>
        </div>

        <div className="story-shell">
          <div className="continuous-thread" aria-hidden="true"><span /></div>

          <StorySection
            id="encounter"
            number="01"
            eyebrow="Encounter"
            title="Keep the phrase, not just the translation."
            copy="Select useful language inside a reading. L2 keeps the meaning together with the sentence where it made sense."
            evidence="Saved with its original context"
            visual={<ReadingScene />}
          />

          <StorySection
            id="memory"
            number="02"
            eyebrow="Personal memory"
            title="Real encounters become your phrase bank."
            copy="The expression, meaning, and source sentence stay together, ready to support retrieval instead of becoming isolated deck administration."
            evidence="Meaning and source remain connected"
            visual={<MemoryScene />}
            reverse
          />

          <StorySection
            id="retrieve"
            number="03"
            eyebrow="Retrieval"
            title="L2 asks for the phrase before showing it."
            copy="Missions can bring recent or due terms into focused practice. Context inference and sentence building turn recognition into active recall."
            evidence="Retrieved without support"
            visual={<PracticeScene />}
          />

          <StorySection
            id="production"
            number="04"
            eyebrow="Production"
            title="Knowing it is different from reaching for it."
            copy="Bring saved language into a focused conversation. The phrase has a practical job to do, not a sentence to repeat."
            evidence="Used to reach a conversational outcome"
            visual={<ConversationScene />}
            reverse
          />

          <StorySection
            id="feedback"
            number="05"
            eyebrow="Specific feedback"
            title="Feedback on what you actually said."
            copy="A roleplay review points to the learner’s response, names one priority, and gives the next useful retry."
            evidence="Feedback tied to the exact response"
            visual={<FeedbackScene />}
          />

          <StorySection
            id="return"
            number="06"
            eyebrow="Richer re-encounter"
            title="The phrase returns in a new situation."
            copy="L2 can use fresh, due, and difficult terms to shape later practice. The example shows how the loop fits together, not a promise that every phrase follows an identical path."
            evidence="Past effort makes the next session more useful"
            visual={<ReturnScene />}
            reverse
          />
        </div>

        <section className="closing-section" aria-labelledby="closing-title">
          <Reveal className="closing-inner">
            <div className="closing-mark">
              <Sparkles aria-hidden="true" />
              <PhraseTag muted />
            </div>
            <h2 id="closing-title">A language becomes usable one loop at a time.</h2>
            <p>
              Start with something worth understanding. Return when you are ready to make it yours.
            </p>
            <Link className="primary-link" href="/sign-up">
              Start your first loop <ArrowRight aria-hidden="true" />
            </Link>
          </Reveal>
        </section>
      </main>

      <footer className="landing-footer">
        <L2Brand compact />
        <p>Calm, responsive language learning for adults.</p>
        <div>
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up">Create account</Link>
        </div>
      </footer>
    </div>
  );
}
