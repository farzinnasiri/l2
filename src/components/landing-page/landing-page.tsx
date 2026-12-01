import { ArrowRight, Plus } from "lucide-react";

import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import {
  DetoxPipeline,
  EmotionalMontage,
  FloatingNarrator,
  HeroCompanion,
  LandingLanguageIndicator,
  LandingLanguageProvider,
  LoopDemo,
  Reveal,
} from "./landing-page-interactions";
import styles from "./landing-page.module.css";
import { LandingLink } from "./landing-link";

const QUESTIONS: Array<{ question: string; answer: string }> = [
  {
    question: "Are you just another chatbot?",
    answer:
      "No. Talking is one surface. Underneath it sit your readings, your saved phrases, your review schedule, and your past mistakes — all connected. A chatbot forgets you between sessions. I don't.",
  },
  {
    question: "Do I have to show up every day?",
    answer:
      "No. Rhythm beats streaks. Come back in three days or three weeks and we pick up the strongest thread, not a backlog of shame.",
  },
  {
    question: "Will you correct everything I say?",
    answer:
      "No. A conversation should keep moving. I pick the correction that matters right now, show you why it matters, and give you another try.",
  },
  {
    question: "What will we do first?",
    answer:
      "You tell me the language you want and why it matters. Then you bring me something real. I teach from there — and I start remembering.",
  },
];

export default function LandingPage() {
  return (
    <LandingLanguageProvider>
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>

      <header className={styles.header}>
        <LandingLink className={styles.brand} href="/" aria-label="L2 home">
          <L2Face expression="happy" size="dock" />
          <span className={styles.brandCopy}>
            <strong>L2</strong>
            <small>Your language teacher</small>
          </span>
        </LandingLink>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href="#how">How I teach</a>
          <a href="#refuse">What I refuse</a>
          <a href="#questions">Ask me</a>
          <LandingLanguageIndicator />
          <LandingLink href="/sign-in">Sign in</LandingLink>
          <LandingLink className={styles.navCta} href="/sign-up">
            Start with me <ArrowRight aria-hidden="true" />
          </LandingLink>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <HeroCompanion />
        </section>

        <EmotionalMontage />

        <section
          id="how"
          className={styles.loop}
          aria-labelledby="loop-title"
          data-l2-expression="thinking"
        >
          <LoopDemo />
        </section>

        <section
          id="refuse"
          className={styles.refuse}
          aria-labelledby="refuse-title"
          data-l2-expression="angry"
        >
          <div className={styles.detoxIntro}>
            <Reveal>
              <p className={styles.detoxEyebrow}>Proudly absent.</p>
              <h2 id="refuse-title">
                I don&apos;t need tricks to bring you back. I&apos;m a good teacher.
              </h2>
            </Reveal>
          </div>
          <DetoxPipeline />
        </section>

        <section
          id="questions"
          className={styles.questions}
          aria-labelledby="questions-title"
          data-l2-expression="thinking"
        >
          <div className={styles.questionsIntro}>
            <Reveal className={styles.sectionHead}>
              <p className={styles.eyebrow}>Before we start</p>
              <h2 id="questions-title">Ask me plainly.</h2>
              <p className={styles.questionsLead}>
                I&apos;ll answer the same way. No sales routine, and no pretending I&apos;m right for
                everyone.
              </p>
            </Reveal>
          </div>
          <div className={styles.questionList}>
            {QUESTIONS.map((item, index) => (
              <details key={item.question}>
                <summary>
                  <span className={styles.questionNumber} aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{item.question}</span>
                  <Plus aria-hidden="true" />
                </summary>
                <div className={styles.questionAnswer}>
                  <p>{item.answer}</p>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section
          className={styles.final}
          aria-labelledby="final-title"
          data-l2-expression="excited"
        >
          <Reveal className={styles.finalPanel}>
            <div className={styles.finalCopy}>
              <p className={styles.finalEyebrow}>The deal</p>
              <h2 id="final-title">I remember. You return.</h2>
              <p>
                Not perfectly. Not competitively. Just often enough for the language to start
                belonging to you.
              </p>
              <div className={styles.finalActions}>
                <LandingLink className={styles.finalButton} href="/sign-up">
                  Start with me <ArrowRight aria-hidden="true" />
                </LandingLink>
                <LandingLink href="/sign-in">We&apos;ve already met</LandingLink>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <FloatingNarrator />

      <footer className={styles.footer}>
        <div className={styles.footerStatement}>
          <LandingLink href="/" aria-label="L2 home">L2</LandingLink>
          <p>I&apos;ll remember where we left off.</p>
        </div>
        <nav className={styles.footerNav} aria-label="Footer navigation">
          <div>
            <p>Learn with me</p>
            <a href="#how">How I teach</a>
            <a href="#refuse">What I refuse</a>
            <a href="#questions">Ask me</a>
          </div>
          <div>
            <p>Your account</p>
            <LandingLink href="/sign-up">Start learning</LandingLink>
            <LandingLink href="/sign-in">Sign in</LandingLink>
          </div>
        </nav>
        <div className={styles.footerBottom}>
          <span>© {new Date().getFullYear()} L2</span>
          <span>A teacher, not a game.</span>
        </div>
      </footer>
    </LandingLanguageProvider>
  );
}
